// ============================================
// 認証ミドルウェア - JWT検証・権限チェック
// ============================================

import { Request, Response, NextFunction } from 'express';
import type { TokenPayload } from '@customer-support/types';
import { AuthService } from '../services/auth.service';
import { Logger } from '../utils/logger';

// Express Request型の拡張
export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
  permissions?: string[];
  body: any;
  params: any;
  query: any;
}

export class AuthMiddleware {
  private authService: AuthService;
  private logger: Logger;

  constructor() {
    this.authService = new AuthService();
    this.logger = new Logger('AuthMiddleware');
  }

  /**
   * JWT認証必須ミドルウェア
   */
  requireAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const token = this.extractToken(req);
      
      if (!token) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'AUTH_REQUIRED',
            message: 'Authentication required'
          }
        });
      }

      // トークン検証
      const payload = await this.authService.verifyAccessToken(token);
      
      // リクエストオブジェクトにユーザー情報を追加
      req.user = payload;
      req.permissions = payload.permissions;

      // 最終アクティビティ更新（非同期）
      this.updateLastActivity(payload.session_id).catch(error => {
        this.logger.warn('Failed to update last activity', { error });
      });

      next();

    } catch (error) {
      this.logger.warn('Authentication failed', { 
        error: error.message,
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired token'
        }
      });
    }
  };

  /**
   * オプショナル認証ミドルウェア（ログイン状態チェックのみ）
   */
  optionalAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const token = this.extractToken(req);
      
      if (token) {
        const payload = await this.authService.verifyAccessToken(token);
        req.user = payload;
        req.permissions = payload.permissions;
      }

      next();

    } catch (error) {
      // オプショナル認証なのでエラーでも処理を続行
      this.logger.debug('Optional authentication failed', { error: error.message });
      next();
    }
  };

  /**
   * 権限チェックミドルウェア
   * @param permission 必要な権限
   */
  requirePermission = (permission: string) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'AUTH_REQUIRED',
            message: 'Authentication required'
          }
        });
      }

      // 管理者は全ての権限を持つ
      if (req.user.role === 'admin') {
        return next();
      }

      // 具体的な権限チェック
      const hasPermission = this.checkPermission(req.user, permission, req);
      
      if (!hasPermission) {
        this.logger.warn('Insufficient permissions', {
          user_id: req.user.sub,
          required_permission: permission,
          user_permissions: req.permissions
        });

        return res.status(403).json({
          success: false,
          error: {
            code: 'INSUFFICIENT_PERMISSIONS',
            message: 'Insufficient permissions',
            details: { required_permission: permission }
          }
        });
      }

      next();
    };
  };

  /**
   * ロール制限ミドルウェア
   * @param allowedRoles 許可されたロール
   */
  requireRole = (allowedRoles: string | string[]) => {
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    
    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'AUTH_REQUIRED',
            message: 'Authentication required'
          }
        });
      }

      if (!roles.includes(req.user.role)) {
        this.logger.warn('Role access denied', {
          user_id: req.user.sub,
          user_role: req.user.role,
          required_roles: roles
        });

        return res.status(403).json({
          success: false,
          error: {
            code: 'ROLE_ACCESS_DENIED',
            message: 'Access denied for current role'
          }
        });
      }

      next();
    };
  };

  /**
   * リソース所有者チェックミドルウェア
   * @param resourceParam リソースIDのパラメータ名
   * @param resourceType リソースタイプ
   */
  requireOwnership = (resourceParam: string, resourceType: 'ticket' | 'user') => {
    return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'AUTH_REQUIRED',
            message: 'Authentication required'
          }
        });
      }

      // 管理者は全リソースにアクセス可能
      if (req.user.role === 'admin') {
        return next();
      }

      const resourceId = req.params[resourceParam];
      if (!resourceId) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_RESOURCE_ID',
            message: 'Resource ID is required'
          }
        });
      }

      try {
        const isOwner = await this.checkResourceOwnership(
          req.user,
          resourceId,
          resourceType
        );

        if (!isOwner) {
          this.logger.warn('Resource access denied', {
            user_id: req.user.sub,
            resource_type: resourceType,
            resource_id: resourceId
          });

          return res.status(403).json({
            success: false,
            error: {
              code: 'RESOURCE_ACCESS_DENIED',
              message: 'Access denied to this resource'
            }
          });
        }

        next();

      } catch (error) {
        this.logger.error('Ownership check failed', { error });
        return res.status(500).json({
          success: false,
          error: {
            code: 'OWNERSHIP_CHECK_FAILED',
            message: 'Failed to verify resource ownership'
          }
        });
      }
    };
  };

  /**
   * 企業メンバーチェックミドルウェア
   */
  requireCompanyMember = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Authentication required'
        }
      });
    }

    // 管理者は全企業にアクセス可能
    if (req.user.role === 'admin') {
      return next();
    }

    if (!req.user.company_id) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'NO_COMPANY_ASSOCIATION',
          message: 'User is not associated with any company'
        }
      });
    }

    next();
  };

  /**
   * プライベートメソッド群
   */

  /**
   * リクエストからJWTトークンを抽出
   */
  private extractToken(req: Request): string | null {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }

    // Cookieからも確認（Optional）
    const cookieToken = req.cookies?.access_token;
    if (cookieToken) {
      return cookieToken;
    }

    return null;
  }

  /**
   * 権限チェック実行
   */
  private checkPermission(user: TokenPayload, permission: string, req: AuthenticatedRequest): boolean {
    const permissions = user.permissions || [];

    // ワイルドカード権限チェック
    if (permissions.includes('*') || permissions.includes(permission)) {
      return true;
    }

    // リソース固有の権限チェック（例：自分のチケットのみ）
    if (permission.includes(':own')) {
      return this.checkOwnResourcePermission(user, permission, req);
    }

    // 階層的権限チェック
    const permissionParts = permission.split(':');
    for (let i = permissionParts.length; i > 0; i--) {
      const parentPermission = permissionParts.slice(0, i).join(':') + ':*';
      if (permissions.includes(parentPermission)) {
        return true;
      }
    }

    return false;
  }

  /**
   * 自分のリソースに対する権限チェック
   */
  private checkOwnResourcePermission(
    user: TokenPayload, 
    permission: string, 
    req: AuthenticatedRequest
  ): boolean {
    const resourceId = req.params.id || req.params.ticketId || req.params.userId;
    
    if (!resourceId) {
      return false;
    }

    // チケットの場合：作成者または同じ企業のユーザー
    if (permission.startsWith('ticket:') && req.route?.path.includes('/tickets')) {
      // 実際の実装では、データベースでチケットの所有者をチェック
      // ここでは簡略化
      return true;
    }

    // ユーザープロフィールの場合：自分自身
    if (permission.startsWith('profile:') && resourceId === user.sub) {
      return true;
    }

    return false;
  }

  /**
   * リソース所有権チェック
   */
  private async checkResourceOwnership(
    user: TokenPayload,
    resourceId: string,
    resourceType: 'ticket' | 'user'
  ): Promise<boolean> {
    // データベースサービスを使用してリソース所有権を確認
    // 実装は簡略化（実際にはDatabaseServiceを使用）
    
    if (resourceType === 'user') {
      return resourceId === user.sub;
    }

    if (resourceType === 'ticket') {
      // チケットの場合：作成者、担当者、または同じ企業
      // 実際の実装ではデータベースクエリが必要
      return true; // 簡略化
    }

    return false;
  }

  /**
   * セッション最終アクティビティ更新
   */
  private async updateLastActivity(sessionId: string): Promise<void> {
    // Redis上のセッション情報を更新
    // 実装は簡略化
  }
}

/**
 * ミドルウェアインスタンス
 */
// 遅延インスタンス化
let _authMiddleware: AuthMiddleware | null = null;

export const getAuthMiddleware = (): AuthMiddleware => {
  if (!_authMiddleware) {
    // 環境変数の確認
    if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
      throw new Error('JWT secrets are required. Please check your environment variables.');
    }
    _authMiddleware = new AuthMiddleware();
  }
  return _authMiddleware;
};

// 後方互換性のため（遅延インスタンス化）
export const authMiddleware = {
  requireAuth: (req: any, res: any, next: any) => getAuthMiddleware().requireAuth(req, res, next),
  optionalAuth: (req: any, res: any, next: any) => getAuthMiddleware().optionalAuth(req, res, next),
  requireRole: (roles: string[]) => (req: any, res: any, next: any) => getAuthMiddleware().requireRole(roles)(req, res, next),
  requireAdmin: (req: any, res: any, next: any) => getAuthMiddleware().requireAdmin(req, res, next),
  requireAgent: (req: any, res: any, next: any) => getAuthMiddleware().requireAgent(req, res, next),
};