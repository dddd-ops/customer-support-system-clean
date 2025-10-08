// ============================================
// MCP-AI統合サービス - 外部データを活用したAI分析強化
// ============================================

import { CRMIntegrationService } from './crm-integration.service';
import { BillingIntegrationService } from './billing-integration.service';
import { KnowledgeIntegrationService } from './knowledge-integration.service';
import { Logger } from '../utils/logger';
import { DatabaseService } from '../database/connection';

export interface EnrichedTicketContext {
  ticket: {
    id: number;
    title: string;
    content: string;
    category?: string;
    priority: string;
    user_email: string;
  };
  
  // CRM関連コンテキスト
  customer_context: {
    profile?: {
      name: string;
      company: string;
      tier: string;
      total_tickets: number;
      satisfaction_score: number;
      preferred_channel: string;
      interaction_history: any[];
    };
    contract?: {
      plan_name: string;
      support_level: string;
      features: string[];
    };
  };
  
  // 請求関連コンテキスト
  billing_context: {
    subscription_status?: string;
    payment_issues: string[];
    recent_invoices: any[];
    can_create_ticket: boolean;
  };
  
  // ナレッジベース関連コンテキスト
  knowledge_context: {
    relevant_articles: any[];
    popular_solutions: any[];
    suggested_categories: string[];
  };
  
  // 類似チケット情報
  similar_tickets: {
    id: number;
    title: string;
    resolution_summary: string;
    resolution_time_hours: number;
    similarity_score: number;
  }[];
}

export interface AIAnalysisWithMCP {
  // 基本AI分析結果
  classification: {
    category: string;
    confidence: number;
    reasoning: string;
  };
  sentiment: {
    overall_score: number;
    overall_label: string;
    customer_experience_level: string;
    recommended_tone: string;
  };
  urgency: {
    score: number;
    level: string;
    business_impact_assessment: string;
  };
  
  // MCP強化分析結果
  enhanced_context: {
    customer_tier_impact: {
      tier: string;
      priority_boost: number;
      sla_hours: number;
      escalation_threshold: number;
    };
    historical_pattern: {
      recurring_issue: boolean;
      previous_resolutions: string[];
      success_rate: number;
      avg_resolution_time: number;
    };
    knowledge_recommendations: {
      exact_matches: any[];
      related_articles: any[];
      suggested_responses: string[];
    };
    billing_considerations: {
      affects_billing: boolean;
      payment_status_impact: string;
      account_limitations: string[];
    };
  };
  
  // 推奨アクション
  recommended_actions: {
    immediate_action: 'auto_respond' | 'escalate_human' | 'request_info' | 'escalate_billing';
    suggested_response_template?: string;
    escalation_target?: 'general_agent' | 'technical_specialist' | 'billing_team' | 'account_manager';
    additional_info_needed?: string[];
    estimated_resolution_time?: number;
  };
  
  // 信頼度とメタデータ
  confidence_scores: {
    overall_confidence: number;
    mcp_data_completeness: number;
    recommendation_reliability: number;
  };
  processing_metadata: {
    mcp_calls_made: number;
    external_data_sources: string[];
    processing_time_ms: number;
    cache_hits: number;
  };
}

export class MCPAIIntegrationService {
  private crmService: CRMIntegrationService;
  private billingService: BillingIntegrationService;
  private knowledgeService: KnowledgeIntegrationService;
  private db: DatabaseService;
  private logger: Logger;

  constructor() {
    this.crmService = new CRMIntegrationService();
    this.billingService = new BillingIntegrationService();
    this.knowledgeService = new KnowledgeIntegrationService();
    this.db = DatabaseService.getInstance();
    this.logger = new Logger('MCPAIIntegration');
  }

