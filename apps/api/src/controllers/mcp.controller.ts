// ============================================
// MCPコントローラー - MCP機能管理API
// ============================================

import { Response } from 'express';
import { z } from 'zod';
import type { APIResponse } from '@customer-support/types';
import { MCPGatewayService } from '../services/mcp-gateway.service';
import { CRMIntegrationService } from '../services/crm-integration.service';
import { BillingIntegrationService } from '../services/billing-integration.service';
import { KnowledgeIntegrationService } from '../services/knowledge-integration.service';
import { MCPAIIntegrationService } from '../services/mcp-ai-integration.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { Logger } from '../utils/logger';

// バリデーションスキーマ
const knowledgeSearchSchema = z.object({
  query: z.string().min(2, 'Query must be at least 2 characters'),
  filters: z.object({
    categories: z.array(z.string()).optional(),
    tags: z.array(z.string()).optional(),
    content_type: z.array(z.string()).optional(),
    difficulty_level: z.array(z.string()).optional(),
    language: z.string().optional()
  }).optional(),
  limit: z.number().min(1).max(50).optional(),
  similarity_threshold: z.number().min(0).max(1).optional()
});

const recordInteractionSchema = z.object({
  customer_id: z.string(),
  type: z.enum(['ticket', 'call', 'email', 'meeting']),
  subject: z.string().min(1),
  summary: z.string().min(1),
  outcome: z.string(),
  agent_id: z.string(),
  metadata: z.record(z.any()).optional()
});

export class MCPController {
  private mcpGateway: MCPGatewayService;
  private crmService: CRMIntegrationService;
  private billingService: BillingIntegrationService;
  private knowledgeService: KnowledgeIntegrationService;
  private mcpAIService: MCPAIIntegrationService;
  private logger: Logger;

  constructor() {
    this.mcpGateway = new MCPGatewayService();
    this.crmService = new CRMIntegrationService();
    this.billingService = new BillingIntegrationService();
    this.knowledgeService = new KnowledgeIntegrationService();
    this.mcpAIService = new MCPAIIntegrationService();
    this.logger = new Logger('MCPController');
  }

  /**
   * MCP接続一覧取得
   * GET /api/mcp/connections
   */
  getConnections = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      this.logger.info('Getting MCP connections', { user_id: req.user?.sub });

      const stats = this.mcpGateway.getConnectionStats();
      const healthResults = await this.mcpGateway.healthCheck();

      const connections = Object.entries(stats).map(([id, stat]) => ({
        id,
        name: stat.name,
        endpoint: stat.endpoint,
        is_healthy: healthResults[id] || false,
        rate_limit: stat.rate_limit,
        current_usage: {
          requests_count: stat.current_requests,
          reset_time: stat.reset_time
        }
      }));

