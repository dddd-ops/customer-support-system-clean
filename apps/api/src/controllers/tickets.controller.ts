// ============================================
// チケットコントローラー - CRUD API
// ============================================

import { Response } from 'express';
import { z } from 'zod';
import type { 
  APIResponse, 
  CreateTicketRequest, 
  UpdateTicketRequest,
  TicketListQuery,
  CreateResponseRequest
} from '@customer-support/types';
import { TicketsService } from '../services/tickets.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { Logger } from '../utils/logger';

// バリデーションスキーマ
const ticketListQuerySchema = z.object({
  page: z.coerce.number().min(1).optional(),
  per_page: z.coerce.number().min(1).max(100).optional(),
  search: z.string().optional(),
  status: z.array(z.enum(['open', 'in_progress', 'pending_customer', 'resolved', 'closed'])).optional(),
  priority: z.array(z.enum(['low', 'medium', 'high', 'urgent'])).optional(),
  category_id: z.array(z.coerce.number()).optional(),
  assigned_to: z.array(z.coerce.number()).optional(),
  created_from: z.string().datetime().optional(),
  created_to: z.string().datetime().optional(),
  include_resolved: z.coerce.boolean().optional(),
  sort_by: z.enum(['created_at', 'updated_at', 'priority', 'status', 'sla_due_at']).optional(),
  sort_order: z.enum(['asc', 'desc']).optional()
});

const createTicketSchema = z.object({
  title: z.string()
    .min(5, 'Title must be at least 5 characters')
    .max(500, 'Title must be less than 500 characters'),
  content: z.string()
    .min(10, 'Content must be at least 10 characters')
    .max(10000, 'Content must be less than 10,000 characters'),
  category_id: z.number().int().positive().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
  attachments: z.array(z.object({
    filename: z.string().max(255),
    content_type: z.string(),
    size: z.number().max(10 * 1024 * 1024), // 10MB
    data: z.string() // Base64
  })).max(5).optional(),
  metadata: z.record(z.any()).optional()
});

