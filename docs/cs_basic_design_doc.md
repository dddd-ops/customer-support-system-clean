# AI搭載カスタマーサポートシステム基本設計書

## 1. システム概要

### 1.1 基本方針
- **モノレポ構成**: フロントエンド・バックエンドの統合管理
- **TypeScript統一**: 型安全性とコード品質向上
- **API First設計**: RESTful API中心のアーキテクチャ
- **マイクロサービス準備**: 将来的な分散化への対応
- **AI統合設計**: OpenAI APIとMCP連携の最適化

### 1.2 設計原則
- **関心の分離**: UI・業務ロジック・データアクセスの明確な分離
- **拡張性**: 新機能追加時の既存機能への影響最小化
- **保守性**: コードの可読性と変更容易性の確保
- **セキュリティファースト**: 設計段階からのセキュリティ考慮
- **テスタビリティ**: 自動テスト容易性の確保

## 2. システムアーキテクチャ

### 2.1 全体アーキテクチャ図

```
┌─────────────────────────────────────────────────────────────┐
│                    Client Layer                            │
├─────────────────┬─────────────────┬─────────────────────────┤
│  Customer Web   │   Admin Web     │    Mobile App           │
│   (Next.js)     │   (Next.js)     │   (React Native)        │
└─────────┬───────┴─────────┬───────┴─────────┬───────────────┘
          │                 │                 │
          └─────────────────┼─────────────────┘
                            │
┌───────────────────────────▼────────────────────────────────┐
│                  API Gateway Layer                         │
│               (Express.js + TypeScript)                    │
├────────────────────────────────────────────────────────────┤
│  Authentication │  Rate Limiting  │   Request Routing      │
│   & Authorization │  & Validation   │   & Load Balancing    │
└─────────┬──────────────────┬────────────────┬──────────────┘
          │                  │                │
┌─────────▼─────┐   ┌────────▼────────┐   ┌──▼──────────────┐
│ Auth Service  │   │ Ticket Service  │   │  AI Service     │
│               │   │                 │   │                 │
│ • JWT管理     │   │ • CRUD操作      │   │ • 分類処理      │
│ • 権限管理    │   │ • ワークフロー  │   │ • 回答生成      │
│ • セッション  │   │ • 通知管理      │   │ • 品質評価      │
└───────────────┘   └─────────────────┘   └─────────────────┘
          │                  │                │
          └──────────────────┼────────────────┘
                             │
┌────────────────────────────▼────────────────────────────────┐
│                   External Integration Layer                │
├─────────────────┬─────────────────┬─────────────────────────┤
│   MCP Gateway   │   OpenAI API    │   Third-party APIs      │
│                 │                 │                         │
│ • CRM連携       │ • GPT-4         │ • メール送信            │
│ • 請求システム  │ • Embeddings    │ • Slack通知             │
│ • ナレッジDB    │ • 音声認識      │ • ファイルスキャン      │
└─────────────────┴─────────────────┴─────────────────────────┘
          │                  │                │
          └──────────────────┼────────────────┘
                             │
┌────────────────────────────▼────────────────────────────────┐
│                     Data Layer                              │
├─────────────────┬─────────────────┬─────────────────────────┤
│  PostgreSQL     │     Redis       │       AWS S3            │
│                 │                 │                         │
│ • メインDB      │ • セッション    │ • ファイル添付          │
│ • ユーザー情報  │ • キャッシュ    │ • ログアーカイブ        │
│ • チケットデータ│ • ジョブキュー  │ • バックアップ          │
│ • 監査ログ      │ • リアルタイム  │ • 静的アセット          │
└─────────────────┴─────────────────┴─────────────────────────┘
```

### 2.2 技術スタック選定

#### 2.2.1 フロントエンド技術選定
| 技術 | 選定理由 | 代替案との比較 |
|------|----------|---------------|
| **Next.js 14** | SSR/SSG対応、ファイルベースルーティング、API Routes | React単体: SEO・パフォーマンス劣る |
| **TypeScript** | 型安全性、開発効率向上、保守性 | JavaScript: 大規模開発でのリスク |
| **Tailwind CSS** | ユーティリティファースト、カスタマイズ性 | Bootstrap: デザイン制約多い |
| **TanStack Query** | サーバー状態管理、キャッシュ最適化 | SWR: 機能面でやや劣る |
| **Zustand** | 軽量、シンプルなクライアント状態管理 | Redux: 複雑性過多 |

