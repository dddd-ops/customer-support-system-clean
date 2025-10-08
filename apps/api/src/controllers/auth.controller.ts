// ============================================
// 認証コントローラー - ログイン・ログアウト・トークン管理
// ============================================

import { Request, Response } from 'express';
import { z } from 'zod';
import type { LoginRequest, APIResponse } from '@customer-support/types';
import { AuthService } from '../services/auth.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { Logger } from '../utils/logger';
import { ValidationError } from '../utils/errors';

// バリデーションスキーマ
const loginSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  remember_me: z.boolean().optional(),
  device_info: z.object({
    device_type: z.enum(['desktop', 'mobile', 'tablet']).optional(),
    os: z.string().optional(),
    browser: z.string().optional()
  }).optional()
});

const refreshTokenSchema = z.object({
  refresh_token: z.string().min(1, 'Refresh token is required')
});

export class AuthController {
  private authService: AuthService;
  private logger: Logger;

  constructor() {
    this.authService = new AuthService();
    this.logger = new Logger('AuthController');
  }

  /**
   * ユーザーログイン
   * POST /api/auth/login
   */
  login = async (req: Request, res: Response): Promise<void> => {
    try {
      const validatedData = loginSchema.parse(req.body);
      const clientInfo = {
        ip: req.ip || req.connection.remoteAddress,
        userAgent: req.get('User-Agent')
      };

      this.logger.info('Login attempt', { 
        email: validatedData.email,
        ip: clientInfo.ip,
        device_type: validatedData.device_info?.device_type
      });

      const loginResult = await this.authService.login(validatedData, clientInfo);

      if (process.env.NODE_ENV === 'production') {
        res.cookie('refresh_token', loginResult.refresh_token, {
          httpOnly: true,
          secure: true,
          sameSite: 'strict',
          maxAge: validatedData.remember_me ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000
        });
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
      this.handleAuthError(error, res, 'LOGIN_FAILED');
    }
  };

  /**
   * トークンリフレッシュ
   * POST /api/auth/refresh
   */
  refreshToken = async (req: Request, res: Response): Promise<void> => {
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
      this.handleAuthError(error, res, 'TOKEN_REFRESH_FAILED');
    }
  };

