-- ============================================
-- Customer Support System Database Schema
-- ============================================
-- PostgreSQL 15+ 対応
-- 作成日: 2024-09-28
-- バージョン: 1.0

-- -----------------------------------------
-- 拡張機能の有効化
-- -----------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA public;

-- -----------------------------------------
-- ENUM型の定義
-- -----------------------------------------

-- ユーザーロール
CREATE TYPE user_role_enum AS ENUM (
  'customer',    -- 顧客
  'agent',       -- サポート担当者
  'admin'        -- 管理者
);

-- サブスクリプションプラン
CREATE TYPE subscription_plan_enum AS ENUM (
  'basic',       -- 基本プラン
  'premium',     -- プレミアムプラン
  'enterprise'   -- エンタープライズプラン
);

-- チケットステータス
CREATE TYPE ticket_status_enum AS ENUM (
  'open',             -- オープン（新規）
  'in_progress',      -- 対応中
  'pending_customer', -- 顧客返答待ち
  'resolved',         -- 解決済み
  'closed'            -- クローズ
);

-- チケット優先度
CREATE TYPE ticket_priority_enum AS ENUM (
  'low',      -- 低
  'medium',   -- 中
  'high',     -- 高
  'urgent'    -- 緊急
);

-- 返信タイプ
CREATE TYPE response_type_enum AS ENUM (
  'human',       -- 人間による返信
  'ai_auto',     -- AI自動返信
  'ai_assisted'  -- AIアシスト返信
);

-- -----------------------------------------
-- シーケンスの作成
-- -----------------------------------------
CREATE SEQUENCE ticket_number_seq START 1;

-- -----------------------------------------
-- 基盤テーブル群
-- -----------------------------------------

-- 企業マスタテーブル
CREATE TABLE companies (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  domain VARCHAR(100) UNIQUE NOT NULL,
  subscription_plan subscription_plan_enum DEFAULT 'basic',
  max_users INTEGER DEFAULT 10,
  settings JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ユーザーテーブル
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT uuid_generate_v4() UNIQUE,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255),
  role user_role_enum NOT NULL DEFAULT 'customer',
  company_id INTEGER REFERENCES companies(id),
  
  -- プロフィール情報
  profile JSONB DEFAULT '{
    "first_name": null,
    "last_name": null,
    "avatar_url": null,
    "phone": null
  }'::jsonb,
  
  -- 設定・環境設定
  preferences JSONB DEFAULT '{
    "notifications": {
      "email": true,
      "in_app": true,
      "slack": false
    },
    "theme": "light",
    "language": "en"
  }'::jsonb,
  
  timezone VARCHAR(50) DEFAULT 'UTC',
  language VARCHAR(10) DEFAULT 'en',
  
  -- アカウント状態
  is_active BOOLEAN DEFAULT true,
  email_verified_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  
  -- セキュリティ
  failed_login_attempts INTEGER DEFAULT 0,
  locked_until TIMESTAMPTZ,
  
  -- 監査フィールド
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ -- ソフトデリート
);

-- セッション管理テーブル
CREATE TABLE user_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_token VARCHAR(255) UNIQUE NOT NULL,
  refresh_token VARCHAR(255) UNIQUE,
  
  -- デバイス情報
  device_info JSONB DEFAULT '{
    "device_type": null,
    "os": null,
    "browser": null,
    "ip_address": null,
    "user_agent": null
  }'::jsonb,
  
  ip_address INET,
  user_agent TEXT,
  
  -- セッション管理
  expires_at TIMESTAMPTZ NOT NULL,
  last_activity TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- カテゴリマスタテーブル
CREATE TABLE categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  parent_id INTEGER REFERENCES categories(id),
  
  -- UI表示設定
  color VARCHAR(7) DEFAULT '#6B7280',
  icon VARCHAR(50),
  
  -- AI関連設定
  ai_keywords TEXT[],
  auto_assign_rules JSONB DEFAULT '{
    "conditions": [],
    "assigned_agent_id": null,
    "priority": null
  }'::jsonb,
  
  -- SLA設定
  sla_hours INTEGER DEFAULT 24,
  
  -- 状態管理
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------
-- チケット関連テーブル群
-- -----------------------------------------