  /**
   * チケットのコンテキスト情報を収集（MCP経由）
   * @param ticketId チケットID
   * @returns 強化されたコンテキスト情報
   */
  async enrichTicketContext(ticketId: number): Promise<EnrichedTicketContext> {
    const startTime = Date.now();

    try {
      this.logger.info('Enriching ticket context with MCP data', { ticketId });

      // チケット基本情報を取得
      const ticket = await this.getTicketBasicInfo(ticketId);
      if (!ticket) {
        throw new Error('Ticket not found');
      }

      // 並行してMCPデータを取得
      const [customerContext, billingContext, knowledgeContext, similarTickets] = await Promise.all([
        this.getCustomerContext(ticket.user_email).catch(error => {
          this.logger.warn('Failed to get customer context', { error });
          return { profile: undefined, contract: undefined };
        }),
        this.getBillingContext(ticket.user_id).catch(error => {
          this.logger.warn('Failed to get billing context', { error });
          return { payment_issues: [], recent_invoices: [], can_create_ticket: true };
        }),
        this.getKnowledgeContext(ticket.content, ticket.category).catch(error => {
          this.logger.warn('Failed to get knowledge context', { error });
          return { relevant_articles: [], popular_solutions: [], suggested_categories: [] };
        }),
        this.getSimilarTickets(ticket.content, ticketId).catch(error => {
          this.logger.warn('Failed to get similar tickets', { error });
          return [];
        })
      ]);

      const enrichedContext: EnrichedTicketContext = {
        ticket: {
          id: ticket.id,
          title: ticket.title,
          content: ticket.content,
          category: ticket.category,
          priority: ticket.priority,
          user_email: ticket.user_email
        },
        customer_context: customerContext,
        billing_context: billingContext,
        knowledge_context: knowledgeContext,
        similar_tickets: similarTickets
      };

      const processingTime = Date.now() - startTime;
      this.logger.info('Ticket context enriched successfully', {
        ticketId,
        processing_time_ms: processingTime,
        data_sources: this.getDataSourcesUsed(enrichedContext)
      });

      return enrichedContext;

    } catch (error) {
      this.logger.error('Failed to enrich ticket context', { error, ticketId });
      throw error;
    }
  }

  /**
   * MCP強化AI分析を実行
   * @param ticketId チケットID
   * @param basicAnalysis 基本AI分析結果
   * @returns MCP強化分析結果
   */
  async performEnhancedAnalysis(
    ticketId: number, 
    basicAnalysis: any
  ): Promise<AIAnalysisWithMCP> {
    const startTime = Date.now();

    try {
      this.logger.info('Performing MCP-enhanced AI analysis', { ticketId });

      // コンテキスト情報の取得
      const context = await this.enrichTicketContext(ticketId);

      // 顧客ティア影響分析
      const customerTierImpact = this.analyzeCustomerTierImpact(context);

      // 履歴パターン分析
      const historicalPattern = await this.analyzeHistoricalPattern(context);

      // ナレッジベース推奨分析
      const knowledgeRecommendations = this.analyzeKnowledgeRecommendations(context);

      // 請求関連考慮事項分析
      const billingConsiderations = this.analyzeBillingConsiderations(context);

      // 推奨アクション決定
      const recommendedActions = this.determineRecommendedActions(
        basicAnalysis,
        context,
        customerTierImpact,
        historicalPattern,
        billingConsiderations
      );

      // 信頼度スコア計算
      const confidenceScores = this.calculateConfidenceScores(
        basicAnalysis,
        context,
        recommendedActions
      );

      const processingTime = Date.now() - startTime;

      const enhancedAnalysis: AIAnalysisWithMCP = {
        classification: basicAnalysis.classification || {
          category: 'unknown',
          confidence: 0.5,
          reasoning: 'Basic analysis not available'
        },
        sentiment: basicAnalysis.sentiment || {
          overall_score: 0,
          overall_label: 'neutral',
          customer_experience_level: 'intermediate',
          recommended_tone: 'professional'
        },
        urgency: {
          score: basicAnalysis.urgency?.score || 0.5,
          level: basicAnalysis.urgency?.level || 'medium',
          business_impact_assessment: this.assessBusinessImpact(context, basicAnalysis)
        },
        enhanced_context: {
          customer_tier_impact: customerTierImpact,
          historical_pattern: historicalPattern,
          knowledge_recommendations: knowledgeRecommendations,
          billing_considerations: billingConsiderations
        },
        recommended_actions: recommendedActions,
        confidence_scores: confidenceScores,
        processing_metadata: {
          mcp_calls_made: this.countMCPCalls(context),
          external_data_sources: this.getDataSourcesUsed(context),
          processing_time_ms: processingTime,
          cache_hits: 0 // 実装時にキャッシュヒット数を追加
        }
      };

      this.logger.info('MCP-enhanced analysis completed', {
        ticketId,
        recommended_action: recommendedActions.immediate_action,
        overall_confidence: confidenceScores.overall_confidence,
        processing_time_ms: processingTime
      });

      return enhancedAnalysis;

    } catch (error) {
      this.logger.error('Failed to perform enhanced analysis', { error, ticketId });
      throw error;
    }
  }

