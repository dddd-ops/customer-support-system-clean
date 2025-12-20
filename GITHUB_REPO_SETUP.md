# GitHubリポジトリ作成・紐づけ手順

## 📋 手順

### ステップ1: GitHubで新しいリポジトリを作成

1. **GitHubにログイン**
   - https://github.com にアクセス
   - ログイン

2. **新しいリポジトリを作成**
   - 右上の「+」ボタンをクリック
   - 「New repository」を選択

3. **リポジトリ情報を入力**
   - **Repository name**: `customer-support-system`（または任意の名前）
   - **Description**: `Customer Support System - AI-powered ticket management system`
   - **Visibility**: 
     - ✅ **Public**（公開リポジトリ）
     - ⚠️ **Private**（非公開リポジトリ）
   - **重要**: 以下のチェックボックスは**すべて外す**
     - ❌ Add a README file
     - ❌ Add .gitignore
     - ❌ Choose a license
   - 「Create repository」をクリック

4. **リポジトリURLをコピー**
   - 作成後、表示されるURLをコピー
   - `https://github.com/YOUR_USERNAME/customer-support-system.git`
   - または
   - `git@github.com:YOUR_USERNAME/customer-support-system.git`

### ステップ2: ローカルリポジトリと接続

以下のコマンドを実行します（リポジトリURLは実際のものに置き換えてください）：

```powershell
# 新しいリポジトリのディレクトリに移動
cd C:\Users\newdo\Desktop\projects\customer-support-system-clean

# リモートリポジトリを追加
git remote add origin https://github.com/YOUR_USERNAME/customer-support-system.git

# ブランチ名をmainに変更（既にmainの場合は不要）
git branch -M main

# リモートリポジトリにプッシュ
git push -u origin main
```

### ステップ3: 確認

GitHubのWebページをリロードして、ファイルが表示されることを確認してください。

---

## 🔧 トラブルシューティング

### エラー: "remote origin already exists"

既にリモートが設定されている場合：

```powershell
# 既存のリモートを確認
git remote -v

# 既存のリモートを削除
git remote remove origin

# 新しいリモートを追加
git remote add origin https://github.com/YOUR_USERNAME/customer-support-system.git
```

### エラー: "authentication failed"

認証が必要な場合：

1. **Personal Access Tokenを使用**（推奨）
   - GitHub Settings → Developer settings → Personal access tokens → Tokens (classic)
   - 新しいトークンを作成（`repo`権限が必要）
   - パスワードの代わりにトークンを使用

2. **または、Git Credential Managerを使用**
   ```powershell
   git config --global credential.helper manager-core
   ```

### エラー: "branch 'main' does not exist"

ブランチ名が異なる場合：

```powershell
# 現在のブランチ名を確認
git branch

# ブランチ名を変更
git branch -M main
```

---

## ✅ 完了後の確認

1. **GitHubのWebページで確認**
   - ファイルが正しく表示されているか
   - コミット履歴が1つだけ（Initial commit）であることを確認

2. **機密情報の最終確認**
   ```powershell
   # Cognito IDが含まれていないことを確認
   Select-String -Path "apps\**\*.ts" -Pattern "ap-northeast-1_N1tJXbg2w"
   Select-String -Path "apps\**\*.tsx" -Pattern "ap-northeast-1_N1tJXbg2w"
   # 何も表示されなければ成功
   ```

---

## 📝 注意事項

- **リポジトリ名**: GitHubで作成するリポジトリ名は、ローカルのディレクトリ名と一致している必要はありません
- **公開設定**: Publicリポジトリにした場合、誰でもコードを見ることができます
- **機密情報**: `.env`ファイルや機密情報は`.gitignore`で除外されているため、プッシュされません