-- チケットメインテーブル
CREATE TABLE tickets (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT uuid_generate_v4() UNIQUE,
  ticket_number VARCHAR(20) UNIQUE NOT NULL,
  
  -- 基本情報
  title VARCHAR(500) NOT NULL,
  content TEXT NOT NULL,
  status ticket_status_enum DEFAULT 'open',
  priority ticket_priority_enum DEFAULT 'medium',
  
  -- 分類情報
  category_id INTEGER REFERENCES categories(id),
  subcategory_id INTEGER REFERENCES categories(id),
  
  -- 関係者
  user_id INTEGER NOT NULL REFERENCES users(id),
  assigned_to INTEGER REFERENCES users(id),
  company_id INTEGER REFERENCES companies(id),
  
  -- AI関連フィールド
  ai_classification JSONB DEFAULT '{
    "category": null,
    "confidence": null,
    "reasoning": null,
    "model_version": null
  }'::jsonb,
  ai_confidence DECIMAL(5,4),
  ai_processing_status VARCHAR(50) DEFAULT 'pending',
  ai_last_processed_at TIMESTAMPTZ,
  ai_model_version VARCHAR(50),
  
  -- メタデータ
  metadata JSONB DEFAULT '{
    "customer_tier": "basic",
    "business_impact": "low",
    "escalation_history": []
  }'::jsonb,
  tags TEXT[],
  source VARCHAR(50) DEFAULT 'web', -- web, email, api, chat
  channel VARCHAR(50),
  
  -- SLA関連
  sla_due_at TIMESTAMPTZ,
  first_response_at TIMESTAMPTZ,
  resolution_time_minutes INTEGER,
  
  -- 顧客満足度
  satisfaction_score INTEGER CHECK (satisfaction_score >= 1 AND satisfaction_score <= 5),
  satisfaction_comment TEXT,
  satisfaction_submitted_at TIMESTAMPTZ,
  
  -- 監査フィールド
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ
);

-- 返信・コメントテーブル
CREATE TABLE ticket_responses (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT uuid_generate_v4() UNIQUE,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  parent_id INTEGER REFERENCES ticket_responses(id), -- スレッド対応
  
  -- コンテンツ
  content TEXT NOT NULL,
  content_type VARCHAR(20) DEFAULT 'text', -- text, html, markdown
  type response_type_enum DEFAULT 'human',
  
  -- AI関連
  ai_model VARCHAR(50),
  ai_confidence DECIMAL(5,4),
  ai_prompt_tokens INTEGER,
  ai_completion_tokens INTEGER,
  ai_processing_time_ms INTEGER,
  quality_score DECIMAL(5,4),
  
  -- AI生成の根拠
  ai_sources JSONB DEFAULT '{
    "knowledge_articles": [],
    "similar_tickets": [],
    "reasoning": null
  }'::jsonb,
  
  -- 作成者情報
  created_by INTEGER REFERENCES users(id),
  created_by_type VARCHAR(20) DEFAULT 'human', -- human, ai, system
  
  -- メタデータ
  is_internal BOOLEAN DEFAULT false,
  is_solution BOOLEAN DEFAULT false,
  metadata JSONB DEFAULT '{}',
  
  -- 監査
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- 添付ファイル管理テーブル
CREATE TABLE ticket_attachments (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT uuid_generate_v4() UNIQUE,
  ticket_id INTEGER REFERENCES tickets(id) ON DELETE CASCADE,
  response_id INTEGER REFERENCES ticket_responses(id) ON DELETE CASCADE,
  
  -- ファイル情報
  filename VARCHAR(255) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  checksum VARCHAR(64), -- SHA-256
  
  -- セキュリティ
  is_scanned BOOLEAN DEFAULT false,
  scan_result JSONB DEFAULT '{
    "clean": null,
    "threats": [],
    "scanned_at": null
  }'::jsonb,
  
  uploaded_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- チケット履歴・監査ログテーブル
