// ============================================
// クッキー設定ユーティリティ
// ============================================

import { CookieOptions } from 'express';

/**
 * 安全なクッキーオプションを取得
 * 環境に応じて適切な設定を返す
 */
export function getSecureCookieOptions(
  maxAge?: number,
  customOptions?: Partial<CookieOptions>
): CookieOptions {
  const isProduction = process.env.NODE_ENV === 'production';

  const defaultOptions: CookieOptions = {
    httpOnly: true,  // JavaScriptからのアクセスを防ぐ
    secure: isProduction,  // HTTPS接続時のみ送信（本番環境）
    sameSite: isProduction ? 'strict' : 'lax',  // CSRF対策
    maxAge: maxAge || 7 * 24 * 60 * 60 * 1000,  // デフォルト7日
    path: '/',
    ...customOptions
  };

  return defaultOptions;
}

/**
 * リフレッシュトークン用のクッキーオプション
 */
export function getRefreshTokenCookieOptions(rememberMe: boolean = false): CookieOptions {
  const maxAge = rememberMe
    ? 30 * 24 * 60 * 60 * 1000  // 30日
    : 7 * 24 * 60 * 60 * 1000;   // 7日

  return getSecureCookieOptions(maxAge, {
    httpOnly: true,
    sameSite: 'strict'
  });
}

/**
 * アクセストークン用のクッキーオプション
 */
export function getAccessTokenCookieOptions(): CookieOptions {
  return getSecureCookieOptions(15 * 60 * 1000, {  // 15分
    httpOnly: true,
    sameSite: 'strict'
  });
}

/**
 * セッションクッキー用のオプション
 */
export function getSessionCookieOptions(): CookieOptions {
  return getSecureCookieOptions(24 * 60 * 60 * 1000, {  // 24時間
    httpOnly: true,
    sameSite: 'lax'
  });
}

/**
 * CSRF トークン用のクッキーオプション
 */
export function getCsrfTokenCookieOptions(): CookieOptions {
  return getSecureCookieOptions(24 * 60 * 60 * 1000, {  // 24時間
    httpOnly: false,  // JavaScriptからアクセス可能（CSRF対策で必要）
    sameSite: 'strict'
  });
}

/**
 * 開発環境かどうかを判定
 */
export function isDevelopment(): boolean {
  return process.env.NODE_ENV === 'development';
}

/**
 * 本番環境かどうかを判定
 */
export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

/**
 * ステージング環境かどうかを判定
 */
export function isStaging(): boolean {
  return process.env.NODE_ENV === 'staging';
}