#### 2.2.2 バックエンド技術選定
| 技術 | 選定理由 | 代替案との比較 |
|------|----------|---------------|
| **Node.js + Express** | TypeScript統一、豊富なエコシステム | NestJS: 学習コスト高い |
| **Prisma ORM** | タイプセーフ、マイグレーション管理 | TypeORM: 型安全性劣る |
| **PostgreSQL** | ACID特性、JSON対応、拡張性 | MySQL: JSON機能劣る |
| **Redis** | 高速キャッシュ、セッション管理 | Memcached: データ構造制限 |
| **Bull Queue** | ジョブ管理、retry機能 | Agenda: 機能不足 |

#### 2.2.3 AI・外部連携技術
| 技術 | 選定理由 | 代替案との比較 |
|------|----------|---------------|
| **OpenAI API** | 高精度、豊富なモデル、安定性 | Claude API: 機能制限 |
| **MCP (Model Context Protocol)** | 標準化された外部連携 | 独自API: 保守性劣る |
| **Pinecone** | ベクトルDB、セマンティック検索 | Weaviate: 運用コスト高い |

### 2.3 アーキテクチャパターン

#### 2.3.1 レイヤードアーキテクチャ
```
┌─────────────────────────────────────┐
│        Presentation Layer           │  ← UI、コントローラー
├─────────────────────────────────────┤
│         Application Layer           │  ← ビジネスロジック、ユースケース
├─────────────────────────────────────┤
│           Domain Layer              │  ← エンティティ、ドメインサービス
├─────────────────────────────────────┤
│        Infrastructure Layer         │  ← データアクセス、外部API
└─────────────────────────────────────┘
```

#### 2.3.2 CQRS (Command Query Responsibility Segregation)
- **Command**: データ変更操作（チケット作成、更新、削除）
- **Query**: データ読み取り操作（一覧取得、詳細表示、検索）
- **分離理由**: 読み取り最適化、スケーラビリティ向上

## 3. データベース設計

### 3.1 データモデル設計方針

#### 3.1.1 正規化レベル
- **第3正規形**: データ重複最小化、整合性確保
- **非正規化箇所**: パフォーマンス重視項目（集計値、検索用項目）
- **JSON活用**: 柔軟なメタデータ格納

#### 3.1.2 主要エンティティ関係図
```
     Users ────────────┐
       │               │
       │               ▼
       ▼          Companies
    Tickets ──────────────┐
       │                  │
       ├──────────────────┼── Categories
       │                  │
       ▼                  ▼
   Responses        Attachments
       │
       ▼
Knowledge_Articles
```

### 3.2 主要テーブル設計

#### 3.2.1 ユーザー・組織管理
```sql
-- 企業テーブル
CREATE TABLE companies (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  domain VARCHAR(100) UNIQUE NOT NULL,
  subscription_plan subscription_plan_enum DEFAULT 'basic',
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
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
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### 3.2.2 チケット管理
```sql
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
  user_id INTEGER NOT NULL REFERENCES users(id),
  assigned_to INTEGER REFERENCES users(id),
  ai_analysis JSONB DEFAULT '{}',
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.3 インデックス戦略
- **主キーインデックス**: 自動作成
- **外部キーインデックス**: JOINパフォーマンス向上
- **検索用インデックス**: 全文検索、日付範囲検索
- **複合インデックス**: よく使われる検索条件の組み合わせ

## 4. API設計

### 4.1 REST API設計方針

#### 4.1.1 RESTful原則
- **リソース指向**: URL設計はリソースベース
- **HTTPメソッド**: GET/POST/PUT/DELETE の適切な使い分け
- **ステートレス**: セッション状態はサーバーに保持しない
- **統一インターフェース**: 一貫したレスポンス形式

