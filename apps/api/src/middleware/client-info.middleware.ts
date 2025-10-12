// ============================================
// クライアント情報抽出ミドルウェア
// ============================================

import { Request, Response, NextFunction } from 'express';

/**
 * クライアント情報の型定義
 */
export interface ClientInfo {
  ip: string;
  userAgent: string | undefined;
  deviceType?: 'desktop' | 'mobile' | 'tablet';
  os?: string;
  browser?: string;
}

/**
 * Request型の拡張（クライアント情報付き）
 */
export interface RequestWithClientInfo extends Request {
  clientInfo?: ClientInfo;
}

/**
 * クライアント情報抽出ミドルウェア
 * リクエストからIP、User-Agent等を抽出してreq.clientInfoに追加
 */
export function extractClientInfo(
  req: RequestWithClientInfo,
  res: Response,
  next: NextFunction
): void {
  // IPアドレスの取得
  const ip = (
    req.headers['x-forwarded-for'] as string ||
    req.headers['x-real-ip'] as string ||
    req.ip ||
    req.socket.remoteAddress ||
    'unknown'
  ).split(',')[0].trim();

  // User-Agentの取得
  const userAgent = req.get('User-Agent');

  // デバイスタイプの推測
  const deviceType = detectDeviceType(userAgent);

  // OSの推測
  const os = detectOS(userAgent);

  // ブラウザの推測
  const browser = detectBrowser(userAgent);

  // クライアント情報をリクエストオブジェクトに追加
  req.clientInfo = {
    ip,
    userAgent,
    deviceType,
    os,
    browser
  };

  next();
}

/**
 * デバイスタイプの検出
 */
function detectDeviceType(userAgent?: string): 'desktop' | 'mobile' | 'tablet' | undefined {
  if (!userAgent) return undefined;

  const ua = userAgent.toLowerCase();

  // タブレットの検出
  if (/(ipad|tablet|playbook|silk)|(android(?!.*mobile))/i.test(userAgent)) {
    return 'tablet';
  }

  // モバイルの検出
  if (/mobile|android|iphone|ipod|blackberry|iemobile|opera mini/i.test(userAgent)) {
    return 'mobile';
  }

  // デスクトップ
  return 'desktop';
}

/**
 * OSの検出
 */
function detectOS(userAgent?: string): string | undefined {
  if (!userAgent) return undefined;

  const ua = userAgent.toLowerCase();

  if (ua.includes('windows')) return 'Windows';
  if (ua.includes('mac os')) return 'macOS';
  if (ua.includes('linux')) return 'Linux';
  if (ua.includes('android')) return 'Android';
  if (ua.includes('iphone') || ua.includes('ipad')) return 'iOS';

  return 'Unknown';
}

/**
 * ブラウザの検出
 */
function detectBrowser(userAgent?: string): string | undefined {
  if (!userAgent) return undefined;

  const ua = userAgent.toLowerCase();

  if (ua.includes('edg/')) return 'Edge';
  if (ua.includes('chrome/')) return 'Chrome';
  if (ua.includes('safari/') && !ua.includes('chrome')) return 'Safari';
  if (ua.includes('firefox/')) return 'Firefox';
  if (ua.includes('opera/') || ua.includes('opr/')) return 'Opera';

  return 'Unknown';
}

/**
 * クライアント情報を取得するヘルパー関数
 * ミドルウェアを使用しない場合の代替手段
 */
export function getClientInfo(req: Request): ClientInfo {
  const ip = (
    req.headers['x-forwarded-for'] as string ||
    req.headers['x-real-ip'] as string ||
    req.ip ||
    req.socket.remoteAddress ||
    'unknown'
  ).split(',')[0].trim();

  const userAgent = req.get('User-Agent');

  return {
    ip,
    userAgent,
    deviceType: detectDeviceType(userAgent),
    os: detectOS(userAgent),
    browser: detectBrowser(userAgent)
  };
}