      const response: APIResponse = {
        success: true,
        data: { connections },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'GET_CONNECTIONS_FAILED');
    }
  };

  /**
   * MCP接続テスト
   * POST /api/mcp/connections/:connectionId/test
   */
  testConnection = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { connectionId } = req.params;

      this.logger.info('Testing MCP connection', { 
        connection_id: connectionId,
        user_id: req.user?.sub 
      });

      const testResult = await this.mcpGateway.executeRequest(connectionId, {
        method: 'GET',
        resource: '/health',
        timeout: 10000
      });

      const response: APIResponse = {
        success: true,
        data: {
          connection_id: connectionId,
          is_healthy: testResult.success,
          response_time_ms: testResult.metadata.response_time_ms,
          error: testResult.error || null,
          test_timestamp: testResult.metadata.timestamp
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'CONNECTION_TEST_FAILED');
    }
  };

  /**
   * CRM顧客情報取得
   * GET /api/mcp/crm/customers/:email
   */
  getCRMCustomer = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { email } = req.params;

      this.logger.info('Getting CRM customer', { 
        email,
        user_id: req.user?.sub 
      });

      const customer = await this.crmService.getCustomerByEmail(email);

      if (!customer) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'CUSTOMER_NOT_FOUND',
            message: 'Customer not found in CRM'
          }
        });
      }

      const response: APIResponse = {
        success: true,
        data: customer,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'GET_CRM_CUSTOMER_FAILED');
    }
  };

  /**
   * CRM顧客同期
   * POST /api/mcp/crm/sync/:email
   */
  syncCRMCustomer = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { email } = req.params;

      this.logger.info('Syncing CRM customer', { 
        email,
        user_id: req.user?.sub 
      });

      const syncedUser = await this.crmService.syncCustomerData(email);

      if (!syncedUser) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'SYNC_FAILED',
            message: 'Failed to sync customer data'
          }
        });
      }

      const response: APIResponse = {
        success: true,
        data: {
          user: syncedUser,
          sync_timestamp: new Date().toISOString()
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'SYNC_CRM_CUSTOMER_FAILED');
    }
  };

  /**
   * CRMインタラクション記録
   * POST /api/mcp/crm/interactions
   */
  recordCRMInteraction = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const validatedData = recordInteractionSchema.parse(req.body);

      this.logger.info('Recording CRM interaction', { 
        customer_id: validatedData.customer_id,
        type: validatedData.type,
        user_id: req.user?.sub 
      });

      const success = await this.crmService.recordInteraction(
        validatedData.customer_id,
        {
          type: validatedData.type,
          subject: validatedData.subject,
          summary: validatedData.summary,
          outcome: validatedData.outcome,
          agent_id: validatedData.agent_id,
          metadata: validatedData.metadata || {}
        }
      );

      const response: APIResponse = {
        success: true,
        data: {
          recorded: success,
          timestamp: new Date().toISOString()
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'RECORD_INTERACTION_FAILED');
    }
  };

  /**
   * 請求情報取得
   * GET /api/mcp/billing/customers/:email
   */
  getBillingCustomer = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { email } = req.params;

      this.logger.info('Getting billing customer', { 
        email,
        user_id: req.user?.sub 
      });

      const customer = await this.billingService.getBillingCustomer(email);

      if (!customer) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'BILLING_CUSTOMER_NOT_FOUND',
            message: 'Customer not found in billing system'
          }
        });
      }

      const response: APIResponse = {
        success: true,
        data: customer,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'GET_BILLING_CUSTOMER_FAILED');
    }
  };

  /**
   * ナレッジベース記事検索
   * POST /api/mcp/knowledge/search
   */
  searchKnowledge = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const validatedData = knowledgeSearchSchema.parse(req.body);

      this.logger.info('Searching knowledge base', { 
        query: validatedData.query,
        user_id: req.user?.sub 
      });

      const searchResult = await this.knowledgeService.searchKnowledgeArticles({
        query: validatedData.query,
        filters: validatedData.filters,
        limit: validatedData.limit || 10,
        similarity_threshold: validatedData.similarity_threshold || 0.7
      });

      const response: APIResponse = {
        success: true,
        data: searchResult,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'KNOWLEDGE_SEARCH_FAILED');
    }
  };

  /**
   * ナレッジベース同期
   * POST /api/mcp/knowledge/sync
   */
  syncKnowledgeBase = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { force } = req.body;

      this.logger.info('Starting knowledge base sync', { 
        force,
        user_id: req.user?.sub 
      });

      const lastSyncTime = force ? undefined : await this.getLastKnowledgeSync();
      const syncedCount = await this.knowledgeService.syncWithLocalKnowledgeBase(lastSyncTime);

      const response: APIResponse = {
        success: true,
        data: {
          synced_articles_count: syncedCount,
          sync_timestamp: new Date().toISOString(),
          forced_sync: !!force
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'KNOWLEDGE_SYNC_FAILED');
    }
  };

  /**
   * チケットコンテキスト強化
   * GET /api/mcp/ai/context/:ticketId
   */
  getEnrichedContext = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const ticketId = parseInt(req.params.ticketId);

      if (isNaN(ticketId)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_TICKET_ID',
            message: 'Invalid ticket ID'
          }
        });
      }

      this.logger.info('Getting enriched context', { 
        ticket_id: ticketId,
        user_id: req.user?.sub 
      });

      const enrichedContext = await this.mcpAIService.enrichTicketContext(ticketId);

      const response: APIResponse = {
        success: true,
        data: enrichedContext,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'GET_ENRICHED_CONTEXT_FAILED');
    }
  };

  /**
   * MCP強化AI分析実行
   * POST /api/mcp/ai/analyze/:ticketId
   */
  performEnhancedAnalysis = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const ticketId = parseInt(req.params.ticketId);

      if (isNaN(ticketId)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_TICKET_ID',
            message: 'Invalid ticket ID'
          }
        });
      }

      this.logger.info('Performing MCP-enhanced analysis', { 
        ticket_id: ticketId,
        user_id: req.user?.sub 
      });

      // 基本分析は仮の値として提供（実際には既存のAI分析結果を使用）
      const basicAnalysis = {
        classification: { category: 'technical', confidence: 0.8, reasoning: 'Technical keywords detected' },
        sentiment: { overall_score: 0.2, overall_label: 'negative', confidence: 0.7 },
        urgency: { score: 0.6, level: 'medium' }
      };

      const enhancedAnalysis = await this.mcpAIService.performEnhancedAnalysis(ticketId, basicAnalysis);

      const response: APIResponse = {
        success: true,
        data: enhancedAnalysis,
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'ENHANCED_ANALYSIS_FAILED');
    }
  };

  /**
   * MCP全体ヘルスチェック
   * GET /api/mcp/health
   */
  healthCheck = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      this.logger.info('Performing MCP health check');

      const [gatewayHealth, crmHealth, billingHealth, knowledgeHealth] = await Promise.all([
        this.mcpGateway.healthCheck(),
        this.crmService.healthCheck(),
        this.billingService.healthCheck(),
        this.knowledgeService.healthCheck()
      ]);

      const overallHealth = Object.values(gatewayHealth).every(Boolean) &&
                           crmHealth && billingHealth && knowledgeHealth;

      const response: APIResponse = {
        success: true,
        data: {
          overall_healthy: overallHealth,
          services: {
            gateway: gatewayHealth,
            crm: crmHealth,
            billing: billingHealth,
            knowledge_base: knowledgeHealth
          },
          timestamp: new Date().toISOString()
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: '1.0'
        }
      };

      res.status(200).json(response);

    } catch (error) {
      this.handleError(error, res, 'HEALTH_CHECK_FAILED');
    }
  };

  /**
   * MCP使用量統計
   * GET /api/mcp/stats
   */
  getOverallStats = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      this.logger.info('Getting MCP overall stats', { user_id: req.user?.sub });

      const [connectionStats, knowledgeStats] = await Promise.all([
        this.mcpGateway.getConnectionStats(),
        this.knowledgeService.getKnowledgeBaseStats()
      ]);

      const response: APIResponse = {
        success: true,
        data: {
          connections: connectionStats,
          knowledge_base: knowledgeStats,
          generated_at: new Date().toISOString()
        },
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
   * プライベートヘルパーメソッド
   */

  private async getLastKnowledgeSync(): Promise<string | undefined> {
    // 最後のナレッジベース同期時刻を取得
    // 実装は簡略化
    return undefined;
  }

  /**
   * エラーハンドリング
   */
  private handleError(error: any, res: Response, defaultCode: string): void {
    this.logger.error(`MCP error: ${defaultCode}`, { 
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

    const statusCode = error.message.includes('not found') ? 404 :
                      error.message.includes('forbidden') ? 403 :
                      error.message.includes('timeout') ? 408 : 500;

    res.status(statusCode).json({
      success: false,
      error: {
        code: defaultCode,
        message: error.message || 'An error occurred'
      }
    });
  }
}