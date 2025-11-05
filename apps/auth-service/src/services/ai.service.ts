// ============================================
// AI分析サービス - OpenAI統合・自律判断フロー
// ============================================

import OpenAI from 'openai';
import type { 
  AIAnalysisRequest,
  AIAnalysisResult,
  ClassificationResult,
  SentimentAnalysis,
  UrgencyAssessment,
  SimilarTicket,
  AIProcessingJob,
  Ticket
} from '@customer-support/types';
import { DatabaseService } from '../database/connection';
import { RedisService } from '../services/redis.service';
import { Logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export interface AIAnalysisOptions {
  analysis_types: Array<'classification' | 'sentiment' | 'urgency' | 'similar_tickets'>;
  priority?: 'high' | 'normal';
  force_reanalysis?: boolean;
  ai_model?: string;
}

export class AIService {
  private openai: OpenAI;
  private db: DatabaseService;
  private redis: RedisService;
  private logger: Logger;

  // AI設定
  private readonly AI_MODEL: string;
  private readonly MAX_TOKENS: number;
  private readonly TEMPERATURE: number;
  private readonly TIMEOUT: number;
  private readonly RETRY_ATTEMPTS: number;

  // 信頼度閾値
  private readonly CONFIDENCE_THRESHOLDS = {
    CLASSIFICATION: 0.7,
    AUTO_RESPONSE: 0.8,
    ESCALATION: 0.5
  };

  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY!,
      organization: process.env.OPENAI_ORGANIZATION
    });

    this.db = DatabaseService.getInstance();
    this.redis = RedisService.getInstance();
    this.logger = new Logger('AIService');

    // 設定読み込み
    this.AI_MODEL = process.env.OPENAI_MODEL || 'gpt-4-turbo-preview';
    this.MAX_TOKENS = parseInt(process.env.OPENAI_MAX_TOKENS || '2000');
    this.TEMPERATURE = parseFloat(process.env.OPENAI_TEMPERATURE || '0.3');
    this.TIMEOUT = parseInt(process.env.AI_PROCESSING_TIMEOUT || '30000');
    this.RETRY_ATTEMPTS = parseInt(process.env.AI_RETRY_ATTEMPTS || '3');

    // OpenAI API キーチェック
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OpenAI API key is required. Please set OPENAI_API_KEY environment variable.');
    }
  }

  /**
   * チケットAI分析をキューに追加
   * @param ticketId チケットID
   * @param options 分析オプション
   * @returns ジョブID
   */
  async queueTicketAnalysis(ticketId: number, options: AIAnalysisOptions): Promise<string> {
    try {
      const jobId = uuidv4();

      this.logger.info('Queueing AI analysis', { 
        ticket_id: ticketId,
        job_id: jobId,
        analysis_types: options.analysis_types
      });

      // ジョブレコード作成
      const query = `
        INSERT INTO ai_processing_jobs (
          uuid, job_type, entity_type, entity_id, status, priority,
          ai_model, ai_parameters, scheduled_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
        RETURNING id
      `;

      const result = await this.db.query(query, [
        jobId,
        'analyze_ticket',
        'ticket',
        ticketId,
        'pending',
        options.priority === 'high' ? 1 : 5,
        options.ai_model || this.AI_MODEL,
        JSON.stringify(options)
      ]);

      // Redisキューに追加
      await this.redis.lpush('ai_analysis_queue', JSON.stringify({
        job_id: jobId,
        ticket_id: ticketId,
        options,
        created_at: new Date().toISOString()
      }));

      // 高優先度の場合は即座に処理開始
      if (options.priority === 'high') {
        this.processTicketAnalysis(ticketId, jobId, options).catch(error => {
          this.logger.error('Failed to process high priority analysis', { error, job_id: jobId });
        });
      }

      return jobId;

    } catch (error) {
      this.logger.error('Failed to queue AI analysis', { error, ticket_id: ticketId });
      throw error;
    }
  }

  /**
   * チケット分析の実行（自律判断フロー）
   * @param ticketId チケットID
   * @param jobId ジョブID
   * @param options 分析オプション
   * @returns 分析結果
   */
  async processTicketAnalysis(
    ticketId: number, 
    jobId: string, 
    options: AIAnalysisOptions
  ): Promise<AIAnalysisResult> {
    const startTime = Date.now();

    try {
      this.logger.info('Starting AI analysis', { 
        ticket_id: ticketId,
        job_id: jobId
      });

      // ジョブステータス更新
      await this.updateJobStatus(jobId, 'processing', { started_at: new Date().toISOString() });

      // チケット情報取得
      const ticket = await this.getTicketForAnalysis(ticketId);
      if (!ticket) {
        throw new Error('Ticket not found');
      }

      // 並列分析実行
      const analysisPromises = options.analysis_types.map(type => {
        switch (type) {
          case 'classification':
            return this.classifyTicket(ticket);
          case 'sentiment':
            return this.analyzeSentiment(ticket);
          case 'urgency':
            return this.assessUrgency(ticket);
          case 'similar_tickets':
            return this.findSimilarTickets(ticket);
          default:
            return Promise.resolve(null);
        }
      });

      const analysisResults = await Promise.allSettled(analysisPromises);

      // 結果統合
      const results: any = {};
      const processingStats = {
        started_at: new Date(startTime).toISOString(),
        completed_at: new Date().toISOString(),
        processing_time_ms: Date.now() - startTime,
        ai_model_used: this.AI_MODEL,
        tokens_used: { prompt: 0, completion: 0, total: 0 }
      };

      options.analysis_types.forEach((type, index) => {
        const result = analysisResults[index];
        if (result.status === 'fulfilled' && result.value) {
          results[type] = result.value;
          
          // トークン使用量を集計
          if (result.value.token_usage) {
            processingStats.tokens_used.prompt += result.value.token_usage.prompt || 0;
            processingStats.tokens_used.completion += result.value.token_usage.completion || 0;
            processingStats.tokens_used.total += result.value.token_usage.total || 0;
          }
        }
      });

      // 自律判断フロー実行
      const nextAction = await this.determineNextAction(results, ticket);

      // 結果をデータベースに保存
      await this.saveAnalysisResults(ticketId, results, processingStats);

      // ジョブ完了
      await this.updateJobStatus(jobId, 'completed', {
        result: results,
        processing_stats: processingStats,
        next_action: nextAction,
        completed_at: new Date().toISOString()
      });

      // 次のアクション実行（非同期）
      this.executeNextAction(ticketId, nextAction, results).catch(error => {
        this.logger.warn('Failed to execute next action', { 
          ticket_id: ticketId, 
          action: nextAction.action,
          error 
        });
      });

      const analysisResult: AIAnalysisResult = {
        job_id: jobId,
        status: 'completed',
        progress_percentage: 100,
        results,
        processing_stats,
        next_action
      };

      this.logger.info('AI analysis completed', { 
        ticket_id: ticketId,
        job_id: jobId,
        processing_time_ms: Date.now() - startTime,
        next_action: nextAction.action
      });

      return analysisResult;

    } catch (error) {
      this.logger.error('AI analysis failed', { 
        error, 
        ticket_id: ticketId, 
        job_id: jobId 
      });

      // ジョブ失敗を記録
      await this.updateJobStatus(jobId, 'failed', {
        error_message: error.message,
        error_details: { stack: error.stack },
        completed_at: new Date().toISOString()
      });

      throw error;
    }
  }

  /**
   * チケット分類（カテゴリ・優先度判定）
   */
  private async classifyTicket(ticket: any): Promise<ClassificationResult> {
    const prompt = this.buildClassificationPrompt(ticket);

    try {
      const completion = await this.openai.chat.completions.create({
        model: this.AI_MODEL,
        messages: [
          {
            role: 'system',
            content: `あなたは経験豊富なカスタマーサポート分類エンジンです。
チケットの内容を分析し、最適なカテゴリと優先度を判定してください。

利用可能なカテゴリ:
- technical: 技術的問題（ログイン、機能不具合など）
- billing: 請求・料金関連
- feature_request: 新機能要望・改善提案
- general: 一般的な質問・サポート

優先度レベル:
- low: 軽微な問題、急ぎでない
- medium: 通常の業務に影響
- high: 重要な機能が使えない
- urgent: サービス停止、業務完全停止

回答は必ずJSON形式で、confidence（0.0-1.0）を含めてください。`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        functions: [{
          name: 'classify_ticket',
          description: 'チケットを分類する',
          parameters: {
            type: 'object',
            properties: {
              category: {
                type: 'string',
                enum: ['technical', 'billing', 'feature_request', 'general']
              },
              subcategory: {
                type: 'string',
                description: 'より詳細なサブカテゴリ'
              },
              priority: {
                type: 'string',
                enum: ['low', 'medium', 'high', 'urgent']
              },
              confidence: {
                type: 'number',
                minimum: 0,
                maximum: 1
              },
              reasoning: {
                type: 'string',
                description: '分類の根拠'
              },
              keywords: {
                type: 'array',
                items: { type: 'string' },
                description: '分類に使用したキーワード'
              }
            },
            required: ['category', 'priority', 'confidence', 'reasoning']
          }
        }],
        function_call: { name: 'classify_ticket' },
        temperature: this.TEMPERATURE,
        max_tokens: this.MAX_TOKENS
      });

      const functionCall = completion.choices[0]?.message?.function_call;
      if (!functionCall?.arguments) {
        throw new Error('Classification failed: No function call result');
      }

      const result = JSON.parse(functionCall.arguments);

      return {
        category: {
          id: await this.getCategoryId(result.category),
          name: result.category,
          confidence: result.confidence
        },
        subcategory: result.subcategory ? {
          id: await this.getCategoryId(result.subcategory),
          name: result.subcategory,
          confidence: result.confidence * 0.9 // サブカテゴリは少し信頼度を下げる
        } : undefined,
        reasoning: result.reasoning,
        alternative_categories: [], // 実装の簡略化
        token_usage: {
          prompt: completion.usage?.prompt_tokens || 0,
          completion: completion.usage?.completion_tokens || 0,
          total: completion.usage?.total_tokens || 0
        }
      };

    } catch (error) {
      this.logger.error('Classification failed', { error, ticket_id: ticket.id });
      throw error;
    }
  }

  /**
   * 感情分析
   */
  private async analyzeSentiment(ticket: any): Promise<SentimentAnalysis> {
    const prompt = `以下のカスタマーサポートチケットの感情を分析してください：

タイトル: ${ticket.title}
内容: ${ticket.content}

顧客の感情状態、緊急度、経験レベルを分析し、適切な対応トーンを提案してください。`;

    try {
      const completion = await this.openai.chat.completions.create({
        model: this.AI_MODEL,
        messages: [
          {
            role: 'system',
            content: '顧客の感情を正確に分析し、適切なサポート戦略を提案する感情分析エンジンです。'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        functions: [{
          name: 'analyze_sentiment',
          description: '顧客の感情を分析する',
          parameters: {
            type: 'object',
            properties: {
              overall_score: {
                type: 'number',
                minimum: -1,
                maximum: 1,
                description: '全体的な感情スコア（-1: 非常にネガティブ, 1: 非常にポジティブ）'
              },
              overall_label: {
                type: 'string',
                enum: ['very_negative', 'negative', 'neutral', 'positive', 'very_positive']
              },
              specific_emotions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    emotion: { type: 'string' },
                    intensity: { type: 'number', minimum: 0, maximum: 1 },
                    evidence: { type: 'string' }
                  }
                }
              },
              urgency_indicators: {
                type: 'array',
                items: { type: 'string' },
                description: '緊急性を示すフレーズ'
              },
              customer_experience_level: {
                type: 'string',
                enum: ['beginner', 'intermediate', 'advanced', 'expert']
              },
              recommended_tone: {
                type: 'string',
                enum: ['empathetic', 'professional', 'technical', 'apologetic', 'reassuring']
              },
              confidence: { type: 'number', minimum: 0, maximum: 1 }
            },
            required: ['overall_score', 'overall_label', 'confidence']
          }
        }],
        function_call: { name: 'analyze_sentiment' },
        temperature: this.TEMPERATURE
      });

      const functionCall = completion.choices[0]?.message?.function_call;
      if (!functionCall?.arguments) {
        throw new Error('Sentiment analysis failed');
      }

      const result = JSON.parse(functionCall.arguments);

      return {
        ...result,
        token_usage: {
          prompt: completion.usage?.prompt_tokens || 0,
          completion: completion.usage?.completion_tokens || 0,
          total: completion.usage?.total_tokens || 0
        }
      };

    } catch (error) {
      this.logger.error('Sentiment analysis failed', { error, ticket_id: ticket.id });
      throw error;
    }
  }

  /**
   * 緊急度評価
   */
  private async assessUrgency(ticket: any): Promise<UrgencyAssessment> {
    // 実装の簡略化 - 実際にはより詳細な分析が必要
    const keywords = ['urgent', '緊急', 'critical', '重要', 'down', '停止'];
    const urgentKeywordCount = keywords.filter(keyword => 
      ticket.title.toLowerCase().includes(keyword) || 
      ticket.content.toLowerCase().includes(keyword)
    ).length;

    const score = Math.min(urgentKeywordCount / keywords.length, 1.0);
    
    return {
      score,
      level: score > 0.7 ? 'critical' : score > 0.5 ? 'high' : score > 0.3 ? 'medium' : 'low',
      indicators: [
        {
          type: 'keyword_analysis',
          evidence: `Found ${urgentKeywordCount} urgency indicators`,
          weight: score
        }
      ],
      recommended_priority: score > 0.7 ? 'urgent' : score > 0.5 ? 'high' : 'medium',
      token_usage: { prompt: 0, completion: 0, total: 0 } // キーワードベース分析のためトークン使用なし
    };
  }

  /**
   * 類似チケット検索
   */
  private async findSimilarTickets(ticket: any): Promise<SimilarTicket[]> {
    try {
      // ベクトル検索の実装（簡略化）
      // 実際にはembeddingを生成してベクトル類似性検索を実行
      const query = `
        SELECT 
          id, ticket_number, title,
          similarity(title, $1) as title_similarity,
          resolution_time_minutes,
          status
        FROM tickets 
        WHERE deleted_at IS NULL 
          AND status IN ('resolved', 'closed')
          AND similarity(title, $1) > 0.3
        ORDER BY title_similarity DESC
        LIMIT 5
      `;

      const result = await this.db.query(query, [ticket.title]);

      return result.rows.map(row => ({
        ticket_id: row.id,
        ticket_number: row.ticket_number,
        title: row.title,
        similarity_score: row.title_similarity,
        resolution_method: 'Standard resolution', // 実際にはより詳細な情報
        resolution_time_hours: Math.round((row.resolution_time_minutes || 0) / 60)
      }));

    } catch (error) {
      this.logger.error('Similar tickets search failed', { error, ticket_id: ticket.id });
      return [];
    }
  }

  /**
   * 自律判断フロー - 次のアクションを決定
   */
  private async determineNextAction(results: any, ticket: any): Promise<any> {
    const classification = results.classification;
    const sentiment = results.sentiment;
    const urgency = results.urgency;

    // 信頼度評価
    const avgConfidence = [
      classification?.category?.confidence || 0,
      sentiment?.confidence || 0,
      urgency?.score || 0
    ].reduce((sum, conf) => sum + conf, 0) / 3;

    // 自律判断ロジック
    if (avgConfidence < this.CONFIDENCE_THRESHOLDS.ESCALATION) {
      return {
        action: 'request_more_info',
        reason: 'Low confidence in analysis, need more information',
        confidence: avgConfidence,
        suggested_questions: [
          'Could you provide more details about the issue?',
          'What steps have you already tried?',
          'When did this problem first occur?'
        ]
      };
    }

    if (urgency?.level === 'critical' || classification?.category?.name === 'technical') {
      return {
        action: 'escalate_to_human',
        reason: 'High urgency or complex technical issue requires human attention',
        confidence: avgConfidence,
        suggested_agent_type: 'technical_specialist'
      };
    }

    if (avgConfidence >= this.CONFIDENCE_THRESHOLDS.AUTO_RESPONSE) {
      return {
        action: 'generate_auto_response',
        reason: 'High confidence in analysis, suitable for automatic response',
        confidence: avgConfidence,
        response_type: 'solution'
      };
    }

    return {
      action: 'queue_for_review',
      reason: 'Medium confidence, queue for human review',
      confidence: avgConfidence,
      priority: urgency?.level || 'medium'
    };
  }

  /**
   * プライベートメソッド群
   */

  private buildClassificationPrompt(ticket: any): string {
    return `
チケット情報:
ID: ${ticket.id}
タイトル: ${ticket.title}
内容: ${ticket.content}
作成日時: ${ticket.created_at}
顧客情報: ${ticket.user?.company_name || 'Unknown'}

このチケットを適切にカテゴリ分類し、優先度を判定してください。
過去の類似事例と照らし合わせて、最も適切な分類を行ってください。
    `;
  }

  private async getCategoryId(categoryName: string): Promise<number> {
    const query = `SELECT id FROM categories WHERE name ILIKE $1 LIMIT 1`;
    const result = await this.db.query(query, [categoryName]);
    return result.rows[0]?.id || 1; // デフォルトカテゴリID
  }

  private async getTicketForAnalysis(ticketId: number): Promise<any> {
    const query = `
      SELECT t.*, u.email as user_email, c.name as company_name
      FROM tickets t
      LEFT JOIN users u ON t.user_id = u.id
      LEFT JOIN companies c ON u.company_id = c.id
      WHERE t.id = $1 AND t.deleted_at IS NULL
    `;
    const result = await this.db.query(query, [ticketId]);
    return result.rows[0];
  }

  private async updateJobStatus(jobId: string, status: string, data: any = {}): Promise<void> {
    const query = `
      UPDATE ai_processing_jobs 
      SET status = $1, result = $2, updated_at = NOW()
      WHERE uuid = $3
    `;
    await this.db.query(query, [status, JSON.stringify(data), jobId]);
  }

  private async saveAnalysisResults(ticketId: number, results: any, stats: any): Promise<void> {
    const query = `
      UPDATE tickets 
      SET 
        ai_classification = $1,
        ai_confidence = $2,
        ai_processing_status = 'completed',
        ai_last_processed_at = NOW(),
        ai_model_version = $3
      WHERE id = $4
    `;

    const avgConfidence = Object.values(results).reduce((sum: number, result: any) => {
      return sum + (result.confidence || result.category?.confidence || 0);
    }, 0) / Object.keys(results).length;

    await this.db.query(query, [
      JSON.stringify(results),
      avgConfidence,
      this.AI_MODEL,
      ticketId
    ]);
  }

  private async executeNextAction(ticketId: number, action: any, results: any): Promise<void> {
    // 次のアクション実行（実装の簡略化）
    switch (action.action) {
      case 'generate_auto_response':
        // 自動回答生成をキューに追加
        this.logger.info('Queueing auto response generation', { ticket_id: ticketId });
        break;
      case 'escalate_to_human':
        // 人間エスカレーション
        this.logger.info('Escalating to human agent', { ticket_id: ticketId });
        break;
      case 'request_more_info':
        // 追加情報要求
        this.logger.info('Requesting more information', { ticket_id: ticketId });
        break;
    }
  }
}