  /**
   * 顧客ティア影響分析
   */
  private analyzeCustomerTierImpact(context: EnrichedTicketContext) {
    const customerTier = context.customer_context.profile?.tier || 'basic';
    const supportLevel = context.customer_context.contract?.support_level || 'basic';

    // ティア別設定
    const tierSettings = {
      basic: { priority_boost: 0, sla_hours: 48, escalation_threshold: 0.7 },
      premium: { priority_boost: 1, sla_hours: 24, escalation_threshold: 0.6 },
      enterprise: { priority_boost: 2, sla_hours: 4, escalation_threshold: 0.5 }
    };

    const settings = tierSettings[customerTier as keyof typeof tierSettings] || tierSettings.basic;

    return {
      tier: customerTier,
      priority_boost: settings.priority_boost,
      sla_hours: settings.sla_hours,
      escalation_threshold: settings.escalation_threshold
    };
  }

  /**
   * 履歴パターン分析
   */
  private async analyzeHistoricalPattern(context: EnrichedTicketContext) {
    try {
      // 顧客の過去のチケットパターンを分析
      const userEmail = context.ticket.user_email;
      const similarIssuesQuery = `
        SELECT 
          COUNT(*) as total_tickets,
          AVG(resolution_time_minutes) as avg_resolution_time,
          STRING_AGG(DISTINCT status, ',') as resolution_statuses
        FROM tickets t
        JOIN users u ON t.user_id = u.id
        WHERE u.email = $1 
          AND t.title ILIKE '%' || $2 || '%'
          AND t.id != $3
          AND t.created_at > NOW() - INTERVAL '1 year'
      `;

      const result = await this.db.query(similarIssuesQuery, [
        userEmail,
        context.ticket.title.split(' ')[0], // 最初の単語で類似検索
        context.ticket.id
      ]);

      const data = result.rows[0];
      const totalTickets = parseInt(data.total_tickets) || 0;
      const avgResolutionTime = parseFloat(data.avg_resolution_time) || 0;

      return {
        recurring_issue: totalTickets > 2,
        previous_resolutions: data.resolution_statuses ? data.resolution_statuses.split(',') : [],
        success_rate: totalTickets > 0 ? 0.8 : 0, // 実際の計算では解決率を使用
        avg_resolution_time: avgResolutionTime
      };

    } catch (error) {
      this.logger.warn('Failed to analyze historical pattern', { error });
      return {
        recurring_issue: false,
        previous_resolutions: [],
        success_rate: 0,
        avg_resolution_time: 0
      };
    }
  }

  /**
   * ナレッジベース推奨分析
   */
  private analyzeKnowledgeRecommendations(context: EnrichedTicketContext) {
    const relevantArticles = context.knowledge_context.relevant_articles || [];
    
    // 記事の関連度に基づいて分類
    const exactMatches = relevantArticles.filter(article => article.relevance_score > 0.9);
    const relatedArticles = relevantArticles.filter(article => 
      article.relevance_score <= 0.9 && article.relevance_score > 0.6
    );

    // 推奨回答テンプレートの生成
    const suggestedResponses = exactMatches.map(article => 
      `Based on our knowledge base: ${article.title} - ${article.summary || 'See full article for details'}`
    );

    return {
      exact_matches: exactMatches,
      related_articles: relatedArticles,
      suggested_responses: suggestedResponses
    };
  }

  /**
   * 請求関連考慮事項分析
   */
  private analyzeBillingConsiderations(context: EnrichedTicketContext) {
    const billingContext = context.billing_context;
    const ticketContent = context.ticket.content.toLowerCase();

    // 請求関連キーワードの検出
    const billingKeywords = ['payment', 'invoice', 'billing', 'charge', 'refund', 'subscription', 'cancel'];
    const affectsBilling = billingKeywords.some(keyword => ticketContent.includes(keyword));

    // 支払いステータスの影響評価
    let paymentStatusImpact = 'none';
    if (billingContext.payment_issues.length > 0) {
      paymentStatusImpact = 'may_affect_service';
    }
    if (!billingContext.can_create_ticket) {
      paymentStatusImpact = 'service_restricted';
    }

    return {
      affects_billing: affectsBilling,
      payment_status_impact: paymentStatusImpact,
      account_limitations: billingContext.payment_issues
    };
  }

