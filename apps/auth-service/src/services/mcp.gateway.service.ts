// ============================================
// MCP Gateway Service - 外部システム連携統一インターフェース
// ============================================

import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { Logger } from '../utils/logger';
import { RedisService } from './redis.service';

export interface MCPConnection {
  id: string;
  name: string;
  endpoint: string;
  authentication: {
    type: 'oauth2' | 'api_key' | 'basic';
    credentials: Record<string, string>;
  };
  rate_limit: {
    requests_per_minute: number;
    requests_per_hour: number;
  };
  timeout_ms: number;
  retry_config: {
    max_attempts: number;
    backoff_factor: number;
  };
}

export interface MCPRequest {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  resource: string;
  parameters?: Record<string, any>;
  headers?: Record<string, string>;
  timeout?: number;
}

export interface MCPResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  metadata: {
    connection_id: string;
    response_time_ms: number;
    cached: boolean;
    timestamp: string;
  };
}

export class MCPGatewayService {
  private connections: Map<string, MCPConnection> = new Map();
  private httpClients: Map<string, AxiosInstance> = new Map();
  private logger: Logger;
  private redis: RedisService;

  // レート制限管理
  private rateLimitCounters: Map<string, { count: number; resetTime: number }> = new Map();

  constructor() {
    this.logger = new Logger('MCPGateway');
    this.redis = RedisService.getInstance();
    
    this.initializeConnections();
  }

  /**
   * MCP接続設定の初期化
   */
  private initializeConnections(): void {
    // CRM接続設定
    this.registerConnection({
      id: 'crm_system',
      name: 'Customer CRM',
      endpoint: process.env.CRM_MCP_ENDPOINT || 'https://api.crm-system.com/v1',
      authentication: {
        type: 'oauth2',
        credentials: {
          client_id: process.env.CRM_CLIENT_ID || '',
          client_secret: process.env.CRM_CLIENT_SECRET || '',
          token_url: process.env.CRM_TOKEN_URL || ''
        }
      },
      rate_limit: {
        requests_per_minute: 100,
        requests_per_hour: 5000
      },
      timeout_ms: 10000,
      retry_config: {
        max_attempts: 3,
        backoff_factor: 2
      }
    });

    // 請求システム接続設定
    this.registerConnection({
      id: 'billing_system',
      name: 'Billing System',
      endpoint: process.env.BILLING_MCP_ENDPOINT || 'https://api.billing-system.com/v1',
      authentication: {
        type: 'api_key',
        credentials: {
          api_key: process.env.BILLING_API_KEY || ''
        }
      },
      rate_limit: {
        requests_per_minute: 50,
        requests_per_hour: 2000
      },
      timeout_ms: 15000,
      retry_config: {
        max_attempts: 3,
        backoff_factor: 2
      }
    });

    // ナレッジベース接続設定
    this.registerConnection({
      id: 'knowledge_base',
      name: 'External Knowledge Base',
      endpoint: process.env.KNOWLEDGE_MCP_ENDPOINT || 'https://api.knowledge-base.com/v1',
      authentication: {
        type: 'api_key',
        credentials: {
          api_token: process.env.KNOWLEDGE_API_TOKEN || ''
        }
      },
      rate_limit: {
        requests_per_minute: 200,
        requests_per_hour: 10000
      },
      timeout_ms: 8000,
      retry_config: {
        max_attempts: 2,
        backoff_factor: 1.5
      }
    });

    this.logger.info('MCP connections initialized', {
      connection_count: this.connections.size
    });
  }

  /**
   * MCP接続の登録
   */
  registerConnection(connection: MCPConnection): void {
    this.connections.set(connection.id, connection);
    
    // HTTP クライアントの作成
    const httpClient = axios.create({
      baseURL: connection.endpoint,
      timeout: connection.timeout_ms,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'CustomerSupportSystem/1.0',
        'X-Client-Version': '1.0.0'
      }
    });

    // リクエストインターセプター（認証設定）
    httpClient.interceptors.request.use(async (config) => {
      const auth = await this.getAuthHeaders(connection);
      config.headers = { ...config.headers, ...auth };
      return config;
    });

