# Git履歴クリーンアップガイド

## 🚨 発見された問題

### 高リスク: Cognito IDがGit履歴に含まれている

**コミット**: `ea0e71c` - feat: Add Python AI microservice

**含まれているファイル**:
1. `apps/auth-service/src/services/cognito-jwt.service.ts`
   - `ap-northeast-1_N1tJXbg2w` (Cognito User Pool ID)
   - `6h59k4u23covrtm9bvf2ga4j3i` (Cognito Client ID)

2. `apps/frontend/src/lib/aws-config.ts`
   - `ap-northeast-1_N1tJXbg2w` (Cognito User Pool ID)
   - `6h59k4u23covrtm9bvf2ga4j3i` (Cognito Client ID)

3. `apps/auth-service/env.example`
   - 実際のCognito IDが含まれている可能性

**注意**: これらのファイルは既に修正済みですが、**Git履歴には古いバージョンが残っています**。

## 📋 対応方法

### 方法1: BFG Repo-Cleanerを使用（推奨）

BFG Repo-Cleanerは、Git履歴から機密情報を安全に削除するツールです。

#### 手順

1. **BFG Repo-Cleanerをダウンロード**
   ```bash
   # https://rtyley.github.io/bfg-repo-cleaner/ からダウンロード
   # または
   # Windows: choco install bfg
   # Mac: brew install bfg
   ```

2. **置換ファイルを作成**
   `replacements.txt`ファイルを作成：
   ```
   ap-northeast-1_N1tJXbg2w==>your-cognito-user-pool-id-placeholder
   6h59k4u23covrtm9bvf2ga4j3i==>your-cognito-client-id-placeholder
   ```

3. **リポジトリのバックアップ**
   ```bash
   git clone --mirror . ../customer-support-system-backup.git
   ```

4. **BFGを実行**
   ```bash
   java -jar bfg.jar --replace-text replacements.txt
   ```

5. **履歴をクリーンアップ**
   ```bash
   git reflog expire --expire=now --all
   git gc --prune=now --aggressive
   ```

6. **変更を確認**
   ```bash
   git log --all --full-history -S "ap-northeast-1_N1tJXbg2w"
   # 何も表示されなければ成功
   ```

### 方法2: git filter-branchを使用

BFGが使えない場合の代替方法：

```bash
# Cognito User Pool IDを置換
git filter-branch --force --index-filter \
  "git rm --cached --ignore-unmatch apps/auth-service/src/services/cognito-jwt.service.ts apps/frontend/src/lib/aws-config.ts apps/auth-service/env.example" \
  --prune-empty --tag-name-filter cat -- --all

# その後、修正済みのファイルを再コミット
```

### 方法3: 新しいリポジトリを作成（最も簡単）

1. **現在のコードを新しいディレクトリにコピー**
   ```bash
   cd ..
   mkdir customer-support-system-clean
   cp -r customer-support-system/* customer-support-system-clean/
   cd customer-support-system-clean
   ```

2. **Git履歴を削除**
   ```bash
   rm -rf .git
   ```

3. **新しいリポジトリとして初期化**
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Customer Support System (cleaned history)"
   ```

4. **新しいリモートリポジトリに接続**
   ```bash
   git remote add origin <new-repository-url>
   git push -u origin main
   ```

### 方法4: そのまま公開（推奨しない）

以下の条件を**すべて**満たす場合のみ：
- ✅ 既存のCognito User Poolを削除または無効化する予定
- ✅ 新しいCognito User Poolを作成する予定
- ✅ 公開リポジトリであることを理解している
- ✅ セキュリティリスクを理解している

**ただし、セキュリティベストプラクティスとしては推奨しません。**

## 🔒 Cognito User Poolの対応

### 既存のCognito User Poolを使用している場合

1. **新しいCognito User Poolを作成**
   - AWS Cognitoコンソールで新しいUser Poolを作成
   - 新しいClient IDを取得

2. **アプリケーションの設定を更新**
   - 環境変数を新しいIDに更新
   - アプリケーションを再デプロイ

3. **古いCognito User Poolを削除または無効化**
   - 既存のユーザーを移行済みであることを確認
   - 古いUser Poolを削除

### 既存のCognito User Poolを使用していない場合

- 問題ありません。Git履歴のクリーンアップのみ実施してください。

## 📝 クリーンアップ後の確認

### 1. Git履歴の再確認

```bash
# Cognito IDが含まれていないことを確認
git log --all --full-history -S "ap-northeast-1_N1tJXbg2w"
git log --all --full-history -S "6h59k4u23covrtm9bvf2ga4j3i"

# 何も表示されなければ成功
```

### 2. ファイルの確認

```bash
# 現在のファイルにCognito IDが含まれていないことを確認
grep -r "ap-northeast-1_N1tJXbg2w" apps/
grep -r "6h59k4u23covrtm9bvf2ga4j3i" apps/

# 何も表示されなければ成功
```

### 3. リモートリポジトリへの反映

クリーンアップ後、リモートリポジトリに強制プッシュが必要な場合：

```bash
# ⚠️ 注意: これは履歴を書き換えるため、チームメンバーと調整が必要
git push --force-with-lease origin main
```

## ⚠️ 重要な注意事項

1. **チームメンバーへの通知**
   - Git履歴を書き換えるため、チームメンバーに通知が必要
   - 全員が最新の履歴を取得する必要がある

2. **バックアップ**
   - クリーンアップ前に必ずバックアップを取得

3. **リモートリポジトリ**
   - 既にGitHubにプッシュしている場合、強制プッシュが必要
   - 公開リポジトリの場合は、新しいリポジトリを作成することを推奨

## 🎯 推奨アクション

1. **即座に実施**: Cognito User Poolのローテーション（既存のものを使用している場合）
2. **実施推奨**: Git履歴のクリーンアップ（方法1または方法3）
3. **確認**: その他の機密情報が含まれていないか最終確認

