// ============================================
// チケット管理ルート定義
// ============================================

import { Router } from 'express';
import { TicketsController } from '../controllers/tickets.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { rateLimitMiddleware } from '../middleware/rate-limit.middleware';

const router = Router();
const ticketsController = new TicketsController();

// -----------------------------------------
// 全ルートで認証必須
// -----------------------------------------
router.use(authMiddleware.requireAuth);

// -----------------------------------------
// チケット基本CRUD
// -----------------------------------------

/**
 * チケット一覧取得
 * GET /api/tickets
 * 
 * Query Parameters:
 * - page: ページ番号（デフォルト: 1）
 * - per_page: 1ページあたりの件数（デフォルト: 20、最大: 100）
 * - search: 検索キーワード（タイトル・内容・チケット番号）
 * - status: ステータスフィルタ（配列可）
 * - priority: 優先度フィルタ（配列可）
 * - category_id: カテゴリIDフィルタ（配列可）
 * - assigned_to: 担当者IDフィルタ（配列可）
 * - created_from: 作成日開始（ISO 8601）
 * - created_to: 作成日終了（ISO 8601）
 * - include_resolved: 解決済みを含める（デフォルト: false）
 * - sort_by: ソート項目（created_at, updated_at, priority, status, sla_due_at）
 * - sort_order: ソート順（asc, desc）
 */
router.get('/',
  rateLimitMiddleware.apiEndpoint,
  ticketsController.getTickets
);

/**
 * チケット作成
 * POST /api/tickets
 */
router.post('/',
  rateLimitMiddleware.ticketCreation, // レート制限: 1分間に3件まで
  ticketsController.createTicket
);

/**
 * チケット詳細取得
 * GET /api/tickets/:id
 */
router.get('/:id',
  rateLimitMiddleware.apiEndpoint,
  ticketsController.getTicketById
);

/**
 * チケット更新
 * PUT /api/tickets/:id
 */
router.put('/:id',
  rateLimitMiddleware.apiEndpoint,
  ticketsController.updateTicket
);

/**
 * チケット削除（ソフトデリート）
 * DELETE /api/tickets/:id
 */
router.delete('/:id',
  rateLimitMiddleware.apiEndpoint,
  ticketsController.deleteTicket
);

// -----------------------------------------
// チケット返信・コメント管理
// -----------------------------------------

/**
 * チケット返信追加
 * POST /api/tickets/:id/responses
 */
router.post('/:id/responses',
  rateLimitMiddleware.responseCreation, // レート制限: 1分間に5件まで
  ticketsController.addResponse
);

/**
 * チケット返信一覧取得
 * GET /api/tickets/:id/responses
 */
router.get('/:id/responses',
  rateLimitMiddleware.apiEndpoint,
  ticketsController.getResponses
);

/**
 * チケット返信更新
 * PUT /api/tickets/:id/responses/:responseId
 */
router.put('/:id/responses/:responseId',
  rateLimitMiddleware.apiEndpoint,
  ticketsController.updateResponse
);

/**
 * チケット返信削除
 * DELETE /api/tickets/:id/responses/:responseId
 */
router.delete('/:id/responses/:responseId',
  rateLimitMiddleware.apiEndpoint,
  ticketsController.deleteResponse
);

// -----------------------------------------
// 統計・ダッシュボード
// -----------------------------------------

/**
 * チケット統計情報取得
 * GET /api/tickets/stats
 * 
 * Query Parameters:
 * - from: 開始日（ISO 8601）
 * - to: 終了日（ISO 8601）
 * - granularity: 粒度（day, week, month）
 */
router.get('/stats',
  rateLimitMiddleware.apiEndpoint,
  ticketsController.getTicketStats
);

/**
 * SLA状況取得
 * GET /api/tickets/sla-status
 */
router.get('/sla-status',
  rateLimitMiddleware.apiEndpoint,
  ticketsController.getSLAStatus
);

export default router;