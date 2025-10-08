-- ============================================
-- Customer Support System Initial Migration
-- ============================================
-- マイグレーション番号: 001
-- 作成日: 2024-09-28
-- 説明: 初期データベーススキーマの作成

-- -----------------------------------------
-- 拡張機能の有効化
-- -----------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA public;

-- -----------------------------------------
-- ENUM型の定義
-- -----------------------------------------
CREATE TYPE user_role_enum AS ENUM ('customer', 'agent', 'admin');
CREATE TYPE subscription_plan_enum AS ENUM ('basic', 'premium', 'enterprise');
CREATE TYPE ticket_status_enum AS ENUM ('open', 'in_progress', 'pending_customer', 'resolved', 'closed');
CREATE TYPE ticket_priority_enum AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE response_type_enum AS ENUM ('human', 'ai_auto', 'ai_assisted');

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
  profile JSONB DEFAULT '{"first_name": null, "last_name": null, "avatar_url": null, "phone": null}'::jsonb,
  preferences JSONB DEFAULT '{"notifications": {"email": true, "in_app": true}, "theme": "light", "language": "en"}'::jsonb,
  timezone VARCHAR(50) DEFAULT 'UTC',
  language VARCHAR(10) DEFAULT 'en',
  is_active BOOLEAN DEFAULT true,
  email_verified_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  failed_login_attempts INTEGER DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- セッション管理テーブル
