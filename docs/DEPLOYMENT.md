# 🚀 Customer Support System - デプロイメントガイド

AI搭載のカスタマーサポートシステムのデプロイメント手順書です。

## 📋 デプロイメント概要

### アーキテクチャ
```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│    Nginx    │───▶│   Next.js   │───▶│   Express   │
│ (Port 80)   │    │  (Port 3000)│    │ (Port 3001) │
└─────────────┘    └─────────────┘    └─────────────┘
                            │                   │
                            ▼                   ▼
                   ┌─────────────┐    ┌─────────────┐
                   │ PostgreSQL  │    │    Redis    │
                   │ (Port 5432) │    │ (Port 6379) │
                   └─────────────┘    └─────────────┘
```

## 🔧 前提条件

### システム要件
- **OS**: Linux (Ubuntu 20.04+ 推奨)
- **Memory**: 最小 2GB RAM (推奨 4GB以上)
- **Storage**: 最小 10GB 空き容量
- **CPU**: 最小 2コア (推奨 4コア以上)

### 必要なソフトウェア
```bash
# Docker & Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
sudo usermod -aG docker $USER

# Docker Compose (v2)
sudo apt update
sudo apt install docker-compose-plugin
```

## 🚀 クイックデプロイ

### 1. プロジェクトのクローン
```bash
git clone <repository-url>
cd customer-support-system
```

### 2. 環境変数の設定
```bash
# 本番用環境変数ファイルの作成
cp .env.example .env.prod

# 重要な設定項目を編集
nano .env.prod
```

**必須設定項目:**
```env
# データベース
POSTGRES_PASSWORD=your_secure_postgres_password

# Redis
REDIS_PASSWORD=your_secure_redis_password

# JWT認証
JWT_SECRET=your_very_long_jwt_secret_key_here

# 暗号化
ENCRYPTION_KEY=your_32_character_encryption_key

# OpenAI (オプション)
OPENAI_API_KEY=sk-your-openai-api-key
```

### 3. 本番環境での起動
```bash
# 本番環境でのビルド・起動
docker-compose -f docker-compose.prod.yml --env-file .env.prod up -d --build

# ログ確認
docker-compose -f docker-compose.prod.yml logs -f
```

### 4. 動作確認
```bash
# ヘルスチェック
curl http://localhost/health
curl http://localhost/api/health

# サービス状態確認
docker-compose -f docker-compose.prod.yml ps
```

## 🛠️ 開発環境セットアップ

### 開発環境の起動
```bash
# 開発用データベースの起動
docker-compose up -d

# 依存関係のインストール
npm install

# 開発サーバーの起動
npm run dev
```

### 開発用アクセスURL
- **フロントエンド**: http://localhost:3000
- **API**: http://localhost:3001
- **pgAdmin**: http://localhost:8080 (admin@example.com / admin123)
- **Redis Commander**: http://localhost:8081

## 🔒 セキュリティ設定

### 環境変数のセキュリティ
```bash
# .env.prodファイルの権限設定
chmod 600 .env.prod

# 所有者のみ読み取り可能に設定
chown root:root .env.prod
```

### ファイアウォール設定 (UFW)
```bash
# 基本設定
sudo ufw default deny incoming
sudo ufw default allow outgoing

# 必要なポートのみ開放
sudo ufw allow 22/tcp   # SSH
sudo ufw allow 80/tcp   # HTTP
sudo ufw allow 443/tcp  # HTTPS

# 有効化
sudo ufw enable
```

### SSL証明書の設定 (Let's Encrypt)
```bash
# Certbotのインストール
sudo apt install certbot

# SSL証明書の取得
sudo certbot certonly --standalone -d your-domain.com

# 証明書をコピー
sudo cp /etc/letsencrypt/live/your-domain.com/fullchain.pem ./ssl/certificate.crt
sudo cp /etc/letsencrypt/live/your-domain.com/privkey.pem ./ssl/private.key

# nginx設定でHTTPS有効化（nginx.confのコメントアウト部分を有効化）
```

## 📊 監視・メンテナンス

