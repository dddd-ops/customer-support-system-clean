import { Request, Response, NextFunction } from 'express';
import { cognitoJwtService } from '../services/cognito-jwt.service';
import { Logger } from '../utils/logger';

// 認証済みリクエストの型定義
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    username: string;
    email: string;
    given_name?: string;
    family_name?: string;
    full_name?: string;
  };
  token?: string;
}

// ロガー
const logger = new Logger('CognitoAuthMiddleware');

/**
 * AWS Cognito JWT認証ミドルウェア
 * API Gateway経由で来るリクエストのJWTトークンを検証
 */
export const cognitoAuthMiddleware = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Authorizationヘッダーからトークンを取得
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      logger.warn('No authorization header found', {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        path: req.path,
      });
      
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authorization header is required',
        code: 'MISSING_AUTH_HEADER',
      });
      return;
    }

    // Bearerトークンの形式をチェック
    if (!authHeader.startsWith('Bearer ')) {
      logger.warn('Invalid authorization header format', {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        path: req.path,
        authHeader: authHeader.substring(0, 20) + '...',
      });
      
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid authorization header format',
        code: 'INVALID_AUTH_FORMAT',
      });
      return;
    }

    // JWTトークンを検証
    const userInfo = await cognitoJwtService.getUserInfo(authHeader);
    
    // リクエストオブジェクトにユーザー情報を追加
    req.user = userInfo;
    req.token = authHeader;

    logger.info('User authenticated successfully', {
      userId: userInfo.id,
      username: userInfo.username,
      email: userInfo.email,
      ip: req.ip,
      path: req.path,
    });

    next();
  } catch (error) {
    logger.error('Authentication failed', {
      error: error.message,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      path: req.path,
    });

    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired token',
      code: 'INVALID_TOKEN',
    });
  }
};

/**
 * オプショナル認証ミドルウェア
 * トークンがある場合は認証、ない場合はそのまま通す
 */
export const optionalCognitoAuthMiddleware = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // トークンがない場合はそのまま通す
      next();
      return;
    }

    // トークンがある場合は認証を試行
    const userInfo = await cognitoJwtService.getUserInfo(authHeader);
    req.user = userInfo;
    req.token = authHeader;

    logger.info('Optional authentication successful', {
      userId: userInfo.id,
      username: userInfo.username,
      ip: req.ip,
      path: req.path,
    });

    next();
  } catch (error) {
    logger.warn('Optional authentication failed, continuing without auth', {
      error: error.message,
      ip: req.ip,
      path: req.path,
    });

    // 認証に失敗してもそのまま通す
    next();
  }
};

/**
 * 管理者権限チェックミドルウェア
 * 認証済みユーザーが管理者権限を持っているかチェック
 */
export const requireAdminMiddleware = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
        code: 'AUTHENTICATION_REQUIRED',
      });
      return;
    }

    // 簡易版：管理者権限のチェック
    // 実際の実装では、データベースからユーザーの権限を確認
    const isAdmin = req.user.username === 'admin' || req.user.email?.includes('admin');
    
    if (!isAdmin) {
      logger.warn('Admin access denied', {
        userId: req.user.id,
        username: req.user.username,
        ip: req.ip,
        path: req.path,
      });
      
      res.status(403).json({
        error: 'Forbidden',
        message: 'Admin privileges required',
        code: 'ADMIN_REQUIRED',
      });
      return;
    }

    logger.info('Admin access granted', {
      userId: req.user.id,
      username: req.user.username,
      ip: req.ip,
      path: req.path,
    });

    next();
  } catch (error) {
    logger.error('Admin check failed', {
      error: error.message,
      ip: req.ip,
      path: req.path,
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to check admin privileges',
      code: 'ADMIN_CHECK_FAILED',
    });
  }
};

