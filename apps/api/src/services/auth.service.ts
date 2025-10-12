// ============================================
// 認証サービス - JWT・セッション管理
// ============================================

import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import type { 
  User, 
  LoginRequest, 
  LoginResponse, 
  TokenPayload,
  UserSession 
} from '@customer-support/types';
import { DatabaseService } from '../database/connection';
import { RedisService } from '../services/redis.service';
import { Logger } from '../utils/logger';

export class AuthService {
  private db: DatabaseService;
  private redis: RedisService;
  private logger: Logger;
  
  // JWT設定
  private readonly JWT_SECRET: string;
  private readonly JWT_REFRESH_SECRET: string;
  private readonly JWT_EXPIRES_IN: string;
  private readonly JWT_REFRESH_EXPIRES_IN: string;
  
  // セキュリティ設定
  private readonly BCRYPT_ROUNDS: number;
  private readonly MAX_LOGIN_ATTEMPTS: number;
  private readonly LOCK_TIME: number; // 分

  constructor() {
    this.db = DatabaseService.getInstance();
    this.redis = RedisService.getInstance();
    this.logger = new Logger('AuthService');
    
    // 環境変数から設定を読み込み
    this.JWT_SECRET = process.env.JWT_SECRET!;
    this.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET!;
    this.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
    this.JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
    
    this.BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS || '12');
    this.MAX_LOGIN_ATTEMPTS = parseInt(process.env.MAX_LOGIN_ATTEMPTS || '5');
    this.LOCK_TIME = parseInt(process.env.ACCOUNT_LOCK_TIME_MINUTES || '30');

