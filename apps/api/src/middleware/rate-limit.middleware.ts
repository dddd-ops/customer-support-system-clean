// ============================================
// レート制限ミドルウェア
// ============================================

import rateLimit from 'express-rate-limit';

/**
 * 認証エンドポイントのレート制限（厳しめ）
 */
const authEndpoint = rateLimit({
  windowMs: 60 * 1000, // 1分
  max: 5, // 5リクエスト
  message: 'Too many authentication attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
});

/**
 * トークンリフレッシュのレート制限
 */
const tokenRefresh = rateLimit({
  windowMs: 60 * 1000, // 1分
  max: 10, // 10リクエスト
  message: 'Too many token refresh requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * パスワード変更のレート制限
 */
const passwordChange = rateLimit({
  windowMs: 60 * 60 * 1000, // 1時間
  max: 3, // 3リクエスト
  message: 'Too many password change attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * 一般的なAPIのレート制限
 */
const apiGeneral = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分
  max: 100, // 100リクエスト
  message: 'Too many requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * AI処理のレート制限
 */
const aiEndpoint = rateLimit({
  windowMs: 60 * 1000, // 1分
  max: 10, // 10リクエスト
  message: 'Too many AI requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * チケット作成のレート制限
 */
const ticketCreation = rateLimit({
  windowMs: 60 * 1000, // 1分
  max: 3, // 3リクエスト
  message: 'Too many ticket creation requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * レスポンス作成のレート制限
 */
const responseCreation = rateLimit({
  windowMs: 60 * 1000, // 1分
  max: 5, // 5リクエスト
  message: 'Too many response creation requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * APIエンドポイントのレート制限
 */
const apiEndpoint = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分
  max: 100, // 100リクエスト
  message: 'Too many API requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * 検索エンドポイントのレート制限
 */
const searchEndpoint = rateLimit({
  windowMs: 60 * 1000, // 1分
  max: 20, // 20リクエスト
  message: 'Too many search requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * オートコンプリートエンドポイントのレート制限
 */
const autocompleteEndpoint = rateLimit({
  windowMs: 60 * 1000, // 1分
  max: 30, // 30リクエスト
  message: 'Too many autocomplete requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * ファイルアップロードのレート制限
 */
const fileUpload = rateLimit({
  windowMs: 60 * 1000, // 1分
  max: 10, // 10ファイル
  message: 'Too many file upload requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * バルク操作のレート制限
 */
const bulkOperation = rateLimit({
  windowMs: 60 * 1000, // 1分
  max: 5, // 5リクエスト
  message: 'Too many bulk operation requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * エクスポートエンドポイントのレート制限
 */
const exportEndpoint = rateLimit({
  windowMs: 5 * 60 * 1000, // 5分
  max: 3, // 3リクエスト
  message: 'Too many export requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * 満足度評価のレート制限
 */
const satisfactionSubmission = rateLimit({
  windowMs: 60 * 1000, // 1分
  max: 5, // 5リクエスト
  message: 'Too many satisfaction submissions, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// オブジェクトとしてエクスポート
export const rateLimitMiddleware = {
  authEndpoint,
  tokenRefresh,
  passwordChange,
  apiGeneral,
  apiEndpoint,
  ticketCreation,
  responseCreation,
  searchEndpoint,
  autocompleteEndpoint,
  fileUpload,
  bulkOperation,
  exportEndpoint,
  satisfactionSubmission,
  aiEndpoint,
};
