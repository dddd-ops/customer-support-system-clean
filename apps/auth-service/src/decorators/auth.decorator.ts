import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthenticatedRequest } from '../middleware/cognito-auth.middleware';

/**
 * 認証済みユーザー情報を取得するデコレータ
 * コントローラーのメソッドで使用
 */
export const CurrentUser = createParamDecorator(
  (data: string | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user) {
      throw new Error('User not authenticated');
    }

    // 特定のプロパティが指定された場合はそのプロパティを返す
    if (data) {
      return user[data as keyof typeof user];
    }

    // 指定がない場合はユーザー情報全体を返す
    return user;
  },
);

/**
 * 認証トークンを取得するデコレータ
 */
export const CurrentToken = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.token;
  },
);

/**
 * ユーザーIDを取得するデコレータ
 */
export const CurrentUserId = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user) {
      throw new Error('User not authenticated');
    }

    return user.id;
  },
);

/**
 * ユーザー名を取得するデコレータ
 */
export const CurrentUsername = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user) {
      throw new Error('User not authenticated');
    }

    return user.username;
  },
);

/**
 * メールアドレスを取得するデコレータ
 */
export const CurrentUserEmail = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user) {
      throw new Error('User not authenticated');
    }

    return user.email;
  },
);