#### 4.1.2 API設計ガイドライン
```
GET    /api/tickets          # チケット一覧取得
POST   /api/tickets          # チケット作成
GET    /api/tickets/:id      # チケット詳細取得
PUT    /api/tickets/:id      # チケット更新
DELETE /api/tickets/:id      # チケット削除
POST   /api/tickets/:id/responses  # 返信追加

GET    /api/users/me         # 自分の情報取得
PUT    /api/users/me         # プロフィール更新

POST   /api/auth/login       # ログイン
POST   /api/auth/refresh     # トークン更新
POST   /api/auth/logout      # ログアウト
```

### 4.2 レスポンス形式標準化

#### 4.2.1 成功レスポンス
```typescript
interface SuccessResponse<T> {
  success: true;
  data: T;
  metadata?: {
    pagination?: PaginationMeta;
    timestamp: string;
    version: string;
  };
}
```

#### 4.2.2 エラーレスポンス
```typescript
interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
  metadata: {
    timestamp: string;
    request_id: string;
  };
}
```

### 4.3 バージョニング戦略
- **URLパスバージョニング**: `/api/v1/tickets`
- **後方互換性**: 旧バージョンAPIの段階的廃止
- **変更管理**: API変更の影響範囲評価

## 5. セキュリティ設計

### 5.1 認証・認可方式

#### 5.1.1 JWT (JSON Web Token) 方式
```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Client    │───▶│ Auth Server │───▶│ API Server  │
│             │    │             │    │             │
│ 1.Login     │    │ 2.Generate  │    │ 3.Verify   │
│   Request   │    │   JWT Token │    │   & Access  │
└─────────────┘    └─────────────┘    └─────────────┘
```

#### 5.1.2 RBAC (Role-Based Access Control)
```
Roles:
├── customer     # 自分のチケットのみアクセス
├── agent        # 割り当てチケット + ナレッジベース
└── admin        # 全リソースアクセス + システム管理

Permissions:
├── ticket:create, ticket:read:own, ticket:update:own
├── ticket:read:assigned, ticket:respond, knowledge:read
└── ticket:*, user:*, system:*, analytics:*
```

### 5.2 データ保護方式

#### 5.2.1 暗号化方針
- **保存時暗号化**: データベース暗号化、個人情報フィールド暗号化
- **通信時暗号化**: TLS 1.3、HTTPS強制
- **アプリケーション暗号化**: 機密データの追加暗号化

#### 5.2.2 入力検証・サニタイゼーション
- **バリデーション**: Zod スキーマによる型安全な検証
- **サニタイゼーション**: XSS、SQLインジェクション対策
- **ファイルアップロード**: ウイルススキャン、ファイル形式制限

### 5.3 セキュリティ監視
- **アクセスログ**: 全API呼び出しの記録
- **異常検出**: 不審なアクセスパターンの監視
- **監査ログ**: データ変更履歴の完全記録

## 6. AI処理設計

### 6.1 AI処理フロー設計

#### 6.1.1 自律判断フロー
```
チケット受信
      ▼
  初期分析実行
   ├─ 分類処理
   ├─ 感情分析  
   └─ 緊急度判定
      ▼
  信頼度評価
      ▼
   ┌─ 低信頼度 ─→ 追加情報要求 ─→ 再分析
   └─ 高信頼度 ─→ 回答生成
                    ▼
                品質評価
                    ▼
              ┌─ 高品質 ─→ 自動回答
              └─ 低品質 ─→ 人間エスカレーション
```

#### 6.1.2 AI処理コンポーネント
- **分類エンジン**: カテゴリ・優先度の自動判定
- **感情分析エンジン**: 顧客の感情状態分析
- **回答生成エンジン**: 自然言語による回答作成
- **品質評価エンジン**: 生成回答の品質評価

### 6.2 MCP (Model Context Protocol) 連携設計

