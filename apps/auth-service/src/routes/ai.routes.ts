// ============================================
// AI処理ルート定義
// ============================================

import { Router } from 'express';
import { Request, Response, NextFunction } from 'express';
import { AIService } from '../services/ai.service';
import { authMiddleware } from '../middleware/auth.middleware';
import { ValidationMiddleware } from '../middleware/validation.middleware';
import { asyncHandler } from '../middleware/error.middleware';

const router = Router();
const aiService = new AIService();

// すべてのルートで認証を要求
router.use(authMiddleware.requireAuth);

// -----------------------------------------
// チケット分析エンドポイント
// -----------------------------------------

/**
 * チケットAI分析実行
 * POST /api/ai/analyze-ticket
 */
router.post(
  '/analyze-ticket',
  ValidationMiddleware.validate([
    {
      field: 'ticket_id',
      location: 'body',
      required: true,
      type: 'number',
      min: 1
    }
  ]),
  asyncHandler(async (req: Request, res: Response) => {
    const { ticket_id } = req.body;
    const userId = (req as any).user?.id;

    // AI分析を実行
    const result = await aiService.analyzeTicket(ticket_id, userId);

    res.json({
      success: true,
      data: result,
      metadata: {
        timestamp: new Date().toISOString(),
        ticket_id
      }
    });
  })
);

/**
 * バッチチケット分析
 * POST /api/ai/analyze-tickets-batch
 */
router.post(
  '/analyze-tickets-batch',
  authMiddleware.requireRole(['admin', 'agent']),
  ValidationMiddleware.validate([
    {
      field: 'ticket_ids',
      location: 'body',
      required: true,
      type: 'array'
    }
  ]),
  asyncHandler(async (req: Request, res: Response) => {
    const { ticket_ids } = req.body;
    const userId = (req as any).user?.id;

    // バッチ分析を実行
    const results = await Promise.all(
      ticket_ids.map((ticketId: number) => 
        aiService.analyzeTicket(ticketId, userId)
      )
    );

    res.json({
      success: true,
      data: {
        total: results.length,
        successful: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        results
      }
    });
  })
);

// -----------------------------------------
// AI回答生成エンドポイント
// -----------------------------------------

/**
 * AI回答生成
 * POST /api/ai/generate-response
 */
router.post(
  '/generate-response',
  authMiddleware.requireRole(['admin', 'agent']),
  ValidationMiddleware.validate([
    {
      field: 'ticket_id',
      location: 'body',
      required: true,
      type: 'number',
      min: 1
    },
    {
      field: 'context',
      location: 'body',
      type: 'object'
    }
  ]),
  asyncHandler(async (req: Request, res: Response) => {
    const { ticket_id, context } = req.body;

    // AI回答生成
    const response = await aiService.generateResponse(ticket_id, context);

    res.json({
      success: true,
      data: response,
      metadata: {
        timestamp: new Date().toISOString(),
        ticket_id
      }
    });
  })
);

// -----------------------------------------
// AI分析結果取得エンドポイント
// -----------------------------------------

/**
 * AI分析結果取得
 * GET /api/ai/analysis-result/:ticketId
 */
router.get(
  '/analysis-result/:ticketId',
  ValidationMiddleware.validateIdParam(),
  asyncHandler(async (req: Request, res: Response) => {
    const ticketId = parseInt(req.params.ticketId, 10);

    // 分析結果を取得
    const result = await aiService.getAnalysisResult(ticketId);

    if (!result) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Analysis result not found'
        }
      });
    }

    res.json({
      success: true,
      data: result
    });
  })
);

// -----------------------------------------
// AI統計・メトリクスエンドポイント
// -----------------------------------------

/**
 * AI処理統計取得
 * GET /api/ai/statistics
 */
router.get(
  '/statistics',
  authMiddleware.requireRole(['admin', 'agent']),
  ValidationMiddleware.validatePagination(),
  asyncHandler(async (req: Request, res: Response) => {
    const { startDate, endDate } = req.query;

    // 統計データを取得
    const statistics = await aiService.getStatistics(
      startDate as string,
      endDate as string
    );

    res.json({
      success: true,
      data: statistics,
      metadata: {
        timestamp: new Date().toISOString(),
        period: { startDate, endDate }
      }
    });
  })
);

/**
 * AI精度レポート取得
 * GET /api/ai/accuracy-report
 */
router.get(
  '/accuracy-report',
  authMiddleware.requireRole(['admin']),
  asyncHandler(async (req: Request, res: Response) => {
    const { period = '30d' } = req.query;

    // 精度レポートを取得
    const report = await aiService.getAccuracyReport(period as string);

    res.json({
      success: true,
      data: report,
      metadata: {
        timestamp: new Date().toISOString(),
        period
      }
    });
  })
);

// -----------------------------------------
// AI設定エンドポイント
// -----------------------------------------

/**
 * AI設定取得
 * GET /api/ai/config
 */
router.get(
  '/config',
  authMiddleware.requireRole(['admin']),
  asyncHandler(async (req: Request, res: Response) => {
    const config = await aiService.getConfig();

    res.json({
      success: true,
      data: config
    });
  })
);

/**
 * AI設定更新
 * PUT /api/ai/config
 */
router.put(
  '/config',
  authMiddleware.requireRole(['admin']),
  ValidationMiddleware.validate([
    {
      field: 'autoResponseThreshold',
      location: 'body',
      type: 'number',
      min: 0,
      max: 1
    },
    {
      field: 'confidenceThreshold',
      location: 'body',
      type: 'number',
      min: 0,
      max: 1
    }
  ]),
  asyncHandler(async (req: Request, res: Response) => {
    const config = req.body;

    // 設定を更新
    const updatedConfig = await aiService.updateConfig(config);

    res.json({
      success: true,
      data: updatedConfig,
      message: 'AI configuration updated successfully'
    });
  })
);

// -----------------------------------------
// AIモデル管理エンドポイント
// -----------------------------------------

/**
 * AIモデル情報取得
 * GET /api/ai/models
 */
router.get(
  '/models',
  authMiddleware.requireRole(['admin']),
  asyncHandler(async (req: Request, res: Response) => {
    const models = await aiService.getModels();

    res.json({
      success: true,
      data: models
    });
  })
);

/**
 * AIモデル切り替え
 * POST /api/ai/models/switch
 */
router.post(
  '/models/switch',
  authMiddleware.requireRole(['admin']),
  ValidationMiddleware.validate([
    {
      field: 'model',
      location: 'body',
      required: true,
      type: 'string'
    }
  ]),
  asyncHandler(async (req: Request, res: Response) => {
    const { model } = req.body;

    // モデルを切り替え
    await aiService.switchModel(model);

    res.json({
      success: true,
      message: `Successfully switched to model: ${model}`
    });
  })
);

// -----------------------------------------
// AI学習・最適化エンドポイント
// -----------------------------------------

/**
 * AI学習データ追加
 * POST /api/ai/training-data
 */
router.post(
  '/training-data',
  authMiddleware.requireRole(['admin', 'agent']),
  ValidationMiddleware.validate([
    {
      field: 'ticket_id',
      location: 'body',
      required: true,
      type: 'number'
    },
    {
      field: 'correct_category',
      location: 'body',
      type: 'string'
    },
    {
      field: 'feedback',
      location: 'body',
      type: 'string'
    }
  ]),
  asyncHandler(async (req: Request, res: Response) => {
    const trainingData = req.body;

    await aiService.addTrainingData(trainingData);

    res.json({
      success: true,
      message: 'Training data added successfully'
    });
  })
);

export default router;
