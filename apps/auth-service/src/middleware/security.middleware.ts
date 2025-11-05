// ============================================
// セキュリティミドルウェア
// ============================================

import { Request, Response, NextFunction } from 'express';
import { Logger } from '../utils/logger';
import { AppError } from './error.middleware';

const logger = new Logger('Security');

/**
 * セキュリティヘッダーミドルウェア
 */
export const securityMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // セキュリティヘッダーを設定
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // HSTS (HTTP Strict Transport Security) - 本番環境のみ
  if (process.env.NODE_ENV === 'production') {
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload'
    );
  }

  next();
};

/**
 * IPホワイトリストチェックミドルウェア
 * 環境変数 ALLOWED_IPS で許可するIPアドレスを設定
 */
export const ipWhitelistMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const allowedIPs = process.env.ALLOWED_IPS?.split(',').map(ip => ip.trim()) || [];
  
  // ホワイトリストが設定されていない、または開発環境の場合はスキップ
  if (allowedIPs.length === 0 || process.env.NODE_ENV === 'development') {
    return next();
  }

  const clientIP = req.ip || req.socket.remoteAddress;

  if (!clientIP || !allowedIPs.includes(clientIP)) {
    logger.warn('Access denied: IP not in whitelist', {
      clientIP,
      url: req.url
    });
    throw new AppError('Access denied', 403, 'IP_NOT_ALLOWED');
  }

  next();
};

/**
 * リクエストサイズ制限ミドルウェア
 */
export const requestSizeLimitMiddleware = (maxSize: number = 10 * 1024 * 1024) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const contentLength = parseInt(req.get('content-length') || '0', 10);
    
    if (contentLength > maxSize) {
      logger.warn('Request size exceeds limit', {
        contentLength,
        maxSize,
        url: req.url
      });
      throw new AppError(
        'Request entity too large',
        413,
        'REQUEST_TOO_LARGE'
      );
    }

    next();
  };
};

/**
 * CORS設定の動的検証
 */
export const validateCORS = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const origin = req.get('origin');
  
  if (!origin) {
    return next();
  }

  const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',').map(o => o.trim()) || [];
  
  // 開発環境では全オリジンを許可
  if (process.env.NODE_ENV === 'development') {
    return next();
  }

  if (!allowedOrigins.includes(origin)) {
    logger.warn('CORS policy violation', {
      origin,
      url: req.url
    });
    throw new AppError('Origin not allowed', 403, 'CORS_VIOLATION');
  }

  next();
};

/**
 * リファラーチェックミドルウェア
 * 重要な操作（削除、更新など）に適用
 */
export const checkReferer = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const referer = req.get('referer');
  const allowedDomains = process.env.ALLOWED_REFERERS?.split(',').map(d => d.trim()) || [];

  // 開発環境ではスキップ
  if (process.env.NODE_ENV === 'development') {
    return next();
  }

  // リファラーが設定されていない、または許可されていない場合
  if (!referer || !allowedDomains.some(domain => referer.includes(domain))) {
    logger.warn('Invalid referer', {
      referer,
      url: req.url
    });
    throw new AppError('Invalid referer', 403, 'INVALID_REFERER');
  }

  next();
};

/**
 * ユーザーエージェントチェックミドルウェア
 * ボットやスクレイパーを検出
 */
export const checkUserAgent = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const userAgent = req.get('user-agent') || '';
  
  // 疑わしいユーザーエージェントのパターン
  const suspiciousPatterns = [
    /bot/i,
    /crawler/i,
    /spider/i,
    /scraper/i,
    /curl/i,
    /wget/i
  ];

  const isSuspicious = suspiciousPatterns.some(pattern => pattern.test(userAgent));

  if (isSuspicious) {
    logger.warn('Suspicious user agent detected', {
      userAgent,
      url: req.url,
      ip: req.ip
    });
    
    // 本番環境では疑わしいユーザーエージェントをブロック
    if (process.env.NODE_ENV === 'production' && process.env.BLOCK_BOTS === 'true') {
      throw new AppError('Access denied', 403, 'SUSPICIOUS_USER_AGENT');
    }
  }

  next();
};

/**
 * APIキー検証ミドルウェア
 * 外部APIアクセスなどに使用
 */
export const validateApiKey = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const apiKey = req.get('x-api-key');
  const validApiKeys = process.env.VALID_API_KEYS?.split(',').map(k => k.trim()) || [];

  if (!apiKey || !validApiKeys.includes(apiKey)) {
    logger.warn('Invalid API key', {
      url: req.url,
      ip: req.ip
    });
    throw new AppError('Invalid API key', 401, 'INVALID_API_KEY');
  }

  next();
};