const updateTicketSchema = z.object({
  title: z.string().min(5).max(500).optional(),
  content: z.string().min(10).max(10000).optional(),
  status: z.enum(['open', 'in_progress', 'pending_customer', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  assigned_to: z.number().int().positive().nullable().optional(),
  category_id: z.number().int().positive().optional(),
  tags: z.array(z.string().max(50)).max(10).optional()
});

const createResponseSchema = z.object({
  content: z.string()
    .min(1, 'Content is required')
    .max(10000, 'Content must be less than 10,000 characters'),
  content_type: z.enum(['text', 'html', 'markdown']).optional(),
  is_internal: z.boolean().optional(),
  is_solution: z.boolean().optional(),
  parent_id: z.number().int().positive().optional(),
  attachments: z.array(z.object({
    filename: z.string().max(255),
    content_type: z.string(),
    size: z.number().max(10 * 1024 * 1024),
    data: z.string()
  })).max(5).optional()
});

export class TicketsController {
  private ticketsService: TicketsService;
  private logger: Logger;

  constructor() {
    this.ticketsService = new TicketsService();
    this.logger = new Logger('TicketsController');
  }

  /**
   * チケット一覧取得
   * GET /api/tickets
   */
  getTickets = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      // クエリパラメータのバリデーション
      const validatedQuery = ticketListQuerySchema.parse(req.query);

      this.logger.info('Getting tickets list', { 
        user_id: req.user.sub,
        query: validatedQuery
      });

      // チケット一覧取得
      const result = await this.ticketsService.getTickets(validatedQuery, {
        id: parseInt(req.user.sub),
        role: req.user.role,
        company_id: req.user.company_id
      } as any);

      const response: APIResponse = {
        success: true,
        data: result.tickets,
        metadata: {
          pagination: result.pagination,
          aggregations: result.aggregations,
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'GET_TICKETS_FAILED');
    }
  };

  /**
   * チケット詳細取得
   * GET /api/tickets/:id
   */
  getTicketById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_TICKET_ID', message: 'Invalid ticket ID' }
        });
      }

      this.logger.info('Getting ticket details', { 
        ticket_id: ticketId,
        user_id: req.user.sub
      });

      // チケット詳細取得
      const ticket = await this.ticketsService.getTicketById(ticketId, {
        id: parseInt(req.user.sub),
        role: req.user.role,
        company_id: req.user.company_id
      } as any);

      if (!ticket) {
        return res.status(404).json({
          success: false,
          error: { code: 'TICKET_NOT_FOUND', message: 'Ticket not found' }
        });
      }

      const response: APIResponse = {
        success: true,
        data: ticket,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'GET_TICKET_FAILED');
    }
  };

  /**
   * チケット作成
   * POST /api/tickets
   */
  createTicket = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      // リクエストバリデーション
      const validatedData = createTicketSchema.parse(req.body);

      this.logger.info('Creating ticket', { 
        user_id: req.user.sub,
        title: validatedData.title.substring(0, 50),
        priority: validatedData.priority
      });

      // チケット作成
      const ticket = await this.ticketsService.createTicket(validatedData, {
        id: parseInt(req.user.sub),
        role: req.user.role,
        company_id: req.user.company_id,
        subscription_plan: 'basic' // 実際にはユーザー情報から取得
      } as any);

      const response: APIResponse = {
        success: true,
        data: ticket,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(201).json(response);

    } catch (error) {
      this.handleError(error, res, 'CREATE_TICKET_FAILED');
    }
  };

  /**
   * チケット更新
   * PUT /api/tickets/:id
   */
  updateTicket = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_TICKET_ID', message: 'Invalid ticket ID' }
        });
      }

      // リクエストバリデーション
      const validatedData = updateTicketSchema.parse(req.body);

      this.logger.info('Updating ticket', { 
        ticket_id: ticketId,
        user_id: req.user.sub,
        fields: Object.keys(validatedData)
      });

      // チケット更新
      const ticket = await this.ticketsService.updateTicket(ticketId, validatedData, {
        id: parseInt(req.user.sub),
        role: req.user.role,
        company_id: req.user.company_id
      } as any);

      const response: APIResponse = {
        success: true,
        data: ticket,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'UPDATE_TICKET_FAILED');
    }
  };

  /**
   * チケット削除（ソフトデリート）
   * DELETE /api/tickets/:id
   */
  deleteTicket = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_TICKET_ID', message: 'Invalid ticket ID' }
        });
      }

      this.logger.info('Deleting ticket', { 
        ticket_id: ticketId,
        user_id: req.user.sub
      });

      await this.ticketsService.deleteTicket(ticketId, {
        id: parseInt(req.user.sub),
        role: req.user.role,
        company_id: req.user.company_id
      } as any);

      const response: APIResponse = {
        success: true,
        data: { message: 'Ticket deleted successfully' },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'DELETE_TICKET_FAILED');
    }
  };

  /**
   * チケット返信追加
   * POST /api/tickets/:id/responses
   */
  addResponse = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      const ticketId = parseInt(req.params.id);
      if (isNaN(ticketId)) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_TICKET_ID', message: 'Invalid ticket ID' }
        });
      }

      // リクエストバリデーション
      const validatedData = createResponseSchema.parse(req.body);

      this.logger.info('Adding ticket response', { 
        ticket_id: ticketId,
        user_id: req.user.sub,
        content_length: validatedData.content.length
      });

      // 返信追加
      const response = await this.ticketsService.addResponse(ticketId, validatedData, {
        id: parseInt(req.user.sub),
        role: req.user.role,
        company_id: req.user.company_id
      } as any);

      const apiResponse: APIResponse = {
        success: true,
        data: response,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(201).json(apiResponse);

    } catch (error) {
      this.handleError(error, res, 'ADD_RESPONSE_FAILED');
    }
  };

  /**
   * チケット検索
   * GET /api/tickets/search
   */
  searchTickets = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      const searchQuery = req.query.q as string;
      if (!searchQuery || searchQuery.length < 2) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_SEARCH_QUERY', message: 'Search query must be at least 2 characters' }
        });
      }

      this.logger.info('Searching tickets', { 
        user_id: req.user.sub,
        query: searchQuery
      });

      // 検索実行
      const results = await this.ticketsService.searchTickets(searchQuery, {
        id: parseInt(req.user.sub),
        role: req.user.role,
        company_id: req.user.company_id
      } as any);

      const response: APIResponse = {
        success: true,
        data: results,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'SEARCH_TICKETS_FAILED');
    }
  };

  /**
   * チケット統計情報取得
   * GET /api/tickets/stats
   */
  getTicketStats = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      const dateRange = {
        from: req.query.from as string,
        to: req.query.to as string
      };

      this.logger.info('Getting ticket statistics', { 
        user_id: req.user.sub,
        date_range: dateRange
      });

      // 統計情報取得
      const stats = await this.ticketsService.getTicketStats(dateRange, {
        id: parseInt(req.user.sub),
        role: req.user.role,
        company_id: req.user.company_id
      } as any);

      const response: APIResponse = {
        success: true,
        data: stats,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'GET_STATS_FAILED');
    }
  };

  /**
   * エラーハンドリング
   */
  private handleError(error: any, res: Response, defaultCode: string): void {
    this.logger.error(`Tickets error: ${defaultCode}`, { 
      error: error.message,
      stack: error.stack
    });

    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: error.errors.reduce((acc, err) => {
            acc[err.path.join('.')] = err.message;
            return acc;
          }, {} as Record<string, string>)
        }
      });
    }

    const statusCode = error.message.includes('Access denied') ? 403 :
                      error.message.includes('not found') ? 404 :
                      error.message.includes('already exists') ? 409 : 500;

    res.status(statusCode).json({
      success: false,
      error: {
        code: defaultCode,
        message: error.message || 'An error occurred'
      }
    });
  }

  /**
   * チケット返信一覧取得
   * GET /api/tickets/:id/responses
   */
  getResponses = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const ticketId = parseInt(id);

      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      // TODO: 実際のレスポンス取得実装
      const responses = [
        {
          id: 1,
          ticket_id: ticketId,
          content: 'Sample response',
          created_at: new Date().toISOString(),
          created_by: req.user.sub
        }
      ];

      res.status(200).json({
        success: true,
        data: responses
      });

    } catch (error) {
      this.logger.error('Get responses error', error);
      res.status(500).json({
        success: false,
        error: { code: 'GET_RESPONSES_FAILED', message: 'Failed to get responses' }
      });
    }
  };

  /**
   * チケット返信更新
   * PUT /api/tickets/:id/responses/:responseId
   */
  updateResponse = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { id, responseId } = req.params;

      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      // TODO: 実際のレスポンス更新実装
      res.status(200).json({
        success: true,
        data: { message: 'Response updated successfully' }
      });

    } catch (error) {
      this.logger.error('Update response error', error);
      res.status(500).json({
        success: false,
        error: { code: 'UPDATE_RESPONSE_FAILED', message: 'Failed to update response' }
      });
    }
  };

  /**
   * チケット返信削除
   * DELETE /api/tickets/:id/responses/:responseId
   */
  deleteResponse = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { id, responseId } = req.params;

      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      // TODO: 実際のレスポンス削除実装
      res.status(200).json({
        success: true,
        data: { message: 'Response deleted successfully' }
      });

    } catch (error) {
      this.logger.error('Delete response error', error);
      res.status(500).json({
        success: false,
        error: { code: 'DELETE_RESPONSE_FAILED', message: 'Failed to delete response' }
      });
    }
  };

  /**
   * チケット統計情報取得
   * GET /api/tickets/stats
   */
  getTicketStats = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      // TODO: 実際の統計取得実装
      const stats = {
        total_tickets: 0,
        open_tickets: 0,
        closed_tickets: 0,
        avg_response_time: 0,
        satisfaction_score: 0
      };

      res.status(200).json({
        success: true,
        data: stats
      });

    } catch (error) {
      this.logger.error('Get ticket stats error', error);
      res.status(500).json({
        success: false,
        error: { code: 'GET_STATS_FAILED', message: 'Failed to get ticket stats' }
      });
    }
  };

  /**
   * SLA状況取得
   * GET /api/tickets/sla-status
   */
  getSLAStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'AUTH_REQUIRED', message: 'Authentication required' }
        });
      }

      // TODO: 実際のSLA状況取得実装
      const slaStatus = {
        on_time: 0,
        overdue: 0,
        near_deadline: 0,
        avg_sla_compliance: 0
      };

      res.status(200).json({
        success: true,
        data: slaStatus
      });

    } catch (error) {
      this.logger.error('Get SLA status error', error);
      res.status(500).json({
        success: false,
        error: { code: 'GET_SLA_STATUS_FAILED', message: 'Failed to get SLA status' }
      });
    }
  };
}