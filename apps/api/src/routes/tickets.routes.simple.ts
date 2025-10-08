// ============================================
// チケット管理ルート定義（簡素版）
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
// チケット基本CRUD（簡素版）
// -----------------------------------------

/**
 * チケット一覧取得
 * GET /api/tickets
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
  rateLimitMiddleware.ticketCreation,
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
 * チケット削除
 * DELETE /api/tickets/:id
 */
router.delete('/:id',
  rateLimitMiddleware.apiEndpoint,
  ticketsController.deleteTicket
);

export default router;

