// ============================================
// ナレッジベース連携サービス - 外部FAQ・文書管理
// ============================================

import { MCPGatewayService } from './mcp-gateway.service';
import { Logger } from '../utils/logger';
import { DatabaseService } from '../database/connection';

export interface ExternalKnowledgeArticle {
  id: string;
  title: string;
  content: string;
  summary?: string;
  category: {
    id: string;
    name: string;
    path: string[];
  };
  tags: string[];
  
  // メタデータ
  language: string;
  difficulty_level: 'beginner' | 'intermediate' | 'advanced';
  content_type: 'faq' | 'tutorial' | 'troubleshooting' | 'reference';
  
  // 品質指標
  popularity_score: number;
  accuracy_rating: number;
  last_verified: string;
  
  // 使用状況
  view_count: number;
  helpful_votes: number;
  unhelpful_votes: number;
  
  // 管理情報
  author: {
    id: string;
    name: string;
    role: string;
  };
  created_at: string;
  updated_at: string;
  version: number;
  
  // 関連情報
  related_articles: string[];
  prerequisites: string[];
  
  // 検索・AI用
  keywords: string[];
  search_embedding?: number[];
}

export interface KnowledgeSearchQuery {
  query: string;
  filters?: {
    categories?: string[];
    tags?: string[];
    content_type?: string[];
    difficulty_level?: string[];
    language?: string;
  };
  limit?: number;
  include_embeddings?: boolean;
  similarity_threshold?: number;
}

export interface KnowledgeSearchResult {
  articles: Array<ExternalKnowledgeArticle & {
    relevance_score: number;
    matching_snippets: string[];
  }>;
  total_count: number;
  search_time_ms: number;
  suggestions: string[];
}

export class KnowledgeIntegrationService {
  private mcpGateway: MCPGatewayService;
  private db: DatabaseService;
  private logger: Logger;
  
  private readonly CONNECTION_ID = 'knowledge_base';

  constructor() {
    this.mcpGateway = new MCPGatewayService();
    this.db = DatabaseService.getInstance();
    this.logger = new Logger('KnowledgeIntegration');
  }