    // 必須環境変数のチェック
    if (!this.JWT_SECRET || !this.JWT_REFRESH_SECRET) {
      throw new Error('JWT secrets are required. Please check your environment variables.');
    }
  }

  /**
   * ユーザーログイン処理
   * @param loginRequest ログイン情報
   * @param clientInfo クライアント情報（IP、User-Agent等）
   * @returns ログイン結果（JWT含む）
   */
  async login(
    loginRequest: LoginRequest, 
    clientInfo: { ip?: string; userAgent?: string }
  ): Promise<LoginResponse> {
    const { email, password, remember_me = false, device_info } = loginRequest;
    
    try {
      this.logger.info(`Login attempt for email: ${email}`, { 
        ip: clientInfo.ip,
        device_type: device_info?.device_type 
      });

      // ユーザー存在確認
      const user = await this.getUserByEmail(email);
      if (!user) {
        this.logger.warn(`Login failed: User not found`, { email });
        throw new Error('Invalid credentials');
      }

      // アカウントロック状態確認
      await this.checkAccountLock(user);

      // パスワード検証
      const isPasswordValid = await this.verifyPassword(password, user.password_hash!);
      if (!isPasswordValid) {
        await this.handleFailedLogin(user.id);
        this.logger.warn(`Login failed: Invalid password`, { 
          user_id: user.id, 
          email 
        });
        throw new Error('Invalid credentials');
      }

      // ログイン成功時の処理
      await this.handleSuccessfulLogin(user.id);

      // JWTトークンペア生成
      const tokenPair = await this.generateTokenPair(user, remember_me);

      // セッション作成
      const session = await this.createSession(
        user.id, 
        tokenPair, 
        device_info, 
        clientInfo
      );

      this.logger.info(`Login successful`, { 
        user_id: user.id, 
        session_id: session.id 
      });

      // ユーザー権限取得
      const permissions = await this.getUserPermissions(user.role);

      return {
        access_token: tokenPair.accessToken,
        refresh_token: tokenPair.refreshToken,
        user: this.sanitizeUser(user),
        permissions,
        expires_in: this.parseExpiresIn(this.JWT_EXPIRES_IN),
        session_id: session.session_token
      };

    } catch (error) {
      this.logger.error(`Login error for email: ${email}`, error);
      throw error;
    }
  }

  /**
   * トークンリフレッシュ処理
   * @param refreshToken リフレッシュトークン
   * @returns 新しいアクセストークン
   */
  async refreshToken(refreshToken: string): Promise<{ access_token: string; expires_in: number }> {
    try {
      // リフレッシュトークンの検証
      const payload = jwt.verify(refreshToken, this.JWT_REFRESH_SECRET) as any;
      
      // セッション存在確認
      const session = await this.getSessionByRefreshToken(refreshToken);
      if (!session || session.expires_at < new Date()) {
        throw new Error('Invalid or expired refresh token');
      }

      // ユーザー取得
      const user = await this.getUserById(session.user_id);
      if (!user || !user.is_active) {
        throw new Error('User not found or inactive');
      }

      // 新しいアクセストークン生成
      const accessToken = await this.generateAccessToken(user);

      // セッションの最終アクティビティ更新
      await this.updateSessionActivity(session.id);

      this.logger.info(`Token refreshed successfully`, { 
        user_id: user.id, 
        session_id: session.id 
      });

      return {
        access_token: accessToken,
        expires_in: this.parseExpiresIn(this.JWT_EXPIRES_IN)
      };

    } catch (error) {
      this.logger.error(`Token refresh error`, error);
      throw new Error('Invalid refresh token');
    }
  }

  /**
   * ログアウト処理
   * @param sessionToken セッショントークン
   */
  async logout(sessionToken: string): Promise<void> {
    try {
      // セッション削除
      await this.deleteSession(sessionToken);
      
      // Redis上のセッション情報削除
      await this.redis.del(`session:${sessionToken}`);

      this.logger.info(`Logout successful`, { session_token: sessionToken });

    } catch (error) {
      this.logger.error(`Logout error`, error);
      throw error;
    }
  }

  /**
   * ユーザーの全セッション削除
   * @param userId ユーザーID
   */
  async revokeAllUserSessions(userId: string): Promise<void> {
    try {
      const query = `DELETE FROM user_sessions WHERE user_id = $1`;
      await this.db.query(query, [parseInt(userId)]);

      // Redis上のセッション情報も削除
      await this.redis.delPattern(`session:*`);

      this.logger.info(`All sessions revoked for user`, { user_id: userId });

    } catch (error) {
      this.logger.error(`Revoke all sessions error`, error);
      throw error;
    }
  }

  /**
   * ユーザーアカウントロック
   * @param userId ユーザーID
   */
  async lockUserAccount(userId: number): Promise<void> {
    try {
      const query = `UPDATE users SET locked = true, locked_at = NOW() WHERE id = $1`;
      const result = await this.db.query(query, [userId]);

      if (result.rowCount === 0) {
        throw new Error('User not found');
      }

      this.logger.info(`User account locked`, { user_id: userId });

    } catch (error) {
      this.logger.error(`Lock user account error`, error);
      throw error;
    }
  }

  /**
   * ユーザーアカウントロック解除
   * @param userId ユーザーID
   */
  async unlockUserAccount(userId: number): Promise<void> {
    try {
      const query = `UPDATE users SET locked = false, locked_at = NULL WHERE id = $1`;
      const result = await this.db.query(query, [userId]);

      if (result.rowCount === 0) {
        throw new Error('User not found');
      }

      this.logger.info(`User account unlocked`, { user_id: userId });

    } catch (error) {
      this.logger.error(`Unlock user account error`, error);
      throw error;
    }
  }

  /**
   * アクセストークンの検証
   * @param token アクセストークン
   * @returns トークンペイロード
   */
  async verifyAccessToken(token: string): Promise<TokenPayload> {
    try {
      const payload = jwt.verify(token, this.JWT_SECRET) as TokenPayload;
      
      // ブラックリストチェック（Redis）
      const isBlacklisted = await this.redis.get(`blacklist:${payload.jti}`);
      if (isBlacklisted) {
        throw new Error('Token is blacklisted');
      }

      // セッション有効性チェック
      const sessionData = await this.redis.get(`session:${payload.session_id}`);
      if (!sessionData) {
        // データベースからセッション確認
        const session = await this.getSessionByToken(payload.session_id);
        if (!session || session.expires_at < new Date()) {
          throw new Error('Session expired or invalid');
        }
        
        // Redisにセッション情報を復元
        await this.redis.setex(
          `session:${payload.session_id}`, 
          3600, // 1時間
          JSON.stringify(session)
        );
      }

      return payload;

    } catch (error) {
      this.logger.warn(`Token verification failed`, { error: error.message });
      throw new Error('Invalid or expired token');
    }
  }

  /**
   * パスワードハッシュ化
   * @param password 平文パスワード
   * @returns ハッシュ化されたパスワード
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.BCRYPT_ROUNDS);
  }

  /**
   * パスワード検証
   * @param password 平文パスワード
   * @param hash ハッシュ化されたパスワード
   * @returns 検証結果
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * JWTトークンペア生成
   * @param user ユーザー情報
   * @param rememberMe 長期セッション有効化
   * @returns アクセストークンとリフレッシュトークン
   */
  private async generateTokenPair(
    user: User, 
    rememberMe: boolean = false
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const sessionId = uuidv4();
    const jti = uuidv4();

    // アクセストークン生成（短期間）
    const accessTokenPayload: TokenPayload = {
      sub: user.id.toString(),
      email: user.email,
      role: user.role,
      permissions: await this.getUserPermissions(user.role),
      company_id: user.company_id,
      session_id: sessionId,
      iss: 'customer-support-api',
      aud: 'customer-support-client',
      exp: Math.floor(Date.now() / 1000) + this.parseExpiresIn(this.JWT_EXPIRES_IN),
      iat: Math.floor(Date.now() / 1000),
      jti
    };

    // リフレッシュトークン生成（長期間）
    const refreshExpiresIn = rememberMe ? '30d' : this.JWT_REFRESH_EXPIRES_IN;
    const refreshTokenPayload = {
      sub: user.id.toString(),
      session_id: sessionId,
      type: 'refresh',
      exp: Math.floor(Date.now() / 1000) + this.parseExpiresIn(refreshExpiresIn),
      iat: Math.floor(Date.now() / 1000),
      jti: uuidv4()
    };

    const accessToken = jwt.sign(accessTokenPayload, this.JWT_SECRET);
    const refreshToken = jwt.sign(refreshTokenPayload, this.JWT_REFRESH_SECRET);

    return { accessToken, refreshToken };
  }

  /**
   * アクセストークンのみ生成（リフレッシュ時用）
   */
  private async generateAccessToken(user: User): Promise<string> {
    const jti = uuidv4();

    const payload: Omit<TokenPayload, 'session_id'> = {
      sub: user.id.toString(),
      email: user.email,
      role: user.role,
      permissions: await this.getUserPermissions(user.role),
      company_id: user.company_id,
      iss: 'customer-support-api',
      aud: 'customer-support-client',
      exp: Math.floor(Date.now() / 1000) + this.parseExpiresIn(this.JWT_EXPIRES_IN),
      iat: Math.floor(Date.now() / 1000),
      jti
    };

    return jwt.sign(payload, this.JWT_SECRET);
  }

  /**
   * ユーザー権限取得
   * @param role ユーザーロール
   * @returns 権限配列
   */
  private async getUserPermissions(role: string): Promise<string[]> {
    const rolePermissions = {
      customer: [
        'ticket:create',
        'ticket:read:own',
        'ticket:update:own',
        'attachment:upload',
        'profile:read:own',
        'profile:update:own'
      ],
      agent: [
        'ticket:read:assigned',
        'ticket:update:assigned',
        'ticket:respond',
        'ticket:assign:self',
        'knowledge:read',
        'knowledge:create',
        'customer:read:basic',
        'dashboard:agent'
      ],
      admin: [
        'ticket:*',
        'user:*',
        'knowledge:*',
        'system:*',
        'analytics:*',
        'audit:read'
      ]
    };

    return rolePermissions[role as keyof typeof rolePermissions] || [];
  }

  /**
   * セッション作成
   */
  private async createSession(
    userId: number,
    tokenPair: { accessToken: string; refreshToken: string },
    deviceInfo: any = {},
    clientInfo: { ip?: string; userAgent?: string } = {}
  ): Promise<UserSession> {
    const sessionToken = uuidv4();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7日後

    const sessionData = {
      user_id: userId,
      session_token: sessionToken,
      refresh_token: tokenPair.refreshToken,
      device_info: {
        device_type: deviceInfo.device_type,
        os: deviceInfo.os,
        browser: deviceInfo.browser,
        ip_address: clientInfo.ip,
        user_agent: clientInfo.userAgent
      },
      ip_address: clientInfo.ip,
      user_agent: clientInfo.userAgent,
      expires_at: expiresAt.toISOString(),
      last_activity: new Date().toISOString(),
      created_at: new Date().toISOString()
    };

    // データベースに保存
    const query = `
      INSERT INTO user_sessions 
      (user_id, session_token, refresh_token, device_info, ip_address, user_agent, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const result = await this.db.query(query, [
      userId,
      sessionToken,
      tokenPair.refreshToken,
      JSON.stringify(sessionData.device_info),
      clientInfo.ip,
      clientInfo.userAgent,
      expiresAt
    ]);

    // Redisにもキャッシュ
    await this.redis.setex(
      `session:${sessionToken}`,
      7 * 24 * 60 * 60, // 7日
      JSON.stringify(sessionData)
    );

    return result.rows[0];
  }

  /**
   * ログイン失敗処理
   */
  private async handleFailedLogin(userId: number): Promise<void> {
    const query = `
      UPDATE users 
      SET 
        failed_login_attempts = failed_login_attempts + 1,
        locked_until = CASE 
          WHEN failed_login_attempts + 1 >= $2 
          THEN NOW() + INTERVAL '${this.LOCK_TIME} minutes'
          ELSE locked_until
        END
      WHERE id = $1
    `;

    await this.db.query(query, [userId, this.MAX_LOGIN_ATTEMPTS]);
  }

  /**
   * ログイン成功処理
   */
  private async handleSuccessfulLogin(userId: number): Promise<void> {
    const query = `
      UPDATE users 
      SET 
        failed_login_attempts = 0,
        locked_until = NULL,
        last_login_at = NOW()
      WHERE id = $1
    `;

    await this.db.query(query, [userId]);
  }

  /**
   * アカウントロック状態確認
   */
  private async checkAccountLock(user: User): Promise<void> {
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const unlockTime = new Date(user.locked_until).toISOString();
      throw new Error(`Account is locked until ${unlockTime}`);
    }

    if (!user.is_active) {
      throw new Error('Account is deactivated');
    }
  }

  /**
   * ユーティリティメソッド群
   */
  private async getUserByEmail(email: string): Promise<User | null> {
    const query = `
      SELECT u.*, c.name as company_name 
      FROM users u 
      LEFT JOIN companies c ON u.company_id = c.id 
      WHERE u.email = $1 AND u.deleted_at IS NULL
    `;
    const result = await this.db.query(query, [email]);
    return result.rows[0] || null;
  }

  /**
   * ユーザー情報取得（公開メソッド）
   * @param id ユーザーID
   * @returns ユーザー情報（パスワードハッシュは除外）
   */
  async getUserById(id: number): Promise<any> {
    const query = `
      SELECT u.*, c.name as company_name 
      FROM users u 
      LEFT JOIN companies c ON u.company_id = c.id 
      WHERE u.id = $1 AND u.deleted_at IS NULL
    `;
    const result = await this.db.query(query, [id]);
    const user = result.rows[0] || null;
    
    if (user) {
      return this.sanitizeUser(user);
    }
    
    return null;
  }

  private async getSessionByToken(sessionToken: string): Promise<UserSession | null> {
    const query = `SELECT * FROM user_sessions WHERE session_token = $1`;
    const result = await this.db.query(query, [sessionToken]);
    return result.rows[0] || null;
  }

  private async getSessionByRefreshToken(refreshToken: string): Promise<UserSession | null> {
    const query = `SELECT * FROM user_sessions WHERE refresh_token = $1`;
    const result = await this.db.query(query, [refreshToken]);
    return result.rows[0] || null;
  }

  private async updateSessionActivity(sessionId: number): Promise<void> {
    const query = `UPDATE user_sessions SET last_activity = NOW() WHERE id = $1`;
    await this.db.query(query, [sessionId]);
  }

  private async deleteSession(sessionToken: string): Promise<void> {
    const query = `DELETE FROM user_sessions WHERE session_token = $1`;
    await this.db.query(query, [sessionToken]);
  }

  private sanitizeUser(user: User): User {
    const { password_hash, ...sanitizedUser } = user as any;
    return sanitizedUser;
  }

  private parseExpiresIn(expiresIn: string): number {
    const unit = expiresIn.slice(-1);
    const value = parseInt(expiresIn.slice(0, -1));
    
    switch (unit) {
      case 's': return value;
      case 'm': return value * 60;
      case 'h': return value * 60 * 60;
      case 'd': return value * 24 * 60 * 60;
      default: return value;
    }
  }

  /**
   * プロフィール更新（公開メソッド）
   * @param userId ユーザーID
   * @param updateData 更新データ
   * @returns 更新後のユーザー情報
   */
  async updateProfile(userId: number, updateData: any): Promise<any> {
    this.logger.info(`Updating profile for user ${userId}`);

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    // profile フィールドの更新
    if (updateData.profile) {
      updates.push(`profile = profile || $${paramCount}::jsonb`);
      values.push(JSON.stringify(updateData.profile));
      paramCount++;
    }

    // preferences フィールドの更新
    if (updateData.preferences) {
      updates.push(`preferences = preferences || $${paramCount}::jsonb`);
      values.push(JSON.stringify(updateData.preferences));
      paramCount++;
    }

    // updated_at の更新
    updates.push(`updated_at = NOW()`);

    // WHERE句のユーザーID
    values.push(userId);

    const query = `
      UPDATE users 
      SET ${updates.join(', ')}
      WHERE id = $${paramCount} AND deleted_at IS NULL
      RETURNING *
    `;

    const result = await this.db.query(query, values);
    
    if (result.rows.length === 0) {
      throw new Error('User not found');
    }

    return this.sanitizeUser(result.rows[0]);
  }

  /**
   * パスワード変更（公開メソッド）
   * @param userId ユーザーID
   * @param currentPassword 現在のパスワード
   * @param newPassword 新しいパスワード
   */
  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    this.logger.info(`Password change requested for user ${userId}`);

    // 1. ユーザー情報取得
    const query = `SELECT * FROM users WHERE id = $1 AND deleted_at IS NULL`;
    const result = await this.db.query(query, [userId]);
    const user = result.rows[0];

    if (!user) {
      throw new Error('User not found');
    }

    // 2. 現在のパスワード検証
    const isCurrentPasswordValid = await this.verifyPassword(
      currentPassword,
      user.password_hash
    );

    if (!isCurrentPasswordValid) {
      this.logger.warn(`Password change failed: Invalid current password`, { userId });
      throw new Error('Current password is incorrect');
    }

    // 3. 新しいパスワードが過去のパスワードと同じでないかチェック（オプション）
    if (currentPassword === newPassword) {
      throw new Error('New password must be different from current password');
    }

    // 4. 新しいパスワードをハッシュ化
    const newPasswordHash = await this.hashPassword(newPassword);

    // 5. パスワード更新
    const updateQuery = `
      UPDATE users 
      SET password_hash = $1, updated_at = NOW()
      WHERE id = $2
    `;
    await this.db.query(updateQuery, [newPasswordHash, userId]);

    // 6. セキュリティ：全セッション無効化（パスワード変更時は再ログイン必須）
    await this.revokeAllUserSessions(String(userId));

    this.logger.info(`Password changed successfully for user ${userId}`);
  }

  /**
   * ユーザーのアクティブセッション一覧取得（公開メソッド）
   * @param userId ユーザーID
   * @returns セッション一覧
   */
  async getUserSessions(userId: number): Promise<any[]> {
    const query = `
      SELECT 
        id,
        session_token,
        device_info,
        ip_address,
        user_agent,
        last_activity,
        created_at,
        expires_at
      FROM user_sessions
      WHERE user_id = $1 
        AND expires_at > NOW()
      ORDER BY last_activity DESC
    `;
    
    const result = await this.db.query(query, [userId]);
    
    return result.rows.map((session: any) => ({
      id: session.id,
      device_info: session.device_info,
      ip_address: session.ip_address,
      last_activity: session.last_activity,
      created_at: session.created_at,
      is_current: session.session_token === this.getCurrentSessionToken(),
      expires_at: session.expires_at
    }));
  }

  /**
   * 特定のセッションを無効化（公開メソッド）
   * @param userId ユーザーID
   * @param sessionId セッションID
   */
  async revokeSession(userId: number, sessionId: string): Promise<void> {
    this.logger.info(`Revoking session ${sessionId} for user ${userId}`);

    const query = `
      DELETE FROM user_sessions 
      WHERE id = $1 AND user_id = $2
    `;
    
    const result = await this.db.query(query, [parseInt(sessionId), userId]);

    if (result.rowCount === 0) {
      throw new Error('Session not found or already expired');
    }

    this.logger.info(`Session ${sessionId} revoked successfully`);
  }

  /**
   * 現在のセッショントークンを取得（ヘルパーメソッド）
   */
  private getCurrentSessionToken(): string | null {
    // リクエストコンテキストから取得する必要があるため、
    // 実際の実装では AsyncLocalStorage などを使用
    return null;
  }
}