    // レスポンスインターセプター（エラーハンドリング）
    httpClient.interceptors.response.use(
      (response) => response,
      (error) => {
        this.logger.warn('MCP request failed', {
          connection_id: connection.id,
          error: error.message,
          status: error.response?.status
        });
        return Promise.reject(error);
      }
    );

    this.httpClients.set(connection.id, httpClient);

    this.logger.info('MCP connection registered', {
      connection_id: connection.id,
      endpoint: connection.endpoint
    });
  }

  /**
   * MCP リクエスト実行
   */
  async executeRequest<T = any>(
    connectionId: string, 
    request: MCPRequest
  ): Promise<MCPResponse<T>> {
    const startTime = Date.now();

    try {
      // 接続確認
      const connection = this.connections.get(connectionId);
      if (!connection) {
        throw new Error(`MCP connection '${connectionId}' not found`);
      }

      // レート制限チェック
      await this.checkRateLimit(connectionId, connection);

      // キャッシュ確認
      const cachedResponse = await this.getCachedResponse<T>(connectionId, request);
      if (cachedResponse) {
        return cachedResponse;
      }

      // HTTP リクエスト実行
      const httpClient = this.httpClients.get(connectionId)!;
      const response = await this.executeHttpRequest(httpClient, request, connection);

      const mcpResponse: MCPResponse<T> = {
        success: true,
        data: response.data,
        metadata: {
          connection_id: connectionId,
          response_time_ms: Date.now() - startTime,
          cached: false,
          timestamp: new Date().toISOString()
        }
      };

      // レスポンスキャッシュ
      await this.cacheResponse(connectionId, request, mcpResponse);

      // レート制限カウンター更新
      this.updateRateLimitCounter(connectionId);

      this.logger.info('MCP request successful', {
        connection_id: connectionId,
        resource: request.resource,
        response_time_ms: mcpResponse.metadata.response_time_ms
      });

      return mcpResponse;

    } catch (error) {
      const mcpResponse: MCPResponse<T> = {
        success: false,
        error: {
          code: error.code || 'MCP_REQUEST_FAILED',
          message: error.message,
          details: {
            status: error.response?.status,
            data: error.response?.data
          }
        },
        metadata: {
          connection_id: connectionId,
          response_time_ms: Date.now() - startTime,
          cached: false,
          timestamp: new Date().toISOString()
        }
      };

      this.logger.error('MCP request failed', {
        connection_id: connectionId,
        resource: request.resource,
        error: error.message,
        response_time_ms: mcpResponse.metadata.response_time_ms
      });

      return mcpResponse;
    }
  }

  /**
   * 認証ヘッダーの取得
   */
  private async getAuthHeaders(connection: MCPConnection): Promise<Record<string, string>> {
    const { authentication } = connection;

    switch (authentication.type) {
      case 'api_key':
        if (authentication.credentials.api_key) {
          return { 'Authorization': `Bearer ${authentication.credentials.api_key}` };
        }
        if (authentication.credentials.api_token) {
          return { 'X-API-Token': authentication.credentials.api_token };
        }
        break;

      case 'oauth2':
        const accessToken = await this.getOAuth2Token(connection);
        return { 'Authorization': `Bearer ${accessToken}` };

      case 'basic':
        const credentials = Buffer.from(
          `${authentication.credentials.username}:${authentication.credentials.password}`
        ).toString('base64');
        return { 'Authorization': `Basic ${credentials}` };
    }

    return {};
  }

  /**
   * OAuth2 トークン取得
   */
  private async getOAuth2Token(connection: MCPConnection): Promise<string> {
    const cacheKey = `oauth_token:${connection.id}`;
    
    // キャッシュからトークン取得
    const cachedToken = await this.redis.get(cacheKey);
    if (cachedToken) {
      return cachedToken;
    }

    // 新しいトークン取得
    const { credentials } = connection.authentication;
    const tokenResponse = await axios.post(credentials.token_url, {
      grant_type: 'client_credentials',
      client_id: credentials.client_id,
      client_secret: credentials.client_secret
    });

    const accessToken = tokenResponse.data.access_token;
    const expiresIn = tokenResponse.data.expires_in || 3600;

    // トークンをキャッシュ（有効期限の90%でキャッシュ）
    await this.redis.setex(cacheKey, Math.floor(expiresIn * 0.9), accessToken);

    return accessToken;
  }

  /**
   * レート制限チェック
   */
  private async checkRateLimit(connectionId: string, connection: MCPConnection): Promise<void> {
    const counter = this.rateLimitCounters.get(connectionId) || { count: 0, resetTime: Date.now() + 60000 };
    
    // カウンターリセット判定
    if (Date.now() > counter.resetTime) {
      counter.count = 0;
      counter.resetTime = Date.now() + 60000; // 1分後
    }

    // レート制限チェック
    if (counter.count >= connection.rate_limit.requests_per_minute) {
      const waitTime = counter.resetTime - Date.now();
      throw new Error(`Rate limit exceeded. Wait ${waitTime}ms before next request.`);
    }

    this.rateLimitCounters.set(connectionId, counter);
  }

  /**
   * レート制限カウンター更新
   */
  private updateRateLimitCounter(connectionId: string): void {
    const counter = this.rateLimitCounters.get(connectionId);
    if (counter) {
      counter.count++;
    }
  }

  /**
   * HTTP リクエスト実行（リトライ付き）
   */
  private async executeHttpRequest(
    httpClient: AxiosInstance, 
    request: MCPRequest, 
    connection: MCPConnection
  ): Promise<any> {
    const { retry_config } = connection;
    let lastError: any;

    for (let attempt = 1; attempt <= retry_config.max_attempts; attempt++) {
      try {
        const config: AxiosRequestConfig = {
          method: request.method,
          url: request.resource,
          params: request.method === 'GET' ? request.parameters : undefined,
          data: request.method !== 'GET' ? request.parameters : undefined,
          headers: request.headers,
          timeout: request.timeout || connection.timeout_ms
        };

        return await httpClient.request(config);

      } catch (error) {
        lastError = error;

        if (attempt < retry_config.max_attempts) {
          const delay = Math.pow(retry_config.backoff_factor, attempt - 1) * 1000;
          await new Promise(resolve => setTimeout(resolve, delay));
          
          this.logger.warn('MCP request retry', {
            connection_id: connection.id,
            attempt,
            delay_ms: delay,
            error: error.message
          });
        }
      }
    }

    throw lastError;
  }

  /**
   * レスポンスキャッシュの取得
   */
  private async getCachedResponse<T>(
    connectionId: string, 
    request: MCPRequest
  ): Promise<MCPResponse<T> | null> {
    if (request.method !== 'GET') {
      return null; // GETリクエストのみキャッシュ
    }

    const cacheKey = `mcp_cache:${connectionId}:${JSON.stringify(request)}`;
    const cached = await this.redis.get(cacheKey);
    
    if (cached) {
      const response = JSON.parse(cached);
      response.metadata.cached = true;
      return response;
    }

    return null;
  }

  /**
   * レスポンスキャッシュの保存
   */
  private async cacheResponse<T>(
    connectionId: string, 
    request: MCPRequest, 
    response: MCPResponse<T>
  ): Promise<void> {
    if (request.method !== 'GET' || !response.success) {
      return;
    }

    const cacheKey = `mcp_cache:${connectionId}:${JSON.stringify(request)}`;
    const cacheTTL = 300; // 5分間キャッシュ

    await this.redis.setex(cacheKey, cacheTTL, JSON.stringify(response));
  }

  /**
   * 接続ヘルスチェック
   */
  async healthCheck(): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};

    for (const [connectionId, connection] of this.connections.entries()) {
      try {
        const response = await this.executeRequest(connectionId, {
          method: 'GET',
          resource: '/health',
          timeout: 5000
        });
        results[connectionId] = response.success;
      } catch (error) {
        results[connectionId] = false;
      }
    }

    return results;
  }

  /**
   * 接続統計情報取得
   */
  getConnectionStats(): Record<string, any> {
    const stats: Record<string, any> = {};

    for (const [connectionId, connection] of this.connections.entries()) {
      const counter = this.rateLimitCounters.get(connectionId);
      stats[connectionId] = {
        name: connection.name,
        endpoint: connection.endpoint,
        rate_limit: connection.rate_limit,
        current_requests: counter?.count || 0,
        reset_time: counter?.resetTime || null
      };
    }

    return stats;
  }
}