#### 6.2.1 外部システム連携
```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│     CRM     │◀──▶│ MCP Gateway │◀──▶│  Billing    │
│  Customer   │    │             │    │  System     │
│  Database   │    │ • 認証管理  │    │             │
└─────────────┘    │ • 通信制御  │    └─────────────┘
                   │ • エラー処理│
┌─────────────┐    │ • レート制限│    ┌─────────────┐
│ Knowledge   │◀──▶│             │◀──▶│   Email     │
│   Base      │    └─────────────┘    │  Service    │
│  External   │                       │             │
└─────────────┘                       └─────────────┘
```

#### 6.2.2 フォールバック戦略
- **接続失敗**: 内部データのみで継続処理
- **タイムアウト**: キャッシュデータ利用
- **レート制限**: 優先度に応じた処理制御

## 7. 非機能要件設計

### 7.1 パフォーマンス設計

#### 7.1.1 レスポンス時間目標
- **Web画面表示**: 3秒以内
- **API レスポンス**: 1秒以内（90%ile）
- **AI処理**: 10秒以内
- **ファイルアップロード**: 30秒以内（10MB）

#### 7.1.2 キャッシュ戦略
```
L1: アプリケーションメモリ (1分)
      ▼
L2: Redis分散キャッシュ (15分)
      ▼  
L3: データベース
```

### 7.2 可用性設計

#### 7.2.1 冗長化方針
- **アプリケーション**: 複数インスタンス、ロードバランサー
- **データベース**: レプリケーション、自動フェイルオーバー
- **外部サービス**: Circuit Breaker、Retry機構

#### 7.2.2 災害復旧設計
- **RTO (Recovery Time Objective)**: 4時間
- **RPO (Recovery Point Objective)**: 1時間
- **バックアップ**: 日次フル、時間次差分

### 7.3 拡張性設計

#### 7.3.1 水平スケーリング
- **ステートレス設計**: セッション状態の外部化
- **データベース分散**: 読み書き分離、シャーディング準備
- **マイクロサービス化**: サービス境界の明確化

#### 7.3.2 負荷分散
- **アプリケーション**: Round Robin、Session Affinity
- **データベース**: Read Replica 活用
- **ファイルストレージ**: CDN活用

## 8. 運用設計

### 8.1 監視・ログ設計

#### 8.1.1 監視項目
```
システムメトリクス:
├── CPU使用率、メモリ使用率、ディスク使用率
├── ネットワーク通信量、レスポンス時間
└── エラー率、可用性

ビジネスメトリクス:
├── チケット処理件数、解決時間
├── AI処理精度、自動化率
└── 顧客満足度、SLA達成率
```

#### 8.1.2 ログ管理
- **構造化ログ**: JSON形式、検索・分析容易性
- **ログレベル**: ERROR, WARN, INFO, DEBUG
- **保存期間**: アプリログ90日、監査ログ7年

### 8.2 デプロイメント設計

#### 8.2.1 CI/CD パイプライン
```
Code Commit → Build → Test → Security Scan → Deploy
     ▼          ▼      ▼         ▼           ▼
   GitHub    Docker  Jest    OWASP ZAP    AWS ECS
             Build   Unit     Vulns       Rolling
                    Tests    Check       Deploy
```

#### 8.2.2 環境管理
- **開発環境**: 個人開発用、モックデータ
- **ステージング環境**: 本番同等構成、統合テスト
- **本番環境**: 冗長化構成、監視完備

## 9. 開発・テスト方針

### 9.1 開発手法
- **アジャイル開発**: 2週間スプリント
- **機能単位開発**: チケット管理 → AI処理 → 管理機能
- **ペアプログラミング**: 複雑な機能、新技術導入時

### 9.2 品質保証方針
- **テスト駆動開発**: 重要な業務ロジック
- **コードレビュー**: 全Pull Request必須
- **自動テスト**: ユニット、統合、E2Eテスト
- **静的解析**: TypeScript、ESLint、Prettier

### 9.3 テスト戦略
```
E2Eテスト (10%)     ← ユーザーシナリオ
     ▲
統合テスト (20%)    ← API、DB連携
     ▲  
ユニットテスト (70%) ← 関数、クラス単位
```

---

**文書情報**
- 作成日: 2024年9月28日
- 版数: 2.0
- 更新内容: 実装詳細を除去、基本設計に特化