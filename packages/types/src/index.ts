// ============================================
// Customer Support System - 共通型定義
// ============================================
// フロントエンド・バックエンド間で共有する型定義

// -----------------------------------------
// 基本型・ENUM
// -----------------------------------------

export type UserRole = 'customer' | 'agent' | 'admin';
export type SubscriptionPlan = 'basic' | 'premium' | 'enterprise';
export type TicketStatus = 'open' | 'in_progress' | 'pending_customer' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type ResponseType = 'human' | 'ai_auto' | 'ai_assisted';

// -----------------------------------------
// 企業・ユーザー関連型
// -----------------------------------------

export interface Company {
  id: number;
  name: string;
  domain: string;
  subscription_plan: SubscriptionPlan;
  max_users: number;
  settings: Record<string, any>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  first_name?: string;
  last_name?: string;
  avatar_url?: string;
  phone?: string;
}

export interface UserPreferences {
  notifications: {
    email: boolean;
    in_app: boolean;
    slack: boolean;
  };
  theme: 'light' | 'dark' | 'auto';
  language: string;
}

export interface User {
  id: number;
  uuid: string;
  email: string;
  role: UserRole;
  company_id?: number;
  profile: UserProfile;
  preferences: UserPreferences;
  timezone: string;
  language: string;
  is_active: boolean;
  email_verified_at?: string;
  last_login_at?: string;
  failed_login_attempts: number;
  locked_until?: string;
  created_at: string;
  updated_at: string;
  
  // リレーション
  company?: Company;
}

export interface UserSession {
  id: number;
  user_id: number;
  session_token: string;
  refresh_token: string;
  device_info: {
    device_type?: string;
    os?: string;
    browser?: string;
    ip_address?: string;
    user_agent?: string;
  };
  ip_address?: string;
  user_agent?: string;
  expires_at: string;
  last_activity: string;
  created_at: string;
}

// -----------------------------------------
// カテゴリ関連型
// -----------------------------------------

export interface Category {
  id: number;
  name: string;
  description?: string;
  parent_id?: number;
  color: string;
  icon?: string;
  ai_keywords: string[];
  auto_assign_rules: {
    conditions: any[];
    assigned_agent_id?: number;
    priority?: TicketPriority;
  };
  sla_hours: number;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  
  // リレーション
  parent?: Category;
  children?: Category[];
}

// -----------------------------------------
// チケット関連型
// -----------------------------------------

export interface AIClassification {
  category?: string;
  confidence?: number;
  reasoning?: string;
  model_version?: string;
}

export interface TicketMetadata {
  customer_tier: 'basic' | 'premium' | 'enterprise';
  business_impact: 'low' | 'medium' | 'high' | 'critical';
  escalation_history: Array<{
    timestamp: string;
    from_agent_id?: number;
    to_agent_id?: number;
    reason: string;
  }>;
}

export interface Ticket {
  id: number;
  uuid: string;
  ticket_number: string;
  title: string;
  content: string;
  status: TicketStatus;
  priority: TicketPriority;
  category_id?: number;
  subcategory_id?: number;
  user_id: number;
  assigned_to?: number;
  company_id?: number;
  
  // AI関連
  ai_classification: AIClassification;
  ai_confidence?: number;
  ai_processing_status: string;
  ai_last_processed_at?: string;
  ai_model_version?: string;
  
  // メタデータ
  metadata: TicketMetadata;
  tags: string[];
  source: string;
  channel?: string;
  
  // SLA関連
  sla_due_at?: string;
  first_response_at?: string;
  resolution_time_minutes?: number;
  
  // 顧客満足度
  satisfaction_score?: number;
  satisfaction_comment?: string;
  satisfaction_submitted_at?: string;
  
  // 監査フィールド
  created_at: string;
  updated_at: string;
  resolved_at?: string;
  closed_at?: string;
  
  // リレーション
  user?: User;
  assigned_agent?: User;
  category?: Category;
  subcategory?: Category;
  company?: Company;
  responses?: TicketResponse[];
  attachments?: TicketAttachment[];
  audit_logs?: TicketAuditLog[];
}

export interface TicketListItem {
  id: number;
  uuid: string;
  ticket_number: string;
  title: string;
  status: TicketStatus;
  priority: TicketPriority;
  category?: {
    id: number;
    name: string;
    color: string;
  };
  user: {
    id: number;
    name: string;
    email: string;
    company_name?: string;
  };
  assigned_agent?: {
    id: number;
    name: string;
    avatar_url?: string;
  };
  response_count: number;
  last_response_at?: string;
  sla_due_at?: string;
  sla_status: 'on_time' | 'at_risk' | 'overdue';
  created_at: string;
  updated_at: string;
}

// -----------------------------------------
// 返信関連型
// -----------------------------------------

export interface AISources {
  knowledge_articles: Array<{
    id: number;
    title: string;
    relevance_score: number;
  }>;
  similar_tickets: Array<{
    id: number;
    ticket_number: string;
    relevance_score: number;
  }>;
  reasoning?: string;
}

