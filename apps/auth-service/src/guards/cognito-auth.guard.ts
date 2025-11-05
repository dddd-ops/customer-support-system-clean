import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { cognitoJwtService } from '../services/cognito-jwt.service';
import { Logger } from '../utils/logger';

@Injectable()
export class CognitoAuthGuard implements CanActivate {
  private logger: Logger;

  constructor() {
    this.logger = new Logger('CognitoAuthGuard');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader) {
      this.logger.warn('No authorization header found', {
        ip: request.ip,
        userAgent: request.get('User-Agent'),
        path: request.path,
      });
      throw new UnauthorizedException('Authorization header is required');
    }

    if (!authHeader.startsWith('Bearer ')) {
      this.logger.warn('Invalid authorization header format', {
        ip: request.ip,
        userAgent: request.get('User-Agent'),
        path: request.path,
      });
      throw new UnauthorizedException('Invalid authorization header format');
    }

    try {
      // JWTトークンを検証
      const userInfo = await cognitoJwtService.getUserInfo(authHeader);
      
      // リクエストオブジェクトにユーザー情報を追加
      request.user = userInfo;
      request.token = authHeader;

      this.logger.info('User authenticated successfully', {
        userId: userInfo.id,
        username: userInfo.username,
        email: userInfo.email,
        ip: request.ip,
        path: request.path,
      });

      return true;
    } catch (error) {
      this.logger.error('Authentication failed', {
        error: error.message,
        ip: request.ip,
        userAgent: request.get('User-Agent'),
        path: request.path,
      });

      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}

/**
 * オプショナル認証ガード
 * トークンがある場合は認証、ない場合はそのまま通す
 */
@Injectable()
export class OptionalCognitoAuthGuard implements CanActivate {
  private logger: Logger;

  constructor() {
    this.logger = new Logger('OptionalCognitoAuthGuard');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // トークンがない場合はそのまま通す
      return true;
    }

    try {
      // トークンがある場合は認証を試行
      const userInfo = await cognitoJwtService.getUserInfo(authHeader);
      request.user = userInfo;
      request.token = authHeader;

      this.logger.info('Optional authentication successful', {
        userId: userInfo.id,
        username: userInfo.username,
        ip: request.ip,
        path: request.path,
      });

      return true;
    } catch (error) {
      this.logger.warn('Optional authentication failed, continuing without auth', {
        error: error.message,
        ip: request.ip,
        path: request.path,
      });

      // 認証に失敗してもそのまま通す
      return true;
    }
  }
}

/**
 * 管理者権限ガード
 * 認証済みユーザーが管理者権限を持っているかチェック
 */
@Injectable()
export class AdminGuard implements CanActivate {
  private logger: Logger;

  constructor() {
    this.logger = new Logger('AdminGuard');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      this.logger.warn('Admin access denied: User not authenticated', {
        ip: request.ip,
        path: request.path,
      });
      throw new UnauthorizedException('Authentication required');
    }

    // 簡易版：管理者権限のチェック
    // 実際の実装では、データベースからユーザーの権限を確認
    const isAdmin = user.username === 'admin' || user.email?.includes('admin');
    
    if (!isAdmin) {
      this.logger.warn('Admin access denied', {
        userId: user.id,
        username: user.username,
        ip: request.ip,
        path: request.path,
      });
      throw new UnauthorizedException('Admin privileges required');
    }

    this.logger.info('Admin access granted', {
      userId: user.id,
      username: user.username,
      ip: request.ip,
      path: request.path,
    });

    return true;
  }
}

