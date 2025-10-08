# 🎯 Customer Support System

AI搭載のカスタマーサポートシステム。チケット管理、自動分類、回答生成機能を提供します。

## 📋 プロジェクト概要

### 主要機能
- **チケット管理**: 顧客からの問い合わせを効率的に管理
- **AI自動分類**: OpenAI GPTによるチケットの自動カテゴリ分類
- **回答生成**: 過去の事例とナレッジベースを活用したAI回答生成
- **ユーザー管理**: 顧客・エージェント・管理者の権限管理
- **ダッシュボード**: KPI・統計情報の可視化

### 技術スタック
- **フロントエンド**: Next.js 14, TypeScript, Tailwind CSS
- **バックエンド**: Node.js, Express.js, TypeScript
- **データベース**: PostgreSQL, Redis
- **AI**: OpenAI GPT-4, MCP (Model Context Protocol)
- **認証**: JWT, bcrypt
- **ツール**: Docker, Turbo (モノレポ)

## 🚀 クイックスタート

### 前提条件
- Node.js 18.0.0 以上
- npm 8.0.0 以上
- Docker & Docker Compose (推奨)

### セットアップ手順

#### 1. リポジトリのクローン
```bash
git clone <repository-url>
cd customer-support-system
```

#### 2. 依存関係のインストール
```bash
npm install
```

#### 3. 環境変数の設定
```bash
# 環境変数ファイルをコピー
cp .env.example .env.local

# 必要な値を設定（特に重要）
# - OpenAI API キー
# - データベース接続情報
# - JWT秘密鍵
```

#### 4. データベースの起動
```bash
# Docker Composeでデータベース起動
npm run docker:up

# データベースの準備完了を確認
docker-compose logs postgres
```

#### 5. データベースの初期化
```bash
# マイグレーション実行
npm run db:migrate

# 初期データ投入
npm run db:seed
```

#### 6. 開発サーバーの起動
```bash
# フロントエンド・バックエンド同時起動
npm run dev
```

#### 7. アクセス確認
- **フロントエンド**: http://localhost:3000
- **バックエンドAPI**: http://localhost:3001
- **pgAdmin** (DB管理): http://localhost:8080
- **Redis Commander**: http://localhost:8081

## 📁 プロジェクト構成

```
customer-support-system/
├── apps/
│   ├── api/          # バックエンドAPI
│   └── web/          # フロントエンドアプリ
├── packages/
│   ├── types/        # 共通型定義
│   ├── ui/           # 共通UIコンポーネント
│   └── utils/        # 共通ユーティリティ
├── tools/
│   ├── database/     # DB管理スクリプト
│   └── scripts/      # 開発用スクリプト
└── docs/             # ドキュメント
```

## 🔧 開発コマンド

### 基本コマンド
```bash
# 開発サーバー起動
npm run dev

# ビルド
npm run build

# 本番サーバー起動
npm run start

# テスト実行
npm run test

# リント実行
npm run lint

# 型チェック
npm run type-check
```

### データベース管理
```bash
# マイグレーション実行
npm run db:migrate

# 初期データ投入
npm run db:seed

# データベースリセット
npm run db:reset
```

### Docker操作
```bash
# コンテナ起動
npm run docker:up

# コンテナ停止
npm run docker:down

# ログ確認
npm run docker:logs
```

## 🌟 主要機能

### チケット管理
- チケット作成・編集・削除
- ステータス管理（オープン・進行中・解決済み・クローズ）
- 優先度設定（低・中・高・緊急）
- ファイル添付機能
- コメント・返信機能

### AI機能
- **自動分類**: チケット内容から最適なカテゴリを判定
- **感情分析**: 顧客の感情状態を分析
- **緊急度判定**: ビジネスへの影響度を自動評価
- **回答生成**: 過去事例とナレッジベースから適切な回答を生成
- **品質評価**: 生成された回答の品質を評価