  /**
   * 推奨アクション決定
   */
  private determineRecommendedActions(
    basicAnalysis: any,
    context: EnrichedTicketContext,
    customerTierImpact: any,
    historicalPattern: any,
    billingConsiderations: any
  ) {
    // 複合的な判断ロジック
    const urgencyScore = basicAnalysis.urgency?.score || 0.5;
    const confidenceScore = basicAnalysis.classification?.confidence || 0.5;
    const isRecurringIssue = historicalPattern.recurring_issue;
    const hasExactKnowledgeMatch = context.knowledge_context.relevant_articles.some(
      (article: any) => article.relevance_score > 0.9
    );

    // ティア別エスカレーション閾値
    const escalationThreshold = customerTierImpact.escalation_threshold;

    // アクション決定ロジック
    let immediateAction: any = 'queue_for_review';
    let escalationTarget: any = 'general_agent';
    let suggestedResponseTemplate: string | undefined;
    let estimatedResolutionTime: number | undefined;

    // 請求関連問題の場合
    if (billingConsiderations.affects_billing) {
      immediateAction = 'escalate_billing';
      escalationTarget = 'billing_team';
      estimatedResolutionTime = 4; // 4時間
    }
    // 高緊急度かつ高ティア顧客
    else if (urgencyScore > 0.8 && customerTierImpact.tier === 'enterprise') {
      immediateAction = 'escalate_human';
      escalationTarget = 'account_manager';
      estimatedResolutionTime = 1; // 1時間
    }
    // 技術的問題で複雑
    else if (context.ticket.category === 'technical' && urgencyScore > 0.7) {
      immediateAction = 'escalate_human';
      escalationTarget = 'technical_specialist';
      estimatedResolutionTime = 8; // 8時間
    }
    // 高信頼度かつナレッジベースに完全一致
    else if (confidenceScore > 0.8 && hasExactKnowledgeMatch) {
      immediateAction = 'auto_respond';
      const exactMatch = context.knowledge_context.relevant_articles.find(
        (article: any) => article.relevance_score > 0.9
      );
      suggestedResponseTemplate = `Based on our documentation: ${exactMatch?.title}\n\n${exactMatch?.summary}`;
      estimatedResolutionTime = 0.5; // 30分
    }
    // 反復問題
    else if (isRecurringIssue && confidenceScore > 0.6) {
      immediateAction = 'escalate_human';
      escalationTarget = 'general_agent';
      estimatedResolutionTime = 2; // 2時間
    }
    // 低信頼度 - 追加情報要求
    else if (confidenceScore < escalationThreshold) {
      immediateAction = 'request_info';
      estimatedResolutionTime = 4; // 4時間（顧客からの返答待ち含む）
    }

    return {
      immediate_action: immediateAction,
      suggested_response_template: suggestedResponseTemplate,
      escalation_target: escalationTarget,
      additional_info_needed: immediateAction === 'request_info' ? [
        'Please provide more details about the issue',
        'What steps have you already tried?',
        'When did this problem first occur?'
      ] : undefined,
      estimated_resolution_time: estimatedResolutionTime
    };
  }

  /**
   * 信頼度スコア計算
   */
  private calculateConfidenceScores(
    basicAnalysis: any,
    context: EnrichedTicketContext,
    recommendedActions: any
  ) {
    // MCPデータの完全性評価
    let mcpDataCompleteness = 0;
    if (context.customer_context.profile) mcpDataCompleteness += 0.3;
    if (context.billing_context.recent_invoices.length > 0) mcpDataCompleteness += 0.2;
    if (context.knowledge_context.relevant_articles.length > 0) mcpDataCompleteness += 0.3;
    if (context.similar_tickets.length > 0) mcpDataCompleteness += 0.2;

    // 推奨の信頼性評価
    const baseConfidence = basicAnalysis.classification?.confidence || 0.5;
    const contextBonus = mcpDataCompleteness * 0.2;
    const recommendationReliability = Math.min(baseConfidence + contextBonus, 1.0);

    // 全体的な信頼度
    const overallConfidence = (baseConfidence + mcpDataCompleteness + recommendationReliability) / 3;

    return {
      overall_confidence: overallConfidence,
      mcp_data_completeness: mcpDataCompleteness,
      recommendation_reliability: recommendationReliability
    };
  }

  /**
   * プライベートヘルパーメソッド群
   */

