# 🚀 Customer Support System - API

TypeScriptとExpress.jsで構築されたバックエンドAPI。

## 📋 機能概要

- **認証・認可**: JWT認証、ロールベースアクセス制御
- **チケット管理**: CRUD操作、ワークフロー管理
- **AI処理**: OpenAI連携、自動分類・回答生成
- **MCP統合**: 外部システム連携（CRM、請求、ナレッジベース）
- **リアルタイム通知**: WebSocket対応（予定）

## 🛠️ セットアップ

### 1. 依存関係のインストール

```bash
# プロジェクトルートから
npm install

# または APIフォルダのみ
cd apps/api
npm install
```

### 2. 環境変数の設定

```bash
# .env.example をコピー
cp .env.example .env.local

# 重要な環境変数を設定
nano .env.local
```

#### 必須環境変数

```env
# アプリケーション
NODE_ENV=development
API_PORT=3001

# データベース (PostgreSQL)
# 注意: 本番環境では必ず強力なパスワードを設定してください
DB_HOST=localhost
DB_PORT=5432
DB_NAME=customer_support
DB_USER=postgres
DB_PASSWORD=your_secure_password_here  # 開発環境用のデフォルト値。本番では変更必須

# Redis
# 注意: 本番環境では必ず強力なパスワードを設定してください
REDIS_URL=redis://:your_redis_password@localhost:6379  # 開発環境用のデフォルト値。本番では変更必須

# JWT認証
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production-at-least-32-characters
JWT_REFRESH_SECRET=your-super-secret-refresh-key-change-this-in-production-at-least-32-characters

# 暗号化キー（32文字以上）
ENCRYPTION_KEY=your-32-character-encryption-key-here

# OpenAI (オプション)
OPENAI_API_KEY=sk-your-openai-api-key
```

### 3. データベースの起動

```bash
# Docker Composeでデータベース起動（プロジェクトルートから）
npm run docker:up

# または手動で
docker-compose up -d postgres redis
```

### 4. データベースの初期化

```bash
# マイグレーション実行（テーブル作成）
npm run db:migrate

# 初期データ投入（テストユーザー、カテゴリなど）
npm run db:seed
```

### 5. 開発サーバーの起動

```bash
# 開発モードで起動
npm run dev

# または本番ビルド後に起動
npm run build
npm run start
```

### 6. 動作確認

```bash
# ヘルスチェック
curl http://localhost:3001/health

# APIドキュメント（開発環境のみ）
curl http://localhost:3001/api
```

## 📁 プロジェクト構造

```
apps/api/src/
├── controllers/           # APIコントローラー
│   ├── auth.controller.ts
│   ├── tickets.controller.ts
│   ├── mcp.controller.ts
│   └── ...
├── services/             # ビジネスロジック
│   ├── auth.service.ts
│   ├── tickets.service.ts
│   ├── ai.service.ts
│   ├── redis.service.ts
│   └── ...
├── middleware/           # ミドルウェア
│   ├── auth.middleware.ts
│   ├── validation.middleware.ts
│   ├── error.middleware.ts
│   ├── logging.middleware.ts
│   └── security.middleware.ts
├── routes/              # ルート定義
│   ├── auth.routes.ts
│   ├── tickets.routes.ts
│   ├── ai.routes.ts
│   ├── mcp.routes.ts
│   └── ...
├── database/            # データベース関連
│   ├── connection.ts      # DB接続管理
│   ├── run-migrations.ts  # マイグレーション実行
│   ├── migrations/
│   │   └── 001_initial_schema.sql
│   └── seeds/
│       └── 001_seed_data.sql
├── utils/               # ユーティリティ
│   ├── logger.ts         # ロギング
│   ├── encryption.ts     # 暗号化
│   ├── validation.ts     # バリデーション
│   ├── auth.utils.ts
│   └── common.utils.ts
├── app.ts               # Expressアプリ設定
└── server.ts            # サーバー起動
```

## 🔧 開発コマンド

### 基本コマンド

```bash
# 開発サーバー起動（ホットリロード）
npm run dev

# ビルド
npm run build

# 本番サーバー起動
npm run start

# 型チェック
npm run type-check

# リント実行
npm run lint

# リント自動修正
npm run lint:fix
```

### データベース管理

```bash
# マイグレーション実行（テーブル作成）
npm run db:migrate

# シードデータ投入（初期データ）
npm run db:seed

# データベースリセット（開発環境のみ）
# 全テーブル削除 → マイグレーション → シード
npm run db:reset
```

### テスト（今後実装予定）

```bash
# 全テスト実行
npm run test

# ユニットテスト
npm run test:unit

# 統合テスト
npm run test:integration

# カバレッジ付きテスト
npm run test:coverage
```

## 🔐 テストユーザー情報

シードデータに含まれるテストユーザー（**すべてパスワード: `password123`** - 開発/テスト環境専用）：
**⚠️ 重要**: 本番環境では使用しないでください。本番環境では必ず独自のユーザーを作成し、強力なパスワードを設定してください。