export interface TicketResponse {
  id: number;
  uuid: string;
  ticket_id: number;
  parent_id?: number;
  content: string;
  content_type: 'text' | 'html' | 'markdown';
  type: ResponseType;
  
  // AI関連
  ai_model?: string;
  ai_confidence?: number;
  ai_prompt_tokens?: number;
  ai_completion_tokens?: number;
  ai_processing_time_ms?: number;
  quality_score?: number;
  ai_sources: AISources;
  
  // 作成者情報
  created_by?: number;
  created_by_type: 'human' | 'ai' | 'system';
  
  // メタデータ
  is_internal: boolean;
  is_solution: boolean;
  metadata: Record<string, any>;
  
  created_at: string;
  updated_at: string;
  
  // リレーション
  created_by_user?: User;
  attachments?: TicketAttachment[];
  children?: TicketResponse[];
}

// -----------------------------------------
// 添付ファイル関連型
// -----------------------------------------

export interface TicketAttachment {
  id: number;
  uuid: string;
  ticket_id?: number;
  response_id?: number;
  filename: string;
  original_filename: string;
  file_path: string;
  file_size_bytes: number;
  mime_type: string;
  checksum?: string;
  is_scanned: boolean;
  scan_result: {
    clean?: boolean;
    threats: string[];
    scanned_at?: string;
  };
  uploaded_by: number;
  created_at: string;
  
  // リレーション
  uploaded_by_user?: User;
}

// -----------------------------------------
// 監査・ログ関連型
// -----------------------------------------

export interface TicketAuditLog {
  id: number;
  ticket_id: number;
  user_id?: number;
  action: string;
  field_name?: string;
  old_value?: string;
  new_value?: string;
  metadata: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
  
  // リレーション
  user?: User;
}

// -----------------------------------------
// AI・ナレッジベース関連型
// -----------------------------------------

export interface KnowledgeArticle {
  id: number;
  uuid: string;
  title: string;
  content: string;
  summary?: string;
  category_id?: number;
  tags: string[];
  ai_embeddings?: number[]; // Vector embedding
  keywords: string[];
  search_boost: number;
  
  // 統計
  view_count: number;
  usefulness_votes_up: number;
  usefulness_votes_down: number;
  usefulness_score: number;
  usage_in_responses: number;
  
  // 管理
  status: 'draft' | 'published' | 'archived';
  publish_at?: string;
  created_by: number;
  updated_by?: number;
  reviewed_by?: number;
  reviewed_at?: string;
  
  created_at: string;
  updated_at: string;
  
  // リレーション
  category?: Category;
  created_by_user?: User;
}

export interface AIProcessingJob {
  id: number;
  uuid: string;
  job_type: 'classify' | 'generate_response' | 'analyze_sentiment' | 'similarity_search';
  entity_type: 'ticket' | 'response';
  entity_id: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  priority: number;
  
  // AI設定
  ai_model: string;
  ai_parameters: Record<string, any>;
  
  // 結果
  result?: Record<string, any>;
  confidence?: number;
  processing_time_ms?: number;
  token_usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  
  // エラー情報
  error_message?: string;
  error_details?: Record<string, any>;
  retry_count: number;
  max_retries: number;
  
  // スケジュール
  scheduled_at: string;
  started_at?: string;
  completed_at?: string;
  
  created_at: string;
  updated_at: string;
}

export interface AIFeedback {
  id: number;
  ticket_id?: number;
  response_id?: number;
  feedback_type: 'accuracy' | 'helpfulness' | 'tone';
  rating: number; // 1-5
  comment?: string;
  provided_by: number;
  ai_model?: string;
  ai_confidence?: number;
  created_at: string;
  
  // リレーション
  provided_by_user?: User;
}

// -----------------------------------------
// API関連型
// -----------------------------------------

export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
  metadata?: {
    pagination?: PaginationMeta;
    timestamp: string;
    version: string;
    request_id?: string;
  };
}

export interface PaginationMeta {
  current_page: number;
  per_page: number;
  total: number;
  total_pages: number;
  has_next_page: boolean;
  has_prev_page: boolean;
}

