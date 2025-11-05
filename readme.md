# Customer Support System - AWS Edition

## 🚀 プロジェクト概要

AWS Cognito認証とPython AIマイクロサービスを活用した、エンタープライズレベルのカスタマーサポートシステムです。

**モノレポ構成**で、フロントエンド、認証サービス、AIサービスを統合管理します。

## 🏗️ アーキテクチャ

### 認証サービス
- **AWS Cognito User Pool** - ユーザー認証・管理
- **Lambda Functions** - 認証フロー処理
- **API Gateway** - REST API
- **DynamoDB** - セッション管理

### AI マイクロサービス
- **Python + FastAPI** - AI処理API
- **OpenAI API / Anthropic Claude** - LLM統合
- **Redis** - キャッシュ・セッション
- **Docker + ECS/Fargate** - コンテナデプロイ

### フロントエンド
- **Next.js 14** - React フレームワーク
- **AWS Amplify** - 認証統合
- **Tailwind CSS** - UI フレームワーク

### CI/CD
- **GitHub Actions** - 自動化パイプライン
- **AWS CodePipeline** - デプロイメント
- **ECR** - Docker レジストリ
- **CloudFormation/CDK** - インフラ管理

## 📁 モノレポ構成

```
customer-support-aws/
├── apps/
│   ├── frontend/           # Next.js + AWS Amplify
│   │   ├── src/
│   │   ├── package.json
│   │   └── next.config.js
│   ├── auth-service/       # AWS Cognito + Lambda
│   │   ├── src/
│   │   ├── package.json
│   │   └── serverless.yml
│   └── ai-service/         # Python + FastAPI
│       ├── src/
│       ├── requirements.txt
│       ├── Dockerfile
│       └── main.py
├── packages/
│   ├── types/              # 共通型定義
│   │   ├── src/
│   │   └── package.json
│   ├── ui/                 # 共通UIコンポーネント
│   │   ├── src/
│   │   └── package.json
│   └── utils/              # 共通ユーティリティ
│       ├── src/
│       └── package.json
├── infrastructure/         # AWS CDK
│   ├── lib/
│   ├── bin/
│   └── package.json
├── .github/workflows/      # CI/CD
├── docs/                   # ドキュメント
├── package.json            # ルート設定
├── turbo.json             # Turbo設定
└── readme.md
```

## 🎯 学習目標

### AWS スキル
- [ ] Cognito User Pool 設定・管理
- [ ] Lambda Functions 開発・デプロイ
- [ ] API Gateway 設定・統合
- [ ] DynamoDB 設計・運用
- [ ] ECS/Fargate コンテナ管理
- [ ] CloudFormation/CDK インフラ管理

### Python AI スキル
- [ ] FastAPI フレームワーク
- [ ] OpenAI API 統合
- [ ] LangChain フレームワーク
- [ ] マイクロサービス設計
- [ ] Docker コンテナ化
- [ ] Redis キャッシュ戦略

### DevOps スキル
- [ ] GitHub Actions CI/CD
- [ ] AWS CodePipeline
- [ ] インフラ as Code
- [ ] 監視・ログ管理
- [ ] セキュリティベストプラクティス

### モノレポ管理
- [ ] Turbo ビルドシステム
- [ ] 依存関係管理
- [ ] コード共有戦略
- [ ] 一括デプロイパイプライン

## 🚀 クイックスタート

### 前提条件
- Node.js 18+
- Python 3.11+
- AWS CLI 設定済み
- Docker インストール済み

### セットアップ
```bash
# 1. リポジトリクローン
git clone <repository-url>
cd customer-support-aws

# 2. 依存関係インストール
npm install

# 3. 開発環境起動
npm run dev

# 4. 個別サービス起動
npm run dev:frontend    # フロントエンド
npm run dev:auth        # 認証サービス
npm run dev:ai          # AIサービス

# 5. インフラデプロイ
cd infrastructure
npm install
cdk deploy
```

## 📚 学習リソース

### AWS
- [AWS Cognito 公式ドキュメント](https://docs.aws.amazon.com/cognito/)
- [AWS Lambda 開発者ガイド](https://docs.aws.amazon.com/lambda/)
- [AWS CDK 開発者ガイド](https://docs.aws.amazon.com/cdk/)

### Python AI
- [FastAPI 公式ドキュメント](https://fastapi.tiangolo.com/)
- [LangChain ドキュメント](https://python.langchain.com/)
- [OpenAI API リファレンス](https://platform.openai.com/docs)

### DevOps
- [GitHub Actions ドキュメント](https://docs.github.com/actions)
- [AWS CodePipeline ユーザーガイド](https://docs.aws.amazon.com/codepipeline/)

### モノレポ
- [Turbo 公式ドキュメント](https://turbo.build/repo/docs)
- [Nx 公式ドキュメント](https://nx.dev/)

## 🎓 即戦力スキル習得

このプロジェクトを完了することで、以下の即戦力スキルを習得できます：

- **AWS クラウドエンジニア** - Cognito, Lambda, ECS 運用
- **Python AI エンジニア** - FastAPI, LLM 統合, マイクロサービス
- **DevOps エンジニア** - CI/CD, インフラ自動化, 監視
- **フルスタックエンジニア** - フロントエンド + バックエンド + インフラ
- **モノレポ管理** - 大規模プロジェクトの効率的な管理

## 📞 サポート

質問や問題がある場合は、GitHub Issues でお気軽にお声がけください。

---

**🎉 エンタープライズレベルのスキルを身につけて、即戦力エンジニアを目指しましょう！**