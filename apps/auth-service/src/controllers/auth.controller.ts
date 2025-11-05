// ============================================
// 認証コントローラー - ログイン・ログアウト・トークン管理
// ============================================

import { Request, Response, NextFunction } from 'express';
import type { LoginRequest, APIResponse } from '@customer-support/types';
import { AuthService } from '../services/auth.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { RequestWithClientInfo, getClientInfo } from '../middleware/client-info.middleware';
import { getRefreshTokenCookieOptions, isProduction } from '../utils/cookie.utils';
// LoggerはService層で使用するため、Controller層では不要
import {
  loginSchema,
  refreshTokenSchema,
  changePasswordSchema,
  updateProfileSchema
} from '../middleware/validators/auth.validators';

export class AuthController {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  /**
   * ユーザーログイン
   * POST /api/auth/login
   */
  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validatedData = loginSchema.parse(req.body);
      
      // クライアント情報を取得（ユーティリティ使用）
      const clientInfo = getClientInfo(req);

      // ログイン処理（Service層で詳細なログ記録）
      const loginResult = await this.authService.login(validatedData, clientInfo);

      // リフレッシュトークンをクッキーに設定（本番環境のみ）
      if (isProduction()) {
        const cookieOptions = getRefreshTokenCookieOptions(validatedData.remember_me);
        res.cookie('refresh_token', loginResult.refresh_token, cookieOptions);
      }

      const response: APIResponse = {
        success: true,
        data: loginResult,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      // エラーはグローバルエラーミドルウェアで処理
      next(error);
    }
  };

  /**
   * トークンリフレッシュ
   * POST /api/auth/refresh
   */
  refreshToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      let refreshToken = req.body.refresh_token || req.cookies?.refresh_token;

      if (!refreshToken) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_REFRESH_TOKEN',
            message: 'Refresh token is required'
          }
        });
      }

      const validatedData = refreshTokenSchema.parse({ refresh_token: refreshToken });
      const result = await this.authService.refreshToken(validatedData.refresh_token);

      const response: APIResponse = {
        success: true,
        data: result,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      next(error);
    }
  };

  /**
   * ログアウト
   * POST /api/auth/logout
   */
  logout = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 認証チェックはミドルウェアで実施済み（requireAuth）
      await this.authService.logout(req.user!.session_id);
      res.clearCookie('refresh_token');
      res.clearCookie('access_token');

      const response: APIResponse = {
        success: true,
        data: { message: 'Logout successful' },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      next(error);
    }
  };

  /**
   * 現在のユーザー情報取得
   * GET /api/auth/me
   */
  getMe = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 認証チェックはミドルウェアで実施済み（requireAuth）
      const userInfo = await this.authService.getUserById(parseInt(req.user!.sub));

      if (!userInfo) {
        return res.status(404).json({
          success: false,
          error: { code: 'USER_NOT_FOUND', message: 'User not found' }
        });
      }

      res.status(200).json({
        success: true,
        data: { user: userInfo, permissions: req.permissions || [] }
      });

    } catch (error) {
      next(error);
    }
  };

  /**
   * パスワード変更
   * PUT /api/auth/password
   */
  changePassword = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 認証チェックはミドルウェアで実施済み（requireAuth）
      const validatedData = changePasswordSchema.parse(req.body);
      await this.authService.changePassword(
        parseInt(req.user!.sub), 
        validatedData.current_password, 
        validatedData.new_password
      );

      res.status(200).json({
        success: true,
        data: { message: 'Password changed successfully' }
      });

    } catch (error) {
      next(error);
    }
  };

  /**
   * プロフィール更新
   * PUT /api/auth/profile
   */
  updateProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 認証チェックはミドルウェアで実施済み（requireAuth）
      const validatedData = updateProfileSchema.parse(req.body);
      const updatedUser = await this.authService.updateProfile(parseInt(req.user!.sub), validatedData);

      res.status(200).json({
        success: true,
        data: updatedUser
      });

    } catch (error) {
      next(error);
    }
  };

  /**
   * アクティブセッション一覧取得
   * GET /api/auth/sessions
   */
  getSessions = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 認証チェックはミドルウェアで実施済み（requireAuth）
      const sessions = await this.authService.getUserSessions(parseInt(req.user!.sub));
      res.status(200).json({ success: true, data: sessions });

    } catch (error) {
      next(error);
    }
  };

  /**
   * 特定セッション削除（他デバイスからのログアウト）
   * DELETE /api/auth/sessions/:sessionId
   */
  revokeSession = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 認証チェックはミドルウェアで実施済み（requireAuth）
      const userId = parseInt(req.user!.sub);
      const sessionId = req.params.sessionId;

      await this.authService.revokeSession(userId, sessionId);
      res.json({ success: true, message: 'Session revoked successfully', data: null });

    } catch (error) {
      next(error);
    }
  };

  /**
   * 全セッション削除（全デバイスからのログアウト）
   * DELETE /api/auth/sessions
   */
  revokeAllSessions = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 認証チェックはミドルウェアで実施済み（requireAuth）
      const userId = req.user!.sub;
      await this.authService.revokeAllUserSessions(userId);

      res.status(200).json({
        success: true,
        data: { message: 'All sessions revoked successfully' }
      });

    } catch (error) {
      next(error);
    }
  };

  /**
   * 認証システムヘルスチェック
   * GET /api/auth/health
   */
  healthCheck = async (req: Request, res: Response): Promise<void> => {
    try {
      res.status(200).json({
        success: true,
        data: {
          status: 'healthy',
          timestamp: new Date().toISOString(),
          version: '1.0.0'
        }
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: { code: 'HEALTH_CHECK_FAILED', message: 'Health check failed' }
      });
    }
  };

  /**
   * ユーザーアカウントロック
   * POST /api/auth/admin/lock/:userId
   */
  lockUserAccount = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 認証・権限チェックはミドルウェアで実施済み（requireAuth + requireRole('admin')）
      const { userId } = req.params;
      await this.authService.lockUserAccount(parseInt(userId));

      res.status(200).json({
        success: true,
        data: { message: 'User account locked successfully' }
      });

    } catch (error) {
      next(error);
    }
  };

  /**
   * ユーザーアカウントロック解除
   * POST /api/auth/admin/unlock/:userId
   */
  unlockUserAccount = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 認証・権限チェックはミドルウェアで実施済み（requireAuth + requireRole('admin')）
      const { userId } = req.params;
      await this.authService.unlockUserAccount(parseInt(userId));

      res.status(200).json({
        success: true,
        data: { message: 'User account unlocked successfully' }
      });

    } catch (error) {
      next(error);
    }
  };

  /**
   * 管理者によるユーザー強制ログアウト
   * DELETE /api/auth/admin/sessions/:userId
   */
  forceLogoutUser = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 認証・権限チェックはミドルウェアで実施済み（requireAuth + requireRole('admin')）
      const { userId } = req.params;
      await this.authService.revokeAllUserSessions(userId);

      res.status(200).json({
        success: true,
        data: { message: 'User forced logout successful' }
      });

    } catch (error) {
      next(error);
    }
  };

  // プライベートメソッドは不要（全てServiceに移動）
  // エラーハンドリングはグローバルエラーミドルウェアで処理
}


// 遅延インスタンス化
let _authController: AuthController | null = null;

export const getAuthController = (): AuthController => {
  if (!_authController) {
    // 環境変数の確認
    if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
      throw new Error('JWT secrets are required. Please check your environment variables.');
    }
    _authController = new AuthController();
  }
  return _authController;
};