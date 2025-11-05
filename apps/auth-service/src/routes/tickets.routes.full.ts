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
  authMiddleware.requireOwnership('id', 'ticket'),
  ticketsController.getTicketById
);

/**
 * チケット更新
 * PUT /api/tickets/:id
 */
router.put('/:id',
  authMiddleware.requireOwnership('id', 'ticket'),
  authMiddleware.requirePermission('ticket:update'),
  ticketsController.updateTicket
);

/**
 * チケット削除（ソフトデリート）
 * DELETE /api/tickets/:id
 */
router.delete('/:id',
  authMiddleware.requireOwnership('id', 'ticket'),
  authMiddleware.requirePermission('ticket:delete'),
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
  authMiddleware.requireOwnership('id', 'ticket'),
  ticketsController.getResponses
);

/**
 * チケット返信更新
 * PUT /api/tickets/:id/responses/:responseId
 */
router.put('/:id/responses/:responseId',
  authMiddleware.requireOwnership('id', 'ticket'),
  authMiddleware.requirePermission('ticket:respond'),
  ticketsController.updateResponse
);

/**
 * チケット返信削除
 * DELETE /api/tickets/:id/responses/:responseId
 */
router.delete('/:id/responses/:responseId',
  authMiddleware.requireOwnership('id', 'ticket'),
  authMiddleware.requirePermission('ticket:respond'),
  ticketsController.deleteResponse
);

// -----------------------------------------
// チケット添付ファイル管理
// -----------------------------------------

/**
 * ファイルアップロード
 * POST /api/tickets/:id/attachments
 */
router.post('/:id/attachments',
  authMiddleware.requireOwnership('id', 'ticket'),
  authMiddleware.requirePermission('attachment:upload'),
  rateLimitMiddleware.fileUpload, // レート制限: 1分間に10ファイルまで
  ticketsController.uploadAttachment
);

/**
 * 添付ファイル一覧取得
 * GET /api/tickets/:id/attachments
 */
router.get('/:id/attachments',
  authMiddleware.requireOwnership('id', 'ticket'),
  ticketsController.getAttachments
);

/**
 * 添付ファイルダウンロード
 * GET /api/tickets/:id/attachments/:attachmentId
 */
router.get('/:id/attachments/:attachmentId',
  authMiddleware.requireOwnership('id', 'ticket'),
  ticketsController.downloadAttachment
);

/**
 * 添付ファイル削除
 * DELETE /api/tickets/:id/attachments/:attachmentId
 */
router.delete('/:id/attachments/:attachmentId',
  authMiddleware.requireOwnership('id', 'ticket'),
  authMiddleware.requirePermission('attachment:delete'),
  ticketsController.deleteAttachment
);

// -----------------------------------------
// 検索・フィルタリング
// -----------------------------------------

/**
 * チケット高度検索
 * GET /api/tickets/search
 * 
 * Query Parameters:
 * - q: 検索クエリ（必須、最小2文字）
 * - categories: カテゴリフィルタ
 * - date_range: 日付範囲
 * - facets: ファセット情報を含めるか
 */
router.get('/search',
  rateLimitMiddleware.searchEndpoint,
  ticketsController.searchTickets
);

/**
 * チケットオートコンプリート
 * GET /api/tickets/autocomplete
 */
router.get('/autocomplete',
  rateLimitMiddleware.autocompleteEndpoint,
  ticketsController.autocompleteTickets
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
  authMiddleware.requirePermission('analytics:read'),
  ticketsController.getTicketStats
);

/**
 * SLA状況取得
 * GET /api/tickets/sla-status
 */
router.get('/sla-status',
  authMiddleware.requireRole(['agent', 'admin']),
  ticketsController.getSLAStatus
);

// -----------------------------------------
// エクスポート・バッチ操作
// -----------------------------------------

/**
 * チケット一括更新
 * PATCH /api/tickets/bulk
 */
router.patch('/bulk',
  authMiddleware.requireRole(['agent', 'admin']),
  authMiddleware.requirePermission('ticket:bulk_update'),
  rateLimitMiddleware.bulkOperation,
  ticketsController.bulkUpdateTickets
);

/**
 * チケットエクスポート
 * GET /api/tickets/export
 * 
 * Query Parameters:
 * - format: エクスポート形式（csv, xlsx, json）
 * - filters: フィルタ条件（JSON）
 */
router.get('/export',
  authMiddleware.requirePermission('ticket:export'),
  rateLimitMiddleware.exportEndpoint,
  ticketsController.exportTickets
);

// -----------------------------------------
// 管理者専用機能
// -----------------------------------------

/**
 * チケット強制削除（物理削除）
 * DELETE /api/tickets/:id/force
 */
router.delete('/:id/force',
  authMiddleware.requireRole('admin'),
  authMiddleware.requirePermission('ticket:force_delete'),
  ticketsController.forceDeleteTicket
);

/**
 * チケット復元（ソフトデリートから復旧）
 * POST /api/tickets/:id/restore
 */
router.post('/:id/restore',
  authMiddleware.requireRole('admin'),
  authMiddleware.requirePermission('ticket:restore'),
  ticketsController.restoreTicket
);

/**
 * チケット担当者強制変更
 * POST /api/tickets/:id/force-assign
 */
router.post('/:id/force-assign',
  authMiddleware.requireRole(['admin']),
  authMiddleware.requirePermission('ticket:force_assign'),
  ticketsController.forceAssignTicket
);

/**
 * チケット監査ログ取得
 * GET /api/tickets/:id/audit-logs
 */
router.get('/:id/audit-logs',
  authMiddleware.requireRole('admin'),
  authMiddleware.requirePermission('audit:read'),
  ticketsController.getAuditLogs
);

// -----------------------------------------
// 顧客満足度・フィードバック
// -----------------------------------------

/**
 * 満足度評価提出
 * POST /api/tickets/:id/satisfaction
 */
router.post('/:id/satisfaction',
  authMiddleware.requireOwnership('id', 'ticket'),
  rateLimitMiddleware.satisfactionSubmission,
  ticketsController.submitSatisfaction
);

/**
 * 満足度評価取得
 * GET /api/tickets/:id/satisfaction
 */
router.get('/:id/satisfaction',
  authMiddleware.requireOwnership('id', 'ticket'),
  ticketsController.getSatisfaction
);

// -----------------------------------------
// 関連チケット・推奨
// -----------------------------------------

/**
 * 関連チケット取得
 * GET /api/tickets/:id/related
 */
router.get('/:id/related',
  authMiddleware.requireOwnership('id', 'ticket'),
  ticketsController.getRelatedTickets
);

/**
 * 類似チケット取得
 * GET /api/tickets/:id/similar
 */
router.get('/:id/similar',
  authMiddleware.requireOwnership('id', 'ticket'),
  ticketsController.getSimilarTickets
);

// -----------------------------------------
// テンプレート・よくある質問
// -----------------------------------------

/**
 * チケットテンプレート一覧
 * GET /api/tickets/templates
 */
router.get('/templates',
  authMiddleware.requirePermission('template:read'),
  ticketsController.getTicketTemplates
);

/**
 * よくある質問検索
 * GET /api/tickets/faq
 */
router.get('/faq',
  ticketsController.searchFAQ
);

export default router;