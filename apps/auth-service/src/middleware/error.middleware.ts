// ============================================
// エラーハンドリングミドルウェア
// ============================================

import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Logger } from '../utils/logger';

const logger = new Logger('ErrorMiddleware');

/**
 * カスタムエラークラス
 */
export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;
  public code?: string;
  public details?: any;

  constructor(
    message: string,
    statusCode: number = 500,
    code?: string,
    details?: any
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.isOperational = true;
    this.code = code;
    this.details = details;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * エラーレスポンス型
 */
interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
    stack?: string;
  };
  requestId?: string;
  timestamp: string;
}

/**
 * エラーハンドリングミドルウェア
 */
export const errorMiddleware = (
  err: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // エラーログ出力
  logger.error('Error occurred', {
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    requestId: (req as any).requestId
  });

  // デフォルト値
  let statusCode = 500;
  let errorCode = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected error occurred';
  let details: any = undefined;

  // AppError の場合
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    errorCode = err.code || errorCode;
    message = err.message;
    details = err.details;
  }
  // Zod バリデーションエラー
  else if (err instanceof ZodError) {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = err.errors.reduce((acc: Record<string, string>, error: any) => {
      const path = error.path.join('.');
      acc[path] = error.message;
      return acc;
    }, {});
  }
  // 一般的なバリデーションエラー
  else if (err.name === 'ValidationError') {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
    message = err.message;
  }
  // JWT エラー
  else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    errorCode = 'INVALID_TOKEN';
    message = 'Invalid authentication token';
  }
  else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    errorCode = 'TOKEN_EXPIRED';
    message = 'Authentication token has expired';
  }
  // データベースエラー
  else if (err.name === 'QueryFailedError') {
    statusCode = 500;
    errorCode = 'DATABASE_ERROR';
    message = 'Database operation failed';
  }
  // 一般的なエラー
  else {
    message = err.message || message;
  }

  // エラーレスポンスの構築
  const errorResponse: ErrorResponse = {
    success: false,
    error: {
      code: errorCode,
      message: message,
      ...(details && { details })
    },
    requestId: (req as any).requestId,
    timestamp: new Date().toISOString()
  };

  // 開発環境ではスタックトレースを含める
  if (process.env.NODE_ENV === 'development') {
    errorResponse.error.stack = err.stack;
  }

  // レスポンス送信
  res.status(statusCode).json(errorResponse);
};

/**
 * 404 Not Found ハンドラー
 */
export const notFoundHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const error = new AppError(
    `Route ${req.method} ${req.url} not found`,
    404,
    'NOT_FOUND'
  );
  next(error);
};

/**
 * 非同期ハンドラーのラッパー
 * エラーを自動的にnextに渡す
 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * よく使うエラーファクトリー関数
 */
export const ErrorFactory = {
  badRequest: (message: string, details?: any) => 
    new AppError(message, 400, 'BAD_REQUEST', details),

  unauthorized: (message: string = 'Unauthorized') => 
    new AppError(message, 401, 'UNAUTHORIZED'),

  forbidden: (message: string = 'Forbidden') => 
    new AppError(message, 403, 'FORBIDDEN'),

  notFound: (resource: string) => 
    new AppError(`${resource} not found`, 404, 'NOT_FOUND'),

  conflict: (message: string, details?: any) => 
    new AppError(message, 409, 'CONFLICT', details),

  unprocessable: (message: string, details?: any) => 
    new AppError(message, 422, 'UNPROCESSABLE_ENTITY', details),

  tooManyRequests: (message: string = 'Too many requests') => 
    new AppError(message, 429, 'TOO_MANY_REQUESTS'),

  internal: (message: string = 'Internal server error') => 
    new AppError(message, 500, 'INTERNAL_SERVER_ERROR'),

  serviceUnavailable: (message: string = 'Service temporarily unavailable') => 
    new AppError(message, 503, 'SERVICE_UNAVAILABLE')
};