| メールアドレス | ロール | 会社 | 用途 |
|--------------|--------|------|------|
| admin@demo.example.com | 管理者 | デモ株式会社 | 全機能アクセス |
| agent1@demo.example.com | エージェント | デモ株式会社 | チケット対応 |
| agent2@demo.example.com | エージェント | デモ株式会社 | チケット対応 |
| customer1@test.example.com | 顧客 | テスト商事 | 一般ユーザー |
| customer2@sample.example.com | 顧客 | サンプル工業 | 一般ユーザー |

⚠️ **本番環境では必ずこれらのテストユーザーを削除してください**

## 🌐 API エンドポイント

### 認証 (`/api/auth`)

```
POST   /api/auth/login       # ログイン
POST   /api/auth/logout      # ログアウト
POST   /api/auth/refresh     # トークン更新
GET    /api/auth/me          # 自分の情報取得
PUT    /api/auth/me          # プロフィール更新
POST   /api/auth/change-password  # パスワード変更
```

### チケット管理 (`/api/tickets`)

```
GET    /api/tickets          # チケット一覧
POST   /api/tickets          # チケット作成
GET    /api/tickets/:id      # チケット詳細
PUT    /api/tickets/:id      # チケット更新
DELETE /api/tickets/:id      # チケット削除
POST   /api/tickets/:id/responses  # 返信追加
GET    /api/tickets/:id/responses  # 返信一覧
PUT    /api/tickets/:id/assign     # 担当者割り当て
```

### AI処理 (`/api/ai`)

```
POST   /api/ai/analyze-ticket          # AI分析実行
GET    /api/ai/analysis-result/:ticketId  # 分析結果取得
POST   /api/ai/generate-response       # AI回答生成
GET    /api/ai/statistics               # AI統計情報
```

### MCP連携 (`/api/mcp`)

```
GET    /api/mcp/connections             # 接続一覧
GET    /api/mcp/crm/customers/:email   # CRM顧客情報
GET    /api/mcp/billing/customers/:email  # 請求情報
POST   /api/mcp/knowledge/search        # ナレッジ検索
```

詳細は各ルートファイル（`src/routes/`）を参照してください。

## 📊 データベース設計

### 主要テーブル

- **companies**: 企業マスタ
- **users**: ユーザー管理
- **categories**: チケットカテゴリ
- **tickets**: チケットメインテーブル
- **ticket_responses**: 返信・コメント
- **ticket_attachments**: 添付ファイル
- **knowledge_articles**: ナレッジベース
- **ai_processing_jobs**: AI処理ジョブ
- **system_settings**: システム設定

詳細は `src/database/migrations/001_initial_schema.sql` を参照してください。

## 🔒 セキュリティ

### 実装済みのセキュリティ機能

- **JWT認証**: トークンベース認証
- **パスワードハッシュ化**: bcrypt（コスト係数12）
- **暗号化**: AES-256-GCM
- **CORS設定**: オリジン制限
- **レート制限**: API呼び出し回数制限
- **ヘルメット**: セキュリティヘッダー設定
- **入力検証**: XSS/SQLインジェクション対策
- **監査ログ**: 全操作の記録

### セキュリティベストプラクティス

1. **環境変数を適切に設定**
   - 強力なパスワード・シークレットキーを使用
   - `.env.local` をGit管理外に（`.gitignore`に追加済み）

2. **本番環境では必ず変更**
   - JWT_SECRET
   - ENCRYPTION_KEY
   - データベースパスワード
   - Redisパスワード

3. **定期的なセキュリティアップデート**
   ```bash
   npm audit
   npm audit fix
   ```

## 🐛 トラブルシューティング

### データベース接続エラー

```bash
# PostgreSQLが起動しているか確認
docker-compose ps

# ログ確認
docker-compose logs postgres

# 接続テスト
psql -h localhost -U postgres -d customer_support
```

### Redisエラー

```bash
# Redis起動確認
docker-compose ps redis

# Redis接続テスト
redis-cli ping
```

### マイグレーションエラー

```bash
# データベースリセット（開発環境のみ）
npm run db:reset

# 手動でマイグレーション確認
psql -h localhost -U postgres -d customer_support -c "\dt"
```

### ポート競合エラー

```bash
# ポート3001を使用中のプロセス確認
lsof -i :3001

# プロセスを終了
kill -9 <PID>
```

## 📚 参考ドキュメント

- [Express.js ドキュメント](https://expressjs.com/)
- [TypeScript ドキュメント](https://www.typescriptlang.org/docs/)
- [PostgreSQL ドキュメント](https://www.postgresql.org/docs/)
- [Redis ドキュメント](https://redis.io/docs/)
- [OpenAI API ドキュメント](https://platform.openai.com/docs/)

## 🤝 コントリビューション

開発に参加する際は以下を遵守してください：

1. **コーディング規約**: ESLint + Prettier設定に従う
2. **コミットメッセージ**: Conventional Commits形式
3. **ブランチ戦略**: Git Flow
4. **プルリクエスト**: コードレビュー必須

## 📄 ライセンス

このプロジェクトはMITライセンスの下で公開されています。

---

**Happy Coding! 🎉**
