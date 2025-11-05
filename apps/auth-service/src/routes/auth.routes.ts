// ============================================
// 認証ルート定義
// ============================================

import { Router } from 'express';
import { getAuthController } from '../controllers/auth.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { rateLimitMiddleware } from '../middleware/rate-limit.middleware';

const router = Router();

// -----------------------------------------
// 公開エンドポイント（認証不要）
// -----------------------------------------

/**
 * ユーザーログイン
 * POST /api/auth/login
 */
router.post('/login', 
  rateLimitMiddleware.authEndpoint, // レート制限（1分間に5回まで）
  (req, res, next) => getAuthController().login(req, res, next)
);

/**
 * トークンリフレッシュ
 * POST /api/auth/refresh
 */
router.post('/refresh', 
  rateLimitMiddleware.tokenRefresh, // レート制限（1分間に10回まで）
  (req, res, next) => getAuthController().refreshToken(req, res, next)
);

// -----------------------------------------
// 認証必須エンドポイント
// -----------------------------------------

/**
 * ログアウト
 * POST /api/auth/logout
 */
router.post('/logout',
  authMiddleware.requireAuth,
  (req, res, next) => getAuthController().logout(req, res, next)
);

/**
 * 現在のユーザー情報取得
 * GET /api/auth/me
 */
router.get('/me',
  authMiddleware.requireAuth,
  (req, res, next) => getAuthController().getMe(req, res, next)
);

/**
 * プロフィール更新
 * PUT /api/auth/profile
 */
router.put('/profile',
  authMiddleware.requireAuth,
  (req, res, next) => getAuthController().updateProfile(req, res, next)
);

/**
 * パスワード変更
 * PUT /api/auth/password
 */
router.put('/password',
  authMiddleware.requireAuth,
  rateLimitMiddleware.passwordChange, // レート制限（1時間に3回まで）
  (req, res, next) => getAuthController().changePassword(req, res, next)
);

/**
 * アクティブセッション一覧取得
 * GET /api/auth/sessions
 */
router.get('/sessions',
  authMiddleware.requireAuth,
  (req, res, next) => getAuthController().getSessions(req, res, next)
);

/**
 * 特定セッション削除（他デバイスからのログアウト）
 * DELETE /api/auth/sessions/:sessionId
 */
router.delete('/sessions/:sessionId',
  authMiddleware.requireAuth,
  (req, res, next) => getAuthController().revokeSession(req, res, next)
);

/**
 * 全セッション削除（全デバイスからのログアウト）
 * DELETE /api/auth/sessions
 */
router.delete('/sessions',
  authMiddleware.requireAuth,
  (req, res, next) => getAuthController().revokeAllSessions(req, res, next)
);

// -----------------------------------------
// 管理者専用エンドポイント
// -----------------------------------------

/**
 * ユーザーアカウントロック
 * POST /api/auth/admin/lock/:userId
 */
router.post('/admin/lock/:userId',
  authMiddleware.requireAuth,
  authMiddleware.requireRole('admin'),
  (req, res, next) => getAuthController().lockUserAccount(req, res, next)
);

/**
 * ユーザーアカウントロック解除
 * POST /api/auth/admin/unlock/:userId
 */
router.post('/admin/unlock/:userId',
  authMiddleware.requireAuth,
  authMiddleware.requireRole('admin'),
  (req, res, next) => getAuthController().unlockUserAccount(req, res, next)
);

/**
 * ユーザーセッション強制終了
 * DELETE /api/auth/admin/sessions/:userId
 */
router.delete('/admin/sessions/:userId',
  authMiddleware.requireAuth,
  authMiddleware.requireRole('admin'),
  (req, res, next) => getAuthController().forceLogoutUser(req, res, next)
);

// -----------------------------------------
// ヘルスチェック・デバッグエンドポイント
// -----------------------------------------

/**
 * 認証システムヘルスチェック
 * GET /api/auth/health
 */
router.get('/health', (req, res, next) => getAuthController().healthCheck(req, res, next));

/**
 * トークン検証テスト（開発用）
 * GET /api/auth/verify-token
 */
if (process.env.NODE_ENV === 'development') {
  router.get('/verify-token',
    authMiddleware.requireAuth,
    (req, res) => {
      res.json({
        success: true,
        data: {
          message: 'Token is valid',
          user: req.user,
          permissions: req.permissions
        }
      });
    }
  );
}

export default router;