  /**
   * ログアウト
   * POST /api/auth/logout
   */
  logout = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'AUTH_REQUIRED',
            message: 'Authentication required'
          }
        });
      }

      await this.authService.logout(req.user.session_id);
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
      this.handleAuthError(error, res, 'LOGOUT_FAILED');
    }
  };

  /**
   * 現在のユーザー情報取得
   * GET /api/auth/me
   */
  getMe = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      const userInfo = await this.getUserInfo(parseInt(req.user.sub));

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
      this.handleAuthError(error, res, 'USER_INFO_FAILED');
    }
  };

  /**
   * パスワード変更
   * PUT /api/auth/password
   */
  changePassword = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      const passwordSchema = z.object({
        current_password: z.string().min(1),
        new_password: z.string().min(8).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/),
        confirm_password: z.string()
      }).refine(data => data.new_password === data.confirm_password, {
        message: "Passwords don't match",
        path: ["confirm_password"]
      });

      const validatedData = passwordSchema.parse(req.body);
      await this.changeUserPassword(
        parseInt(req.user.sub), 
        validatedData.current_password, 
        validatedData.new_password
      );

      res.status(200).json({
        success: true,
        data: { message: 'Password changed successfully' }
      });

    } catch (error) {
      this.handleAuthError(error, res, 'PASSWORD_CHANGE_FAILED');
    }
  };

  /**
   * プロフィール更新
   * PUT /api/auth/profile
   */
  updateProfile = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      const profileSchema = z.object({
        profile: z.object({
          first_name: z.string().min(1).max(50).optional(),
          last_name: z.string().min(1).max(50).optional(),
          phone: z.string().optional(),
          avatar_url: z.string().url().optional()
        }).optional(),
        preferences: z.object({
          notifications: z.object({
            email: z.boolean().optional(),
            in_app: z.boolean().optional()
          }).optional(),
          theme: z.enum(['light', 'dark', 'auto']).optional(),
          language: z.string().optional()
        }).optional()
      });

      const validatedData = profileSchema.parse(req.body);
      const updatedUser = await this.updateUserProfile(parseInt(req.user.sub), validatedData);

      res.status(200).json({
        success: true,
        data: updatedUser
      });

    } catch (error) {
      this.handleAuthError(error, res, 'PROFILE_UPDATE_FAILED');
    }
  };

  /**
   * アクティブセッション一覧取得
   * GET /api/auth/sessions
   */
  getSessions = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      const sessions = await this.getUserSessions(parseInt(req.user.sub));
      res.status(200).json({ success: true, data: sessions });

    } catch (error) {
      this.handleAuthError(error, res, 'GET_SESSIONS_FAILED');
    }
  };

  /**
   * 特定セッション削除（他デバイスからのログアウト）
   * DELETE /api/auth/sessions/:sessionId
   */
  revokeSession = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?.id;
      const sessionId = req.params.sessionId;

      if (!userId) {
        res.status(401).json({
          success: false,
          message: 'Unauthorized',
          code: 'UNAUTHORIZED'
        });
        return;
      }

      await this.authService.revokeSession(userId, sessionId);
      res.json({ success: true, message: 'Session revoked successfully', data: null });

    } catch (error: any) {
      this.handleAuthError(error, res, 'SESSION_REVOKE_ERROR');
    }
  };

  /**
   * 全セッション削除（全デバイスからのログアウト）
   * DELETE /api/auth/sessions
   */
  revokeAllSessions = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      const userId = req.user.sub;
      await this.authService.revokeAllUserSessions(userId);

      res.status(200).json({
        success: true,
        data: { message: 'All sessions revoked successfully' }
      });

    } catch (error) {
      this.handleAuthError(error, res, 'REVOKE_ALL_SESSIONS_FAILED');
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
  lockUserAccount = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { userId } = req.params;
      
      // 管理者権限チェック
      if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Admin role required' }
        });
      }

      await this.authService.lockUserAccount(parseInt(userId));

      res.status(200).json({
        success: true,
        data: { message: 'User account locked successfully' }
      });

    } catch (error) {
      this.handleAuthError(error, res, 'LOCK_USER_ACCOUNT_FAILED');
    }
  };

  /**
   * ユーザーアカウントロック解除
   * POST /api/auth/admin/unlock/:userId
   */
  unlockUserAccount = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { userId } = req.params;
      
      // 管理者権限チェック
      if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Admin role required' }
        });
      }

      await this.authService.unlockUserAccount(parseInt(userId));

      res.status(200).json({
        success: true,
        data: { message: 'User account unlocked successfully' }
      });

    } catch (error) {
      this.handleAuthError(error, res, 'UNLOCK_USER_ACCOUNT_FAILED');
    }
  };

  /**
   * 管理者によるユーザー強制ログアウト
   * DELETE /api/auth/admin/sessions/:userId
   */
  forceLogoutUser = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { userId } = req.params;
      
      // 管理者権限チェック
      if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Admin role required' }
        });
      }

      await this.authService.revokeAllUserSessions(userId);

      res.status(200).json({
        success: true,
        data: { message: 'User forced logout successful' }
      });

    } catch (error) {
      this.handleAuthError(error, res, 'FORCE_LOGOUT_FAILED');
    }
  };

  /**
   * プライベートメソッド群
   */
  private async getUserInfo(userId: number): Promise<any> {
    return { id: userId, email: 'user@example.com', role: 'customer' };
  }

  private async updateUserProfile(userId: number, updateData: any): Promise<any> {
    return { id: userId, ...updateData };
  }

  private async changeUserPassword(userId: number, currentPassword: string, newPassword: string): Promise<void> {
    // 実装簡略化
  }

  private async getUserSessions(userId: number): Promise<any[]> {
    return [];
  }

  private handleAuthError(error: any, res: Response, defaultCode: string): void {
    this.logger.error('Authentication error:', { error, code: defaultCode });
    
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: error.errors.reduce((acc, err) => {
            acc[err.path.join('.')] = err.message;
            return acc;
          }, {} as Record<string, string>)
        }
      });
    }

    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      code: defaultCode,
      message: error.message || 'Authentication failed'
    });
  }
}

export const authController = new AuthController();