export interface ListQuery {
  page?: number;
  per_page?: number;
  search?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface TicketListQuery extends ListQuery {
  status?: TicketStatus[];
  priority?: TicketPriority[];
  category_id?: number[];
  assigned_to?: number[];
  created_from?: string;
  created_to?: string;
  include_resolved?: boolean;
}

// -----------------------------------------
// 認証関連型
// -----------------------------------------

export interface LoginRequest {
  email: string;
  password: string;
  remember_me?: boolean;
  device_info?: {
    device_type: 'desktop' | 'mobile' | 'tablet';
    os: string;
    browser: string;
  };
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  user: User;
  permissions: string[];
  expires_in: number;
  session_id: string;
}

export interface TokenPayload {
  sub: string; // user id
  email: string;
  role: UserRole;
  permissions: string[];
  company_id?: number;
  session_id: string;
  iss: string;
  aud: string;
  exp: number;
  iat: number;
  jti: string;
}

// -----------------------------------------
// フォーム関連型
// -----------------------------------------

export interface CreateTicketRequest {
  title: string;
  content: string;
  category_id?: number;
  priority?: TicketPriority;
  tags?: string[];
  attachments?: Array<{
    filename: string;
    content_type: string;
    size: number;
    data: string; // Base64
  }>;
  metadata?: Partial<TicketMetadata>;
}

export interface UpdateTicketRequest {
  title?: string;
  content?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  assigned_to?: number | null;
  category_id?: number;
  tags?: string[];
}

export interface CreateResponseRequest {
  content: string;
  content_type?: 'text' | 'html' | 'markdown';
  is_internal?: boolean;
  is_solution?: boolean;
  parent_id?: number;
  attachments?: Array<{
    filename: string;
    content_type: string;
    size: number;
    data: string; // Base64
  }>;
}

// -----------------------------------------
// AI分析関連型
// -----------------------------------------

export interface AIAnalysisRequest {
  ticket_id: number;
  analysis_types: Array<'classification' | 'sentiment' | 'urgency' | 'similar_tickets'>;
  force_reanalysis?: boolean;
  ai_model?: string;
}

export interface ClassificationResult {
  category: {
    id: number;
    name: string;
    confidence: number;
  };
  subcategory?: {
    id: number;
    name: string;
    confidence: number;
  };
  reasoning: string;
  alternative_categories: Array<{
    id: number;
    name: string;
    confidence: number;
  }>;
}

export interface SentimentAnalysis {
  overall_score: number; // -1.0 to 1.0
  overall_label: 'very_negative' | 'negative' | 'neutral' | 'positive' | 'very_positive';
  specific_emotions: Array<{
    emotion: string;
    intensity: number;
    evidence: string;
  }>;
  urgency_indicators: string[];
  customer_experience_level: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  recommended_tone: 'empathetic' | 'professional' | 'technical' | 'apologetic' | 'reassuring';
  confidence: number;
}

export interface UrgencyAssessment {
  score: number; // 0.0 to 1.0
  level: 'low' | 'medium' | 'high' | 'critical';
  indicators: Array<{
    type: string;
    evidence: string;
    weight: number;
  }>;
  recommended_priority: TicketPriority;
}

export interface SimilarTicket {
  ticket_id: number;
  ticket_number: string;
  title: string;
  similarity_score: number;
  resolution_method: string;
  resolution_time_hours: number;
}

export interface AIAnalysisResult {
  job_id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress_percentage: number;
  results?: {
    classification?: ClassificationResult;
    sentiment?: SentimentAnalysis;
    urgency?: UrgencyAssessment;
    similar_tickets?: SimilarTicket[];
  };
  processing_stats: {
    started_at: string;
    completed_at?: string;
    processing_time_ms?: number;
    ai_model_used: string;
    tokens_used: {
      prompt: number;
      completion: number;
      total: number;
    };
  };
  error?: {
    code: string;
    message: string;
    details: Record<string, any>;
  };
}

// -----------------------------------------
// ダッシュボード・統計関連型
// -----------------------------------------

export interface DashboardStats {
  new_tickets_count: number;
  new_tickets_change: number;
  avg_resolution_time: number; // minutes
  resolution_time_change: number;
  avg_satisfaction: number;
  satisfaction_change: number;
  ai_automation_rate: number;
  automation_rate_change: number;
  
  ticket_trends: Array<{
    date: string;
    created: number;
    resolved: number;
  }>;
  
  category_distribution: Array<{
    name: string;
    value: number;
    color: string;
  }>;
  
  urgent_tickets: Array<{
    id: number;
    ticket_number: string;
    title: string;
    customer_name: string;
    created_at: string;
    sla_breach_in_minutes: number;
  }>;
  
  recent_ai_processes: Array<{
    id: number;
    type: string;
    ticket_number: string;
    status: string;
    confidence?: number;
    created_at: string;
  }>;
}

// -----------------------------------------
// 検索・フィルター関連型
// -----------------------------------------

export interface SearchFilters {
  query?: string;
  status?: TicketStatus[];
  priority?: TicketPriority[];
  category_ids?: number[];
  assigned_to?: number[];
  date_range?: {
    from: string;
    to: string;
  };
  tags?: string[];
}

export interface SearchResult<T> {
  items: T[];
  total: number;
  facets: {
    status: Record<TicketStatus, number>;
    priority: Record<TicketPriority, number>;
    categories: Record<string, number>;
  };
  suggestions: string[];
}

// -----------------------------------------
// エクスポート（型再エクスポート）
// -----------------------------------------

// すべての型定義は上記で定義済み
// 個別ファイルからの再エクスポートは不要