CREATE TABLE ticket_audit_logs (
  id SERIAL PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id),
  
  -- 変更情報
  action VARCHAR(50) NOT NULL, -- created, updated, assigned, resolved, etc.
  field_name VARCHAR(100),
  old_value TEXT,
  new_value TEXT,
  
  -- メタデータ
  metadata JSONB DEFAULT '{}',
  ip_address INET,
  user_agent TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------
-- AI・ナレッジベース関連テーブル
-- -----------------------------------------

-- ナレッジベース記事テーブル
CREATE TABLE knowledge_articles (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT uuid_generate_v4() UNIQUE,
  title VARCHAR(500) NOT NULL,
  content TEXT NOT NULL,
  summary TEXT,
  category_id INTEGER REFERENCES categories(id),
  tags TEXT[],
  
  -- 検索・AI関連
  ai_embeddings VECTOR(1536), -- OpenAI embeddings
  keywords TEXT[],
  search_boost DECIMAL(3,2) DEFAULT 1.0,
  
  -- 統計
  view_count INTEGER DEFAULT 0,
  usefulness_votes_up INTEGER DEFAULT 0,
  usefulness_votes_down INTEGER DEFAULT 0,
  usefulness_score DECIMAL(3,2) DEFAULT 0,
  usage_in_responses INTEGER DEFAULT 0,
  
  -- 管理
  status VARCHAR(20) DEFAULT 'draft', -- draft, published, archived
  publish_at TIMESTAMPTZ,
  created_by INTEGER NOT NULL REFERENCES users(id),
  updated_by INTEGER REFERENCES users(id),
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  
  -- 監査
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- AI処理ジョブ管理テーブル
CREATE TABLE ai_processing_jobs (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT uuid_generate_v4() UNIQUE,
  job_type VARCHAR(50) NOT NULL, -- classify, generate_response, analyze_sentiment
  entity_type VARCHAR(50) NOT NULL, -- ticket, response
  entity_id INTEGER NOT NULL,
  status VARCHAR(20) DEFAULT 'pending', -- pending, processing, completed, failed
  priority INTEGER DEFAULT 5,
  
  -- AI設定
  ai_model VARCHAR(50) NOT NULL,
  ai_parameters JSONB DEFAULT '{}',
  
  -- 結果
  result JSONB,
  confidence DECIMAL(5,4),
  processing_time_ms INTEGER,
  token_usage JSONB DEFAULT '{
    "prompt_tokens": 0,
    "completion_tokens": 0,
    "total_tokens": 0
  }'::jsonb,
  
  -- エラー情報
  error_message TEXT,
  error_details JSONB,
  retry_count INTEGER DEFAULT 0,
  max_retries INTEGER DEFAULT 3,
  
  -- スケジュール
  scheduled_at TIMESTAMPTZ DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  
  -- 監査
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- AI学習フィードバックテーブル
CREATE TABLE ai_feedback (
  id SERIAL PRIMARY KEY,
  ticket_id INTEGER REFERENCES tickets(id) ON DELETE CASCADE,
  response_id INTEGER REFERENCES ticket_responses(id) ON DELETE CASCADE,
  feedback_type VARCHAR(50) NOT NULL, -- accuracy, helpfulness, tone
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  provided_by INTEGER NOT NULL REFERENCES users(id),
  ai_model VARCHAR(50),
  ai_confidence DECIMAL(5,4),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------
-- システム・監査テーブル
-- -----------------------------------------

-- システム設定テーブル
CREATE TABLE system_settings (
  id SERIAL PRIMARY KEY,
  key VARCHAR(100) UNIQUE NOT NULL,
  value JSONB NOT NULL,
  description TEXT,
  is_encrypted BOOLEAN DEFAULT false,
  updated_by INTEGER REFERENCES users(id),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- API使用量追跡テーブル
CREATE TABLE api_usage_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  api_key_id INTEGER,
  endpoint VARCHAR(255) NOT NULL,
  method VARCHAR(10) NOT NULL,
  status_code INTEGER NOT NULL,
  response_time_ms INTEGER,
  request_size_bytes INTEGER,
  response_size_bytes INTEGER,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- エラーログテーブル
CREATE TABLE error_logs (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT uuid_generate_v4() UNIQUE,
  level VARCHAR(20) NOT NULL, -- error, warn, info
  message TEXT NOT NULL,
  stack_trace TEXT,
  context JSONB DEFAULT '{}',
  user_id INTEGER REFERENCES users(id),
  request_id VARCHAR(100),
  session_id VARCHAR(100),
  ip_address INET,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 通知管理テーブル
CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT uuid_generate_v4() UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  type VARCHAR(50) NOT NULL, -- ticket_assigned, response_received, etc.
  title VARCHAR(255) NOT NULL,
  content TEXT,
  data JSONB DEFAULT '{}',
  channel VARCHAR(50), -- email, in_app, slack, sms
  status VARCHAR(20) DEFAULT 'pending', -- pending, sent, delivered, failed
  read_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------
-- インデックス作成
-- -----------------------------------------

-- Primary indexes (自動作成されるもの以外)
CREATE UNIQUE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_users_uuid ON users(uuid);
CREATE UNIQUE INDEX idx_tickets_number ON tickets(ticket_number);
CREATE UNIQUE INDEX idx_tickets_uuid ON tickets(uuid);

-- Query optimization indexes
CREATE INDEX idx_tickets_status_priority ON tickets(status, priority) WHERE deleted_at IS NULL;
CREATE INDEX idx_tickets_user_status ON tickets(user_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_tickets_assigned_status ON tickets(assigned_to, status) 
  WHERE assigned_to IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_tickets_company_created ON tickets(company_id, created_at DESC);
CREATE INDEX idx_tickets_category_created ON tickets(category_id, created_at DESC);
CREATE INDEX idx_tickets_sla_due ON tickets(sla_due_at) WHERE status IN ('open', 'in_progress');

-- AI processing indexes
CREATE INDEX idx_tickets_ai_processing ON tickets(ai_processing_status, ai_last_processed_at);
CREATE INDEX idx_ai_jobs_status_priority ON ai_processing_jobs(status, priority, scheduled_at);
CREATE INDEX idx_ai_jobs_entity ON ai_processing_jobs(entity_type, entity_id);

-- Full-text search indexes
CREATE INDEX idx_tickets_search ON tickets USING gin(to_tsvector('english', title || ' ' || content));
CREATE INDEX idx_knowledge_search ON knowledge_articles 
  USING gin(to_tsvector('english', title || ' ' || content));

-- Vector similarity search (for AI embeddings)
CREATE INDEX idx_knowledge_embeddings ON knowledge_articles 
  USING ivfflat (ai_embeddings vector_cosine_ops) WITH (lists = 100);

-- Audit and monitoring indexes
CREATE INDEX idx_audit_logs_ticket_created ON ticket_audit_logs(ticket_id, created_at DESC);
CREATE INDEX idx_error_logs_created ON error_logs(created_at DESC);
CREATE INDEX idx_api_usage_user_created ON api_usage_logs(user_id, created_at DESC);

-- Session management indexes
CREATE INDEX idx_sessions_user_active ON user_sessions(user_id, expires_at) 
  WHERE expires_at > NOW();
CREATE INDEX idx_sessions_cleanup ON user_sessions(expires_at) WHERE expires_at <= NOW();

-- -----------------------------------------
-- トリガー関数の作成
-- -----------------------------------------

-- チケット番号自動生成関数
CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TRIGGER AS $$
BEGIN
  NEW.ticket_number := 'CS-' || to_char(NOW(), 'YYYY') || '-' || 
                      LPAD(nextval('ticket_number_seq')::text, 6, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 更新時刻自動更新関数
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- SLA期限自動計算関数
CREATE OR REPLACE FUNCTION calculate_sla_due()
RETURNS TRIGGER AS $$
DECLARE
  sla_hours INTEGER;
BEGIN
  -- カテゴリからSLA時間を取得
  SELECT c.sla_hours INTO sla_hours
  FROM categories c
  WHERE c.id = NEW.category_id;
  
  -- SLA時間が設定されている場合のみ計算
  IF sla_hours IS NOT NULL THEN
    NEW.sla_due_at = NEW.created_at + (sla_hours || ' hours')::INTERVAL;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 監査ログ自動生成関数
CREATE OR REPLACE FUNCTION create_audit_log()
RETURNS TRIGGER AS $$
BEGIN
  -- UPDATE操作の場合のみ監査ログを作成
  IF TG_OP = 'UPDATE' THEN
    -- ステータス変更を記録
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      INSERT INTO ticket_audit_logs (ticket_id, user_id, action, field_name, old_value, new_value)
      VALUES (NEW.id, NEW.assigned_to, 'status_changed', 'status', OLD.status::text, NEW.status::text);
    END IF;
    
    -- 担当者変更を記録
    IF OLD.assigned_to IS DISTINCT FROM NEW.assigned_to THEN
      INSERT INTO ticket_audit_logs (ticket_id, user_id, action, field_name, old_value, new_value)
      VALUES (NEW.id, NEW.assigned_to, 'assigned', 'assigned_to', 
              COALESCE(OLD.assigned_to::text, 'null'), 
              COALESCE(NEW.assigned_to::text, 'null'));
    END IF;
    
    -- 優先度変更を記録
    IF OLD.priority IS DISTINCT FROM NEW.priority THEN
      INSERT INTO ticket_audit_logs (ticket_id, user_id, action, field_name, old_value, new_value)
      VALUES (NEW.id, NEW.assigned_to, 'priority_changed', 'priority', OLD.priority::text, NEW.priority::text);
    END IF;
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------
-- トリガーの作成
-- -----------------------------------------

-- チケット番号自動生成トリガー
CREATE TRIGGER tr_ticket_number 
  BEFORE INSERT ON tickets
  FOR EACH ROW EXECUTE FUNCTION generate_ticket_number();

-- 更新時刻自動更新トリガー
CREATE TRIGGER tr_tickets_updated_at 
  BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER tr_users_updated_at 
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER tr_categories_updated_at 
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER tr_knowledge_updated_at 
  BEFORE UPDATE ON knowledge_articles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- SLA期限自動計算トリガー
CREATE TRIGGER tr_ticket_sla_calculation
  BEFORE INSERT ON tickets
  FOR EACH ROW EXECUTE FUNCTION calculate_sla_due();

-- 監査ログ自動生成トリガー
CREATE TRIGGER tr_tickets_audit
  AFTER INSERT OR UPDATE ON tickets
  FOR EACH ROW EXECUTE FUNCTION create_audit_log();

-- -----------------------------------------
-- 制約の追加
-- -----------------------------------------

-- ビジネスロジック制約
ALTER TABLE tickets ADD CONSTRAINT chk_sla_due_future 
  CHECK (sla_due_at IS NULL OR sla_due_at > created_at);

ALTER TABLE users ADD CONSTRAINT chk_failed_attempts_positive 
  CHECK (failed_login_attempts >= 0);

ALTER TABLE categories ADD CONSTRAINT chk_parent_not_self 
  CHECK (parent_id IS NULL OR parent_id != id);

ALTER TABLE ticket_responses ADD CONSTRAINT chk_parent_not_self 
  CHECK (parent_id IS NULL OR parent_id != id);

-- -----------------------------------------
-- 初期データの挿入
-- -----------------------------------------

-- システム設定初期値
INSERT INTO system_settings (key, value, description) VALUES
('ai_enabled', 'true', 'AI機能の有効/無効'),
('auto_assignment', 'true', '自動アサイン機能の有効/無効'),
('max_attachments_per_ticket', '5', 'チケットあたりの最大添付ファイル数'),
('max_file_size_mb', '10', '添付ファイルの最大サイズ（MB）'),
('default_sla_hours', '24', 'デフォルトSLA時間'),
('ai_confidence_threshold', '0.8', 'AI自動回答の信頼度閾値');

-- デフォルトカテゴリ
INSERT INTO categories (name, description, color, sla_hours) VALUES
('Technical', '技術的な問題・不具合', '#EF4444', 4),
('Billing', '請求・料金に関する問い合わせ', '#F59E0B', 24),
('General', '一般的な質問・サポート', '#10B981', 48),
('Feature Request', '新機能要望・改善提案', '#8B5CF6', 168);

-- ============================================
-- スキーマ作成完了
-- ============================================