# AI搭載カスタマーサポートシステム詳細設計書

## 1. データベース詳細設計

### 1.1 物理データベース設計

#### 1.1.1 テーブル詳細仕様
```sql
-- =====================================
-- 基盤テーブル群
-- =====================================

-- 企業マスタ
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
  uuid UUID DEFAULT gen_random_uuid() UNIQUE,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255),
  role user_role_enum NOT NULL DEFAULT 'customer',
  company_id INTEGER REFERENCES companies(id),
  profile JSONB DEFAULT '{}',
  preferences JSONB DEFAULT '{}',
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

-- セッション管理
CREATE TABLE user_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_token VARCHAR(255) UNIQUE NOT NULL,
  refresh_token VARCHAR(255) UNIQUE,
  device_info JSONB,
  ip_address INET,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  last_activity TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- カテゴリマスタ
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

-- チケットメインテーブル
CREATE TABLE tickets (
  id SERIAL PRIMARY KEY,
  uuid UUID DEFAULT gen_random_uuid() UNIQUE,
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
  
  -- AI関連フィールド
  ai_classification JSONB DEFAULT '{}',
  ai_confidence DECIMAL(5,4),
  ai_processing_status VARCHAR(50) DEFAULT 'pending',
  ai_last_processed_at TIMESTAMPTZ,
  ai_model_version VARCHAR(50),
  
  -- メタデータ
  metadata JSONB DEFAULT '{}',
  tags TEXT[],
  source VARCHAR(50) DEFAULT 'web',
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
```

#### 1.1.2 ENUM型定義
```sql
-- 列挙型定義
CREATE TYPE user_role_enum AS ENUM ('customer', 'agent', 'admin');
CREATE TYPE subscription_plan_enum AS ENUM ('basic', 'premium', 'enterprise');
CREATE TYPE ticket_status_enum AS ENUM ('open', 'in_progress', 'pending_customer', 'resolved', 'closed');
CREATE TYPE ticket_priority_enum AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE response_type_enum AS ENUM ('human', 'ai_auto', 'ai_assisted');
```

#### 1.1.3 インデックス設計
```sql
-- パフォーマンス最適化インデックス
CREATE UNIQUE INDEX idx_users_email ON users(email) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX idx_users_uuid ON users(uuid);
CREATE UNIQUE INDEX idx_tickets_number ON tickets(ticket_number);
CREATE INDEX idx_tickets_status_priority ON tickets(status, priority) WHERE deleted_at IS NULL;
CREATE INDEX idx_tickets_user_status ON tickets(user_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_tickets_assigned_status ON tickets(assigned_to, status) WHERE assigned_to IS NOT NULL;
CREATE INDEX idx_tickets_company_created ON tickets(company_id, created_at DESC);
CREATE INDEX idx_tickets_sla_due ON tickets(sla_due_at) WHERE status IN ('open', 'in_progress');

-- 全文検索インデックス
CREATE INDEX idx_tickets_search ON tickets USING gin(to_tsvector('english', title || ' ' || content));
CREATE INDEX idx_knowledge_search ON knowledge_articles USING gin(to_tsvector('english', title || ' ' || content));
```

#### 1.1.4 制約・トリガー設計
```sql
-- ビジネスロジック制約
ALTER TABLE tickets ADD CONSTRAINT chk_sla_due_future 
  CHECK (sla_due_at IS NULL OR sla_due_at > created_at);

ALTER TABLE users ADD CONSTRAINT chk_failed_attempts_positive 
  CHECK (failed_login_attempts >= 0);

-- チケット番号自動生成トリガー
CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TRIGGER AS $$