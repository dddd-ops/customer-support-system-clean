// ============================================
// 権限チェックミドルウェア
// ============================================

import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './auth.middleware';

/**
 * 認証必須ミドルウェア
 * ユーザーがログインしているかチェック
 */
export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Authentication required'
      }
    });
    return;
  }

  next();
}

/**
 * 管理者権限必須ミドルウェア
 * ユーザーが管理者（admin）ロールを持っているかチェック
 */
export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Authentication required'
      }
    });
    return;
  }

  if (req.user.role !== 'admin') {
    res.status(403).json({
      success: false,
      error: {
        code: 'INSUFFICIENT_PERMISSIONS',
        message: 'Admin role required'
      }
    });
    return;
  }

  next();
}

/**
 * エージェント以上の権限必須ミドルウェア
 * ユーザーがエージェントまたは管理者ロールを持っているかチェック
 */
export function requireAgent(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Authentication required'
      }
    });
    return;
  }

  const allowedRoles = ['agent', 'admin'];
  if (!allowedRoles.includes(req.user.role)) {
    res.status(403).json({
      success: false,
      error: {
        code: 'INSUFFICIENT_PERMISSIONS',
        message: 'Agent or admin role required'
      }
    });
    return;
  }

  next();
}

/**
 * 特定のロールを要求するミドルウェアファクトリー
 * @param allowedRoles 許可されるロールの配列
 * @returns ミドルウェア関数
 */
export function requireRole(...allowedRoles: string[]) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Authentication required'
        }
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: `Required role: ${allowedRoles.join(' or ')}`
        }
      });
      return;
    }

    next();
  };
}

/**
 * リソース所有者または管理者権限チェックミドルウェアファクトリー
 * @param getUserIdFromRequest リクエストからユーザーIDを取得する関数
 * @returns ミドルウェア関数
 */
export function requireOwnerOrAdmin(
  getUserIdFromRequest: (req: AuthenticatedRequest) => number | string
) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Authentication required'
        }
      });
      return;
    }

    const resourceUserId = getUserIdFromRequest(req);
    const currentUserId = parseInt(req.user.sub);

    // 管理者、または本人の場合は許可
    if (req.user.role === 'admin' || currentUserId === parseInt(String(resourceUserId))) {
      next();
      return;
    }

    res.status(403).json({
      success: false,
      error: {
        code: 'INSUFFICIENT_PERMISSIONS',
        message: 'You can only access your own resources'
      }
    });
  };
}

/**
 * パーミッションベースの権限チェックミドルウェアファクトリー
 * @param requiredPermissions 必要なパーミッションの配列
 * @returns ミドルウェア関数
 */
export function requirePermissions(...requiredPermissions: string[]) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Authentication required'
        }
      });
      return;
    }

    const userPermissions = req.permissions || [];

    // 必要なパーミッションをすべて持っているかチェック
    const hasAllPermissions = requiredPermissions.every(
      (permission) => userPermissions.includes(permission)
    );

    if (!hasAllPermissions) {
      res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: `Required permissions: ${requiredPermissions.join(', ')}`
        }
      });
      return;
    }

    next();
  };
}

/**
 * いずれかのパーミッションを持っていればOKなミドルウェアファクトリー
 * @param permissions パーミッションの配列
 * @returns ミドルウェア関数
 */
export function requireAnyPermission(...permissions: string[]) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Authentication required'
        }
      });
      return;
    }

    const userPermissions = req.permissions || [];

    // いずれかのパーミッションを持っているかチェック
    const hasAnyPermission = permissions.some(
      (permission) => userPermissions.includes(permission)
    );

    if (!hasAnyPermission) {
      res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: `Required any of: ${permissions.join(', ')}`
        }
      });
      return;
    }

    next();
  };
}

/**
 * アカウントのアクティブ状態チェックミドルウェア
 */
export function requireActiveAccount(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Authentication required'
      }
    });
    return;
  }

  // アカウントがアクティブかチェック（is_activeフィールドがあると仮定）
  if (req.user.is_active === false) {
    res.status(403).json({
      success: false,
      error: {
        code: 'ACCOUNT_INACTIVE',
        message: 'Your account has been deactivated. Please contact support.'
      }
    });
    return;
  }

  next();
}

/**
 * メール確認済みチェックミドルウェア
 */
export function requireVerifiedEmail(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Authentication required'
      }
    });
    return;
  }

  // メールが確認済みかチェック（email_verifiedフィールドがあると仮定）
  if (!req.user.email_verified) {
    res.status(403).json({
      success: false,
      error: {
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Please verify your email address to access this resource'
      }
    });
    return;
  }

  next();
}