  private async getTicketBasicInfo(ticketId: number) {
    const query = `
      SELECT t.*, u.email as user_email, c.name as category
      FROM tickets t
      JOIN users u ON t.user_id = u.id
      LEFT JOIN categories c ON t.category_id = c.id
      WHERE t.id = $1
    `;
    const result = await this.db.query(query, [ticketId]);
    return result.rows[0];
  }

  private async getCustomerContext(userEmail: string) {
    try {
      const [crmCustomer, interactions] = await Promise.all([
        this.crmService.getCustomerByEmail(userEmail),
        this.crmService.getCustomerInteractions(userEmail, 5).catch(() => [])
      ]);

      if (!crmCustomer) {
        return { profile: undefined, contract: undefined };
      }

      const contract = await this.crmService.getCustomerContract(crmCustomer.id);

      return {
        profile: {
          name: `${crmCustomer.first_name} ${crmCustomer.last_name}`,
          company: crmCustomer.company.name,
          tier: crmCustomer.company.tier,
          total_tickets: crmCustomer.interaction_history.total_tickets,
          satisfaction_score: crmCustomer.interaction_history.satisfaction_score,
          preferred_channel: crmCustomer.interaction_history.preferred_channel,
          interaction_history: interactions
        },
        contract: contract ? {
          plan_name: contract.plan_name,
          support_level: contract.support_level,
          features: contract.features
        } : undefined
      };
    } catch (error) {
      this.logger.warn('Failed to get customer context', { error, userEmail });
      return { profile: undefined, contract: undefined };
    }
  }

  private async getBillingContext(userId: number) {
    return await this.billingService.getBillingContextForTicket(userId);
  }

  private async getKnowledgeContext(ticketContent: string, category?: string) {
    const relevantArticles = await this.knowledgeService.getRelevantArticlesForTicket(
      ticketContent, 
      category
    );

    const popularSolutions = await this.knowledgeService.getPopularArticles(5, '30d');

    return {
      relevant_articles: relevantArticles,
      popular_solutions: popularSolutions,
      suggested_categories: [category].filter(Boolean)
    };
  }

  private async getSimilarTickets(ticketContent: string, currentTicketId: number) {
    // 類似チケット検索の実装（簡略化）
    const query = `
      SELECT id, title, resolution_time_minutes,
        similarity(title || ' ' || content, $1) as similarity_score
      FROM tickets
      WHERE id != $2 
        AND status IN ('resolved', 'closed')
        AND similarity(title || ' ' || content, $1) > 0.3
      ORDER BY similarity_score DESC
      LIMIT 5
    `;

    const result = await this.db.query(query, [ticketContent, currentTicketId]);
    
    return result.rows.map(row => ({
      id: row.id,
      title: row.title,
      resolution_summary: 'Resolved successfully', // 実際には詳細な解決サマリーを取得
      resolution_time_hours: Math.round((row.resolution_time_minutes || 0) / 60),
      similarity_score: row.similarity_score
    }));
  }

  private assessBusinessImpact(context: EnrichedTicketContext, basicAnalysis: any): string {
    const tier = context.customer_context.profile?.tier || 'basic';
    const urgencyScore = basicAnalysis.urgency?.score || 0.5;

    if (tier === 'enterprise' && urgencyScore > 0.7) {
      return 'High business impact - Enterprise customer with urgent issue';
    } else if (tier === 'premium' && urgencyScore > 0.8) {
      return 'Medium-high business impact - Premium customer with critical issue';
    } else if (urgencyScore > 0.9) {
      return 'High impact - Critical issue regardless of tier';
    } else {
      return 'Standard business impact';
    }
  }

  private countMCPCalls(context: EnrichedTicketContext): number {
    let count = 0;
    if (context.customer_context.profile) count += 2; // CRM customer + interactions
    if (context.billing_context.recent_invoices.length > 0) count += 1; // Billing
    if (context.knowledge_context.relevant_articles.length > 0) count += 1; // Knowledge
    return count;
  }

  private getDataSourcesUsed(context: EnrichedTicketContext): string[] {
    const sources: string[] = [];
    if (context.customer_context.profile) sources.push('crm');
    if (context.billing_context.recent_invoices.length > 0) sources.push('billing');
    if (context.knowledge_context.relevant_articles.length > 0) sources.push('knowledge_base');
    if (context.similar_tickets.length > 0) sources.push('internal_tickets');
    return sources;
  }
}