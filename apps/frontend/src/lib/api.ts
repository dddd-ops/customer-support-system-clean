// ============================================
// API Client - バックエンドAPI通信設定
// ============================================

import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import type { 
  LoginRequest, 
  LoginResponse, 
  User, 
  Ticket, 
  TicketListQuery,
  CreateTicketRequest,
  UpdateTicketRequest,
  DashboardStats,
  APIResponse,
  APIError 
} from '@customer-support/types';

// -----------------------------------------
// API設定
// -----------------------------------------

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
const API_TIMEOUT = 10000; // 10秒

// Axios インスタンス作成
const apiClient: AxiosInstance = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// -----------------------------------------
// リクエストインターセプター（認証ヘッダー自動追加）
// -----------------------------------------

apiClient.interceptors.request.use(
  (config) => {
    // JWTトークンを自動的にヘッダーに追加
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('auth_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    
    // リクエストログ（開発環境のみ）
    if (process.env.NODE_ENV === 'development') {
      console.log(`[API Request] ${config.method?.toUpperCase()} ${config.url}`, {
        params: config.params,
        data: config.data,
      });
    }
    
    return config;
  },
  (error) => {
    console.error('[API Request Error]', error);
    return Promise.reject(error);
  }
);

// -----------------------------------------
// レスポンスインターセプター（エラーハンドリング）
// -----------------------------------------

apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    // レスポンスログ（開発環境のみ）
    if (process.env.NODE_ENV === 'development') {
      console.log(`[API Response] ${response.status}`, response.data);
    }
    
    return response;
  },
  (error: AxiosError) => {
    console.error('[API Response Error]', error);
    
    // 認証エラー（401）の場合、ログアウト処理
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
        
        // ログインページにリダイレクト（ページ内でのエラーの場合）
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    
    // エラーレスポンスの正規化
    const apiError: APIError = {
      status: error.response?.status || 500,
      message: error.response?.data?.message || error.message || 'Unknown error occurred',
      code: error.response?.data?.code || 'UNKNOWN_ERROR',
      details: error.response?.data?.details || {},
    };
    
    return Promise.reject(apiError);
  }
);

// -----------------------------------------
// 型安全なAPIレスポンス処理
// -----------------------------------------

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await apiClient.request<APIResponse<T>>(config);
    return response.data.data;
  } catch (error) {
    throw error;
  }
}

// -----------------------------------------
// 認証API
// -----------------------------------------

export const authAPI = {
  // ログイン
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await apiClient.post<APIResponse<LoginResponse>>('/auth/login', credentials);
    
    // トークンをローカルストレージに保存
    if (typeof window !== 'undefined') {
      const { access_token, refresh_token, user } = response.data.data;
      localStorage.setItem('auth_token', access_token);
      localStorage.setItem('refresh_token', refresh_token);
      localStorage.setItem('user', JSON.stringify(user));
    }
    
    return response.data.data;
  },

  // ログアウト
  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      // 常にローカルストレージをクリア
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
      }
    }
  },

  // トークン更新
  async refreshToken(): Promise<LoginResponse> {
    const refreshToken = typeof window !== 'undefined' 
      ? localStorage.getItem('refresh_token') 
      : null;
    
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await apiClient.post<APIResponse<LoginResponse>>('/auth/refresh', {
      refresh_token: refreshToken,
    });

    // 新しいトークンを保存
    if (typeof window !== 'undefined') {
      const { access_token, refresh_token: newRefreshToken, user } = response.data.data;
      localStorage.setItem('auth_token', access_token);
      localStorage.setItem('refresh_token', newRefreshToken);
      localStorage.setItem('user', JSON.stringify(user));
    }

    return response.data.data;
  },

  // 現在のユーザー情報取得
  async getCurrentUser(): Promise<User> {
    return request<User>({
      method: 'GET',
      url: '/auth/me',
    });
  },
};

// -----------------------------------------
// チケットAPI
// -----------------------------------------

export const ticketsAPI = {
  // チケット一覧取得
  async getTickets(query?: TicketListQuery): Promise<{ items: Ticket[]; total: number; page: number }> {
    return request({
      method: 'GET',
      url: '/tickets',
      params: query,
    });
  },

  // チケット詳細取得
  async getTicketById(id: number): Promise<Ticket> {
    return request<Ticket>({
      method: 'GET',
      url: `/tickets/${id}`,
    });
  },

  // チケット作成
  async createTicket(data: CreateTicketRequest): Promise<Ticket> {
    return request<Ticket>({
      method: 'POST',
      url: '/tickets',
      data,
    });
  },

  // チケット更新
  async updateTicket(id: number, data: UpdateTicketRequest): Promise<Ticket> {
    return request<Ticket>({
      method: 'PUT',
      url: `/tickets/${id}`,
      data,
    });
  },

  // チケット削除
  async deleteTicket(id: number): Promise<void> {
    return request<void>({
      method: 'DELETE',
      url: `/tickets/${id}`,
    });
  },
};

// -----------------------------------------
// ダッシュボードAPI
// -----------------------------------------

export const dashboardAPI = {
  // ダッシュボード統計取得
  async getStats(): Promise<DashboardStats> {
    return request<DashboardStats>({
      method: 'GET',
      url: '/dashboard/stats',
    });
  },
};

// -----------------------------------------
// AI分析API（モック対応）
// -----------------------------------------

export const aiAPI = {
  // AI分析実行（モック実装）
  async analyzeTicket(ticketId: number): Promise<any> {
    // OpenAI APIキーが設定されている場合は実際のAPI呼び出し
    if (process.env.NEXT_PUBLIC_OPENAI_API_KEY) {
      return request({
        method: 'POST',
        url: `/ai/analyze-ticket`,
        data: { ticket_id: ticketId },
      });
    }
    
    // モック実装：ダミーデータを返す
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          classification: {
            category: "技術的問題",
            confidence: 0.85,
            reasoning: "システム障害に関連するキーワードが検出されました"
          },
          sentiment: {
            score: -0.3,
            label: "frustrated",
            reasoning: "ユーザーの不満を示す表現が含まれています"
          },
          urgency: {
            level: "medium",
            score: 0.6,
            reasoning: "通常の技術問い合わせ、即座の対応は不要"
          },
          suggested_response: "お問い合わせありがとうございます。技術的な問題について確認いたします...",
        });
      }, 1500); // 実際のAI処理を模擬した遅延
    });
  },
};

// -----------------------------------------
// MCP統合API（モック対応）
// -----------------------------------------

export const mcpAPI = {
  // MCP統計取得（モック実装）
  async getStats(): Promise<any> {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          connections: {
            crm: { status: 'connected', last_sync: '2024-09-28T10:30:00Z' },
            billing: { status: 'connected', last_sync: '2024-09-28T10:25:00Z' },
            knowledge: { status: 'connected', last_sync: '2024-09-28T10:35:00Z' },
          },
          metrics: {
            total_synced_customers: 1250,
            total_knowledge_articles: 450,
            sync_success_rate: 0.987,
          }
        });
      }, 800);
    });
  },
};

// -----------------------------------------
// デフォルトエクスポート
// -----------------------------------------

export default apiClient;