  /**
   * 外部ナレッジベースから記事を検索
   * @param searchQuery 検索クエリ
   * @returns 検索結果
   */
  async searchKnowledgeArticles(searchQuery: KnowledgeSearchQuery): Promise<KnowledgeSearchResult> {
    try {
      this.logger.info('Searching external knowledge base', { 
        query: searchQuery.query,
        filters: searchQuery.filters 
      });

      const response = await this.mcpGateway.executeRequest<KnowledgeSearchResult>(
        this.CONNECTION_ID,
        {
          method: 'POST',
          resource: '/articles/search',
          parameters: {
            query: searchQuery.query,
            filters: searchQuery.filters || {},
            limit: searchQuery.limit || 10,
            include_embeddings: searchQuery.include_embeddings || false,
            similarity_threshold: searchQuery.similarity_threshold || 0.7
          }
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Knowledge search failed', { 
          query: searchQuery.query,
          error: response.error 
        });
        return {
          articles: [],
          total_count: 0,
          search_time_ms: 0,
          suggestions: []
        };
      }

      this.logger.info('Knowledge search completed', {
        query: searchQuery.query,
        results_count: response.data.articles.length,
        search_time: response.data.search_time_ms
      });

      return response.data;

    } catch (error) {
      this.logger.error('Failed to search knowledge base', { error, query: searchQuery.query });
      return {
        articles: [],
        total_count: 0,
        search_time_ms: 0,
        suggestions: []
      };
    }
  }

  /**
   * 特定の記事を取得
   * @param articleId 記事ID
   * @returns 記事詳細
   */
  async getKnowledgeArticle(articleId: string): Promise<ExternalKnowledgeArticle | null> {
    try {
      this.logger.info('Fetching knowledge article', { articleId });

      const response = await this.mcpGateway.executeRequest<ExternalKnowledgeArticle>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: `/articles/${articleId}`
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Knowledge article not found', { articleId });
        return null;
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch knowledge article', { error, articleId });
      throw error;
    }
  }

  /**
   * カテゴリ別記事一覧を取得
   * @param categoryId カテゴリID
   * @param limit 取得件数制限
   * @returns 記事一覧
   */
  async getArticlesByCategory(categoryId: string, limit: number = 20): Promise<ExternalKnowledgeArticle[]> {
    try {
      this.logger.info('Fetching articles by category', { categoryId, limit });

      const response = await this.mcpGateway.executeRequest<ExternalKnowledgeArticle[]>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: `/categories/${categoryId}/articles`,
          parameters: { limit, sort: 'popularity_score:desc' }
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Category articles not found', { categoryId });
        return [];
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch category articles', { error, categoryId });
      return [];
    }
  }

  /**
   * 人気記事を取得
   * @param limit 取得件数制限
   * @param timeframe 期間指定
   * @returns 人気記事一覧
   */
  async getPopularArticles(
    limit: number = 10, 
    timeframe: '7d' | '30d' | '90d' = '30d'
  ): Promise<ExternalKnowledgeArticle[]> {
    try {
      this.logger.info('Fetching popular articles', { limit, timeframe });

      const response = await this.mcpGateway.executeRequest<ExternalKnowledgeArticle[]>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: '/articles/popular',
          parameters: { limit, timeframe }
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('Popular articles not found');
        return [];
      }

      return response.data;

    } catch (error) {
      this.logger.error('Failed to fetch popular articles', { error });
      return [];
    }
  }

  /**
   * AIチケット分析用のコンテキスト記事を取得
   * @param ticketContent チケット内容
   * @param ticketCategory チケットカテゴリ
   * @returns 関連記事
   */
  async getRelevantArticlesForTicket(
    ticketContent: string, 
    ticketCategory?: string
  ): Promise<ExternalKnowledgeArticle[]> {
    try {
      this.logger.info('Finding relevant articles for ticket analysis', { 
        content_length: ticketContent.length,
        category: ticketCategory 
      });

      // セマンティック検索クエリを構築
      const searchQuery: KnowledgeSearchQuery = {
        query: ticketContent,
        filters: {
          content_type: ['faq', 'troubleshooting'],
          language: 'en'
        },
        limit: 5,
        include_embeddings: true,
        similarity_threshold: 0.6
      };

      // カテゴリが指定されている場合はフィルターに追加
      if (ticketCategory) {
        searchQuery.filters!.categories = [ticketCategory];
      }

      const searchResult = await this.searchKnowledgeArticles(searchQuery);

      // 関連度の高い記事のみを返す
      const relevantArticles = searchResult.articles
        .filter(article => article.relevance_score > 0.6)
        .map(article => {
          // 検索固有のプロパティを除去
          const { relevance_score, matching_snippets, ...baseArticle } = article;
          return baseArticle;
        });

      this.logger.info('Found relevant articles for ticket', { 
        articles_count: relevantArticles.length 
      });

      return relevantArticles;

    } catch (error) {
      this.logger.error('Failed to find relevant articles for ticket', { error });
      return [];
    }
  }

  /**
   * 記事の有用性フィードバックを送信
   * @param articleId 記事ID
   * @param helpful 有用かどうか
   * @param userId フィードバック提供ユーザーID
   * @returns フィードバック送信結果
   */
  async submitArticleFeedback(
    articleId: string, 
    helpful: boolean, 
    userId: number
  ): Promise<boolean> {
    try {
      this.logger.info('Submitting article feedback', { 
        articleId, 
        helpful, 
        userId 
      });

      const response = await this.mcpGateway.executeRequest(
        this.CONNECTION_ID,
        {
          method: 'POST',
          resource: `/articles/${articleId}/feedback`,
          parameters: {
            helpful,
            user_id: userId.toString(),
            timestamp: new Date().toISOString()
          }
        }
      );

      if (!response.success) {
        this.logger.warn('Failed to submit article feedback', { 
          articleId, 
          error: response.error 
        });
        return false;
      }

      return true;

    } catch (error) {
      this.logger.error('Failed to submit article feedback', { error, articleId });
      return false;
    }
  }

  /**
   * ローカルナレッジベースとの同期
   * @param lastSyncTime 最後の同期時刻
   * @returns 同期された記事数
   */
  async syncWithLocalKnowledgeBase(lastSyncTime?: string): Promise<number> {
    try {
      this.logger.info('Starting knowledge base synchronization', { lastSyncTime });

      // 更新された記事を取得
      const response = await this.mcpGateway.executeRequest<ExternalKnowledgeArticle[]>(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: '/articles/sync',
          parameters: {
            since: lastSyncTime || new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // デフォルト: 24時間前
            include_deleted: true
          }
        }
      );

      if (!response.success || !response.data) {
        this.logger.warn('No articles to sync');
        return 0;
      }

      let syncedCount = 0;

      for (const article of response.data) {
        try {
          await this.syncSingleArticle(article);
          syncedCount++;
        } catch (error) {
          this.logger.warn('Failed to sync single article', { 
            articleId: article.id, 
            error 
          });
        }
      }

      // 同期時刻を記録
      await this.updateLastSyncTime();

      this.logger.info('Knowledge base synchronization completed', { 
        synced_count: syncedCount,
        total_articles: response.data.length
      });

      return syncedCount;

    } catch (error) {
      this.logger.error('Failed to sync knowledge base', { error });
      return 0;
    }
  }

  /**
   * 単一記事の同期
   */
  private async syncSingleArticle(article: ExternalKnowledgeArticle): Promise<void> {
    const query = `
      INSERT INTO knowledge_articles (
        uuid, title, content, summary, category_id, tags,
        keywords, search_boost, status, created_by, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12
      )
      ON CONFLICT (uuid) DO UPDATE SET
        title = EXCLUDED.title,
        content = EXCLUDED.content,
        summary = EXCLUDED.summary,
        tags = EXCLUDED.tags,
        keywords = EXCLUDED.keywords,
        updated_at = EXCLUDED.updated_at
    `;

    // カテゴリIDをローカルカテゴリにマッピング
    const localCategoryId = await this.mapExternalCategoryToLocal(article.category.name);

    await this.db.query(query, [
      article.id,
      article.title,
      article.content,
      article.summary,
      localCategoryId,
      article.tags,
      article.keywords,
      article.popularity_score / 100, // 0-1の範囲に正規化
      'published',
      1, // システムユーザーID
      article.created_at,
      article.updated_at
    ]);
  }

  /**
   * 外部カテゴリをローカルカテゴリにマッピング
   */
  private async mapExternalCategoryToLocal(externalCategoryName: string): Promise<number> {
    // カテゴリマッピングロジック（簡略化）
    const categoryMappings: Record<string, string> = {
      'Technical Issues': 'Technical',
      'Billing Questions': 'Billing',
      'How-to Guides': 'General',
      'Feature Requests': 'General'
    };

    const localCategoryName = categoryMappings[externalCategoryName] || 'General';

    const query = `SELECT id FROM categories WHERE name = $1 LIMIT 1`;
    const result = await this.db.query(query, [localCategoryName]);

    return result.rows[0]?.id || 1; // デフォルトカテゴリID
  }

  /**
   * 最後の同期時刻を更新
   */
  private async updateLastSyncTime(): Promise<void> {
    const query = `
      INSERT INTO system_settings (key, value, description, updated_at)
      VALUES ('knowledge_base_last_sync', $1, 'Last knowledge base synchronization time', NOW())
      ON CONFLICT (key) DO UPDATE SET
        value = EXCLUDED.value,
        updated_at = NOW()
    `;

    await this.db.query(query, [`"${new Date().toISOString()}"`]);
  }

  /**
   * ナレッジベース統計情報を取得
   */
  async getKnowledgeBaseStats(): Promise<{
    total_articles: number;
    categories_count: number;
    last_sync: string | null;
    sync_status: 'healthy' | 'warning' | 'error';
  }> {
    try {
      // 統計情報を並行取得
      const [totalResponse, categoriesResponse, lastSyncResponse] = await Promise.all([
        this.mcpGateway.executeRequest(this.CONNECTION_ID, {
          method: 'GET',
          resource: '/stats/articles-count'
        }),
        this.mcpGateway.executeRequest(this.CONNECTION_ID, {
          method: 'GET',
          resource: '/stats/categories-count'
        }),
        this.getLastSyncTime()
      ]);

      const totalArticles = totalResponse.success ? totalResponse.data?.count || 0 : 0;
      const categoriesCount = categoriesResponse.success ? categoriesResponse.data?.count || 0 : 0;

      // 同期ステータスの判定
      let syncStatus: 'healthy' | 'warning' | 'error' = 'healthy';
      if (!lastSyncResponse) {
        syncStatus = 'error';
      } else {
        const lastSyncDate = new Date(lastSyncResponse);
        const hoursSinceSync = (Date.now() - lastSyncDate.getTime()) / (1000 * 60 * 60);
        
        if (hoursSinceSync > 48) {
          syncStatus = 'error';
        } else if (hoursSinceSync > 24) {
          syncStatus = 'warning';
        }
      }

      return {
        total_articles: totalArticles,
        categories_count: categoriesCount,
        last_sync: lastSyncResponse,
        sync_status: syncStatus
      };

    } catch (error) {
      this.logger.error('Failed to get knowledge base stats', { error });
      return {
        total_articles: 0,
        categories_count: 0,
        last_sync: null,
        sync_status: 'error'
      };
    }
  }

  /**
   * 最後の同期時刻を取得
   */
  private async getLastSyncTime(): Promise<string | null> {
    const query = `SELECT value FROM system_settings WHERE key = 'knowledge_base_last_sync'`;
    const result = await this.db.query(query);
    
    if (result.rows.length > 0) {
      return JSON.parse(result.rows[0].value);
    }
    
    return null;
  }

  /**
   * ナレッジベース接続のヘルスチェック
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.mcpGateway.executeRequest(
        this.CONNECTION_ID,
        {
          method: 'GET',
          resource: '/health',
          timeout: 5000
        }
      );

      return response.success;

    } catch (error) {
      this.logger.error('Knowledge base health check failed', { error });
      return false;
    }
  }
}