### ユーザー管理
- **顧客**: 自分のチケットのみアクセス
- **エージェント**: 割り当てられたチケットを処理
- **管理者**: 全システムへのアクセス権限

## 🔐 セキュリティ

### 認証・認可
- JWT ベースの認証
- ロールベースアクセス制御（RBAC）
- セッション管理
- パスワードハッシュ化（bcrypt）

### データ保護
- 個人情報の暗号化
- 入力値検証・サニタイゼーション
- SQLインジェクション対策
- XSS攻撃対策

## 📊 監視・ログ

### ログ管理
- 構造化ログ（JSON形式）
- レベル別ログ出力（ERROR, WARN, INFO, DEBUG）
- 機密情報の自動マスキング

### メトリクス
- API レスポンス時間
- エラー率
- AI処理精度
- ユーザー行動分析

## 🧪 テスト

### テスト戦略
- **ユニットテスト**: 個別関数・クラスのテスト
- **統合テスト**: API エンドポイントのテスト
- **E2Eテスト**: ユーザーシナリオのテスト

### テスト実行
```bash
# 全テスト実行
npm run test

# カバレッジ付きテスト
npm run test:coverage

# 監視モード
npm run test:watch
```

## 🚢 デプロイメント

### 環境
- **開発**: ローカル開発環境
- **ステージング**: 本番同等テスト環境
- **本番**: 本番運用環境

### 本番デプロイ準備
1. 環境変数の本番用設定
2. データベースマイグレーション
3. SSL証明書の設定
4. 監視・アラート設定

## 📚 API仕様

### 認証
- `POST /api/auth/login` - ログイン
- `POST /api/auth/logout` - ログアウト
- `POST /api/auth/refresh` - トークン更新

### チケット管理
- `GET /api/tickets` - チケット一覧
- `POST /api/tickets` - チケット作成
- `GET /api/tickets/:id` - チケット詳細
- `PUT /api/tickets/:id` - チケット更新
- `POST /api/tickets/:id/responses` - 返信追加

### AI処理
- `POST /api/ai/analyze-ticket` - AI分析実行
- `GET /api/ai/analysis-result/:jobId` - 分析結果取得
- `POST /api/ai/generate-response` - AI回答生成

## 🤝 コントリビューション

### 開発ガイドライン
1. 新機能開発前にIssueを作成
2. feature/ ブランチで開発
3. Pull Request作成時にレビュー依頼
4. テストとリントを必ず実行
5. コミットメッセージは明確に記述

### コードスタイル
- TypeScript使用必須
- ESLint + Prettier による自動フォーマット
- 関数・クラスには適切なコメント
- テストカバレッジ80%以上維持

## 🐛 トラブルシューティング

### よくある問題

#### データベース接続エラー
```bash
# Dockerコンテナの状態確認
docker-compose ps

# ログ確認
docker-compose logs postgres

# コンテナ再起動
docker-compose restart postgres
```

#### ポート競合
```bash
# 使用中ポートの確認
lsof -i :3000
lsof -i :3001
lsof -i :5432

# プロセス終了
kill -9 <PID>
```

#### npm依存関係の問題
```bash
# キャッシュクリア
npm run clean
rm -rf node_modules
npm install
```

## 📄 ライセンス

このプロジェクトはMITライセンスの下で公開されています。

## 👥 チーム

- **プロジェクトリード**: [Your Name]
- **バックエンド開発**: [Backend Developer]
- **フロントエンド開発**: [Frontend Developer]
- **AI/ML エンジニア**: [AI Engineer]

## 📞 サポート

### 問い合わせ先
- **技術的質問**: GitHub Issues
- **一般的な質問**: [email@company.com]
- **緊急事態**: [emergency@company.com]

### ドキュメント
- [API仕様書](./docs/api/)
- [デプロイメントガイド](./docs/deployment/)
- [開発ガイド](./docs/development/)

---

**Happy Coding! 🚀**