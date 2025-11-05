// ============================================
// MCP管理ルート定義
// ============================================

import { Router } from 'express';
import { MCPController } from '../controllers/mcp.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { rateLimitMiddleware } from '../middleware/rate-limit.middleware';

const router = Router();
const mcpController = new MCPController();

// -----------------------------------------
// 管理者専用エンドポイント
// -----------------------------------------
router.use(authMiddleware.requireAuth);
router.use(authMiddleware.requireRole(['admin', 'agent'])); // エージェント以上

// -----------------------------------------
// MCP接続管理
// -----------------------------------------

/**
 * MCP接続一覧取得
 * GET /api/mcp/connections
 */
router.get('/connections',
  authMiddleware.requirePermission('mcp:read'),
  mcpController.getConnections
);

/**
 * MCP接続詳細取得
 * GET /api/mcp/connections/:connectionId
 */
router.get('/connections/:connectionId',
  authMiddleware.requirePermission('mcp:read'),
  mcpController.getConnectionDetails
);

/**
 * MCP接続テスト
 * POST /api/mcp/connections/:connectionId/test
 */
router.post('/connections/:connectionId/test',
  authMiddleware.requirePermission('mcp:test'),
  rateLimitMiddleware.mcpTest, // レート制限: 1分間に5回まで
  mcpController.testConnection
);

/**
 * MCP接続統計情報
 * GET /api/mcp/connections/:connectionId/stats
 */
router.get('/connections/:connectionId/stats',
  authMiddleware.requirePermission('mcp:read'),
  mcpController.getConnectionStats
);

// -----------------------------------------
// CRM連携管理
// -----------------------------------------

/**
 * CRM顧客情報取得
 * GET /api/mcp/crm/customers/:email
 */
router.get('/crm/customers/:email',
  authMiddleware.requirePermission('crm:read'),
  mcpController.getCRMCustomer
);

/**
 * CRM顧客同期
 * POST /api/mcp/crm/sync/:email
 */
router.post('/crm/sync/:email',
  authMiddleware.requirePermission('crm:sync'),
  rateLimitMiddleware.crmSync,
  mcpController.syncCRMCustomer
);

/**
 * CRMインタラクション記録
 * POST /api/mcp/crm/interactions
 */
router.post('/crm/interactions',
  authMiddleware.requirePermission('crm:write'),
  mcpController.recordCRMInteraction
);

// -----------------------------------------
// 請求システム連携管理
// -----------------------------------------

/**
 * 請求情報取得
 * GET /api/mcp/billing/customers/:email
 */
router.get('/billing/customers/:email',
  authMiddleware.requirePermission('billing:read'),
  mcpController.getBillingCustomer
);

/**
 * サブスクリプション情報取得
 * GET /api/mcp/billing/subscriptions/:customerId
 */
router.get('/billing/subscriptions/:customerId',
  authMiddleware.requirePermission('billing:read'),
  mcpController.getSubscription
);

/**
 * 請求書一覧取得
 * GET /api/mcp/billing/invoices/:customerId
 */
router.get('/billing/invoices/:customerId',
  authMiddleware.requirePermission('billing:read'),
  mcpController.getInvoices
);

// -----------------------------------------
// ナレッジベース連携管理
// -----------------------------------------

/**
 * ナレッジベース記事検索
 * POST /api/mcp/knowledge/search
 */
router.post('/knowledge/search',
  authMiddleware.requirePermission('knowledge:read'),
  rateLimitMiddleware.knowledgeSearch,
  mcpController.searchKnowledge
);

/**
 * ナレッジベース記事取得
 * GET /api/mcp/knowledge/articles/:articleId
 */
router.get('/knowledge/articles/:articleId',
  authMiddleware.requirePermission('knowledge:read'),
  mcpController.getKnowledgeArticle
);

/**
 * ナレッジベース同期
 * POST /api/mcp/knowledge/sync
 */
router.post('/knowledge/sync',
  authMiddleware.requireRole('admin'),
  authMiddleware.requirePermission('knowledge:sync'),
  rateLimitMiddleware.knowledgeSync,
  mcpController.syncKnowledgeBase
);

/**
 * 人気記事取得
 * GET /api/mcp/knowledge/popular
 */
router.get('/knowledge/popular',
  authMiddleware.requirePermission('knowledge:read'),
  mcpController.getPopularArticles
);

// -----------------------------------------
// AI-MCP統合管理
// -----------------------------------------

/**
 * チケットコンテキスト強化
 * GET /api/mcp/ai/context/:ticketId
 */
router.get('/ai/context/:ticketId',
  authMiddleware.requirePermission('ai:read'),
  mcpController.getEnrichedContext
);

/**
 * MCP強化AI分析実行
 * POST /api/mcp/ai/analyze/:ticketId
 */
router.post('/ai/analyze/:ticketId',
  authMiddleware.requirePermission('ai:analyze'),
  rateLimitMiddleware.aiAnalysis,
  mcpController.performEnhancedAnalysis
);

/**
 * AI分析履歴取得
 * GET /api/mcp/ai/history/:ticketId
 */
router.get('/ai/history/:ticketId',
  authMiddleware.requirePermission('ai:read'),
  mcpController.getAnalysisHistory
);

// -----------------------------------------
// システム監視・統計
// -----------------------------------------

/**
 * MCP全体ヘルスチェック
 * GET /api/mcp/health
 */
router.get('/health',
  mcpController.healthCheck
);

/**
 * MCP使用量統計
 * GET /api/mcp/stats
 */
router.get('/stats',
  authMiddleware.requirePermission('system:read'),
  mcpController.getOverallStats
);

/**
 * MCP使用履歴
 * GET /api/mcp/usage-history
 */
router.get('/usage-history',
  authMiddleware.requirePermission('system:read'),
  mcpController.getUsageHistory
);

/**
 * MCP設定更新
 * PUT /api/mcp/config
 */
router.put('/config',
  authMiddleware.requireRole('admin'),
  authMiddleware.requirePermission('system:configure'),
  mcpController.updateMCPConfig
);

// -----------------------------------------
// 開発・デバッグ用（開発環境のみ）
// -----------------------------------------

if (process.env.NODE_ENV === 'development') {
  /**
   * MCP生データ取得（デバッグ用）
   * GET /api/mcp/debug/raw/:connectionId
   */
  router.get('/debug/raw/:connectionId',
    authMiddleware.requireRole('admin'),
    mcpController.getRawMCPData
  );

  /**
   * MCP接続リセット（デバッグ用）
   * POST /api/mcp/debug/reset/:connectionId
   */
  router.post('/debug/reset/:connectionId',
    authMiddleware.requireRole('admin'),
    mcpController.resetConnection
  );
}

export default router;