### ログの確認
```bash
# アプリケーションログ
docker-compose -f docker-compose.prod.yml logs -f web
docker-compose -f docker-compose.prod.yml logs -f api

# nginxログ
docker exec customer-support-nginx tail -f /var/log/nginx/access.log
docker exec customer-support-nginx tail -f /var/log/nginx/error.log
```

### データベースバックアップ
```bash
# 自動バックアップスクリプト
cat > backup.sh << 'EOF'
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
docker exec customer-support-db-prod pg_dump -U postgres customer_support > "backup_${DATE}.sql"
gzip "backup_${DATE}.sql"
# 古いバックアップを削除（7日以上前）
find . -name "backup_*.sql.gz" -mtime +7 -delete
EOF

chmod +x backup.sh

# Cronで毎日実行
echo "0 2 * * * /path/to/backup.sh" | crontab -
```

### システムリソース監視
```bash
# コンテナリソース使用量
docker stats

# システム全体の監視
htop
df -h
free -m
```

## 🔄 更新・デプロイ

### ゼロダウンタイムデプロイ
```bash
# 新しいイメージのビルド
docker-compose -f docker-compose.prod.yml build

# ローリングアップデート
docker-compose -f docker-compose.prod.yml up -d --no-deps web
docker-compose -f docker-compose.prod.yml up -d --no-deps api

# 古いイメージのクリーンアップ
docker image prune -f
```

## 🐛 トラブルシューティング

### よくある問題と解決方法

#### コンテナが起動しない
```bash
# エラーログを確認
docker-compose -f docker-compose.prod.yml logs <service_name>

# コンテナの状態確認
docker ps -a
```

#### データベース接続エラー
```bash
# データベースコンテナの状態確認
docker exec customer-support-db-prod pg_isready -U postgres

# 接続テスト
docker exec -it customer-support-db-prod psql -U postgres -d customer_support
```

#### 高負荷時の対応
```bash
# APIサーバーのスケールアップ
docker-compose -f docker-compose.prod.yml up -d --scale api=3

# nginxの設定更新（upstream設定にサーバー追加）
```

#### ディスク容量不足
```bash
# Dockerの不要データ削除
docker system prune -a

# ログローテーション設定確認
docker-compose -f docker-compose.prod.yml config
```

## 📈 パフォーマンス最適化

### データベース最適化
```sql
-- 接続数制限
ALTER SYSTEM SET max_connections = 100;

-- メモリ設定
ALTER SYSTEM SET shared_buffers = '512MB';
ALTER SYSTEM SET effective_cache_size = '1GB';

-- 設定の反映
SELECT pg_reload_conf();
```

### Redis最適化
```bash
# Redisメモリ使用量の確認
docker exec customer-support-redis-prod redis-cli INFO memory

# キー数の確認
docker exec customer-support-redis-prod redis-cli INFO keyspace
```

## 🚨 緊急時対応

### サービス復旧手順
```bash
# 1. 全サービス停止
docker-compose -f docker-compose.prod.yml down

# 2. バックアップからデータベース復旧
zcat backup_YYYYMMDD_HHMMSS.sql.gz | docker exec -i customer-support-db-prod psql -U postgres -d customer_support

# 3. サービス再起動
docker-compose -f docker-compose.prod.yml up -d

# 4. 動作確認
curl http://localhost/health
```

### ロールバック手順
```bash
# 前のバージョンのイメージに戻す
docker tag customer-support-web:previous customer-support-web:latest
docker tag customer-support-api:previous customer-support-api:latest

# サービス再起動
docker-compose -f docker-compose.prod.yml up -d --force-recreate
```

## 📞 サポート

### 技術サポート
- **GitHub Issues**: プロジェクトのGitHubリポジトリ
- **ドキュメント**: `./docs/` ディレクトリ
- **ログ**: Docker Composeログを確認

### 緊急連絡先
- **システム管理者**: [admin@your-company.com]
- **開発チーム**: [dev@your-company.com]

---

## 📄 ライセンス

このプロジェクトはMITライセンスの下で公開されています。

**Happy Deploying! 🚀**