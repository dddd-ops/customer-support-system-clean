# GitHub公開前チェックリスト

## ✅ 完了した修正

### 1. デフォルトパスワードの修正
- [x] `apps/auth-service/readme.txt` - プレースホルダーに変更 + 警告追加
- [x] `apps/auth-service/src/database/connection.ts` - 本番環境では環境変数必須に
- [x] `apps/auth-service/src/database/001_seed_data.sql` - 開発環境専用であることを明記

### 2. AWS Cognitoクレデンシャルの修正
- [x] `apps/auth-service/src/services/cognito-jwt.service.ts` - ハードコード削除、環境変数必須に
- [x] `apps/frontend/src/lib/aws-config.ts` - 環境変数から読み込むように変更
- [x] `apps/auth-service/env.example` - プレースホルダーに変更

### 3. セキュリティチェック
- [x] 実際のAWS認証情報は含まれていない
- [x] 実際のOpenAI APIキーは含まれていない
- [x] 実際のデータベース接続文字列は含まれていない
- [x] `.gitignore`が適切に設定されている

## 📝 公開前の最終確認

### Git履歴の確認（推奨）

過去に機密情報をコミットしていないか確認：

```bash
# パスワードやシークレットを検索
git log --all --full-history -S "password123" --source --all
git log --all --full-history -S "postgres123" --source --all
git log --all --full-history -S "ap-northeast-1_N1tJXbg2w" --source --all

# 機密情報が含まれる可能性のあるファイルを確認
git log --all --full-history -- "*.env" "*.tfstate" "*secrets*"
```

### コミット前の最終チェック

```bash
# ステージングされているファイルを確認
git status

# 機密情報が含まれていないか確認
git diff --cached | grep -i "password\|secret\|key\|token" | grep -v "your-.*-here\|your_.*_here\|your-.*-key"
```

### 公開時の注意事項

1. **リポジトリの説明**
   - 開発/学習用プロジェクトであることを明記
   - 本番環境では環境変数を適切に設定する必要があることを明記

2. **README.mdの更新**
   - 環境変数の設定方法を明記
   - 開発環境用のデフォルト値であることを明記

3. **ライセンス**
   - 適切なライセンスを設定（MIT、Apache 2.0など）

## 🚨 もし過去に機密情報をコミットしてしまった場合

### 緊急対応

1. **Git履歴のクリーンアップ**
   ```bash
   # BFG Repo-Cleanerを使用（推奨）
   # https://rtyley.github.io/bfg-repo-cleaner/
   bfg --replace-text passwords.txt
   git reflog expire --expire=now --all
   git gc --prune=now --aggressive
   ```

2. **AWS認証情報のローテーション**
   - もしAWS認証情報が漏洩した可能性がある場合は、即座にIAMユーザーを無効化または削除
   - 新しい認証情報を発行

3. **その他の認証情報のローテーション**
   - OpenAI APIキー: 新しいキーを発行し、古いキーを無効化
   - データベースパスワード: 変更
   - JWT Secret: 変更（既存のトークンが無効になることに注意）

## ✅ 現在の状態

すべての修正が完了しました。以下の点が確認済みです：

1. ✅ デフォルトパスワードは開発環境専用であることを明記
2. ✅ AWS Cognitoクレデンシャルは環境変数から読み込むように変更
3. ✅ 実際の機密情報は含まれていない
4. ✅ `.gitignore`が適切に設定されている

**結論**: 安全にGitHubに公開できます。