CREATE TABLE user_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_token VARCHAR(255) UNIQUE NOT NULL,
  refresh_token VARCHAR(255) UNIQUE,
  device_info JSONB DEFAULT '{}',
  ip_address INET,
  user_agent TEXT,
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
  color VARCHAR(7) DEFAULT '#6B7280',
  icon VARCHAR(50),
  ai_keywords TEXT[],
  auto_assign_rules JSONB DEFAULT '{}',
  sla_hours INTEGER DEFAULT 24,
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
  title VARCHAR(500) NOT NULL,
  content TEXT NOT NULL,
  status ticket_status_enum DEFAULT 'open',
  priority ticket_priority_enum DEFAULT 'medium',
  category_id INTEGER REFERENCES categories(id),
  subcategory_id INTEGER REFERENCES categories(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  assigned_to INTEGER REFERENCES users(id),
  company_id INTEGER REFERENCES companies(id),
  ai_classification JSONB DEFAULT '{"category": null, "confidence": null}'::jsonb,
  ai_confidence DECIMAL(5,4),
  ai_processing_status VARCHAR(50) DEFAULT 'pending',
  ai_last_processed_at TIMESTAMPTZ,
  ai_model_version VARCHAR(50),
  metadata JSONB DEFAULT '{}',
  tags TEXT[],
  source VARCHAR(50) DEFAULT 'web',
  channel VARCHAR(50),
  sla_due_at TIMESTAMPTZ,
  first_response_at TIMESTAMPTZ,
  resolution_time_minutes INTEGER,
  satisfaction_score INTEGER CHECK (satisfaction_score >= 1 AND satisfaction_score <= 5),
  satisfaction_comment TEXT,
  satisfaction_submitted_at TIMESTAMPTZ,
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
  parent_id INTEGER REFERENCES ticket_responses(id),
  content TEXT NOT NULL,
  content_type VARCHAR(20) DEFAULT 'text',
  type response_type_enum DEFAULT 'human',
  ai_model VARCHAR(50),
  ai_confidence DECIMAL(5,4),
  ai_prompt_tokens INTEGER,
  ai_completion_tokens INTEGER,
  ai_processing_time_ms INTEGER,
  quality_score DECIMAL(5,4),
  ai_sources JSONB DEFAULT '{}',
  created_by INTEGER REFERENCES users(id),
  created_by_type VARCHAR(20) DEFAULT 'human',
  is_internal BOOLEAN DEFAULT false,
  is_solution BOOLEAN DEFAULT false,
  metadata JSONB DEFAULT '{}',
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
  filename VARCHAR(255) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  checksum VARCHAR(64),
  is_scanned BOOLEAN DEFAULT false,
  scan_result JSONB DEFAULT '{}',
  uploaded_by INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- チケット履歴・監査ログテーブル
CREATE TABLE ticket_audit_logs (
  id SERIAL PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id),
  action VARCHAR(50) NOT NULL,
  field_name VARCHAR(100),
  old_value TEXT,
  new_value TEXT,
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
  ai_embeddings VECTOR(1536),
  keywords TEXT[],
  search_boost DECIMAL(3,2) DEFAULT 1.0,
  view_count INTEGER DEFAULT 0,
  usefulness_votes_up INTEGER DEFAULT 0,
  usefulness_votes_down INTEGER DEFAULT 0,
  usefulness_score DECIMAL(3,2) DEFAULT 0,
  usage_in_responses INTEGER DEFAULT 0,
  status VARCHAR(20) DEFAULT 'draft',
  publish_at TIMESTAMPTZ,
  created_by INTEGER NOT NULL REFERENCES users(id),
  updated_by INTEGER REFERENCES users(id),
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- AI処理ジョブ管理テーブル
CREATE TABLE ai_processing_jobs (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT uuid_generate_v4() UNIQUE,
  job_type VARCHAR(50) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id INTEGER NOT NULL,
  status VARCHAR(20) DEFAULT 'pending',
  priority INTEGER DEFAULT 5,
  ai_model VARCHAR(50) NOT NULL,
  ai_parameters JSONB DEFAULT '{}',
  result JSONB,
  confidence DECIMAL(5,4),
  processing_time_ms INTEGER,
  token_usage JSONB DEFAULT '{}',
  error_message TEXT,
  error_details JSONB,
  retry_count INTEGER DEFAULT 0,
  max_retries INTEGER DEFAULT 3,
  scheduled_at TIMESTAMPTZ DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- AI学習フィードバックテーブル
CREATE TABLE ai_feedback (
  id SERIAL PRIMARY KEY,
  ticket_id INTEGER REFERENCES tickets(id) ON DELETE CASCADE,
  response_id INTEGER REFERENCES ticket_responses(id) ON DELETE CASCADE,
  feedback_type VARCHAR(50) NOT NULL,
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

-- 通知管理テーブル
CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT uuid_generate_v4() UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  type VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  content TEXT,
  data JSONB DEFAULT '{}',
  channel VARCHAR(50),
  status VARCHAR(20) DEFAULT 'pending',
  read_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- エラーログテーブル
CREATE TABLE error_logs (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT uuid_generate_v4() UNIQUE,
  level VARCHAR(20) NOT NULL,
  message TEXT NOT NULL,
  stack_trace TEXT,
  context JSONB DEFAULT '{}',
  user_id INTEGER REFERENCES users(id),
  request_id VARCHAR(100),
  session_id VARCHAR(100),
  ip_address INET,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------
-- インデックス作成
-- -----------------------------------------

-- Primary indexes
CREATE UNIQUE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_users_uuid ON users(uuid);
CREATE UNIQUE INDEX idx_tickets_number ON tickets(ticket_number);
CREATE UNIQUE INDEX idx_tickets_uuid ON tickets(uuid);

-- Query optimization indexes
CREATE INDEX idx_tickets_status_priority ON tickets(status, priority) WHERE deleted_at IS NULL;
CREATE INDEX idx_tickets_user_status ON tickets(user_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_tickets_assigned_status ON tickets(assigned_to, status) WHERE assigned_to IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_tickets_company_created ON tickets(company_id, created_at DESC);
CREATE INDEX idx_tickets_category_created ON tickets(category_id, created_at DESC);
CREATE INDEX idx_tickets_sla_due ON tickets(sla_due_at) WHERE status IN ('open', 'in_progress');
CREATE INDEX idx_tickets_ai_processing ON tickets(ai_processing_status, ai_last_processed_at);
CREATE INDEX idx_ai_jobs_status_priority ON ai_processing_jobs(status, priority, scheduled_at);
CREATE INDEX idx_ai_jobs_entity ON ai_processing_jobs(entity_type, entity_id);

-- Full-text search indexes
CREATE INDEX idx_tickets_search ON tickets USING gin(to_tsvector('english', title || ' ' || content));
CREATE INDEX idx_knowledge_search ON knowledge_articles USING gin(to_tsvector('english', title || ' ' || content));

-- Session management indexes
CREATE INDEX idx_sessions_token ON user_sessions(session_token);
CREATE INDEX idx_sessions_user_expires ON user_sessions(user_id, expires_at);

-- -----------------------------------------
-- トリガー関数の作成
-- -----------------------------------------

-- updated_at自動更新関数
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- updated_atトリガー適用
CREATE TRIGGER tr_companies_updated_at BEFORE UPDATE ON companies FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_tickets_updated_at BEFORE UPDATE ON tickets FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_ticket_responses_updated_at BEFORE UPDATE ON ticket_responses FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_knowledge_articles_updated_at BEFORE UPDATE ON knowledge_articles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tr_categories_updated_at BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- -----------------------------------------
-- 制約の追加
-- -----------------------------------------
ALTER TABLE tickets ADD CONSTRAINT chk_sla_due_future CHECK (sla_due_at IS NULL OR sla_due_at > created_at);
ALTER TABLE users ADD CONSTRAINT chk_failed_attempts_positive CHECK (failed_login_attempts >= 0);
ALTER TABLE categories ADD CONSTRAINT chk_parent_not_self CHECK (parent_id IS NULL OR parent_id != id);
ALTER TABLE ticket_responses ADD CONSTRAINT chk_parent_not_self CHECK (parent_id IS NULL OR parent_id != id);
