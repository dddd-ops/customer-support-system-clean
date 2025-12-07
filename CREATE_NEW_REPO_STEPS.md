# 新しいリポジトリ作成手順

## 手順

### 1. 現在のディレクトリを確認
```powershell
pwd
# 現在のパスを確認
```

### 2. 新しいディレクトリにコードをコピー
```powershell
cd ..
mkdir customer-support-system-clean
xcopy /E /I /Y customer-support-system customer-support-system-clean
```

### 3. 新しいディレクトリに移動
```powershell
cd customer-support-system-clean
```

### 4. Git履歴を削除
```powershell
Remove-Item -Recurse -Force .git
```

### 5. 新しいGitリポジトリとして初期化
```powershell
git init
git add .
git commit -m "Initial commit: Customer Support System (cleaned history)"
```

### 6. 新しいGitHubリポジトリを作成
- GitHubで新しいリポジトリを作成
- リポジトリ名: `customer-support-system`（または任意の名前）

### 7. リモートリポジトリに接続
```powershell
git remote add origin https://github.com/your-username/customer-support-system.git
git branch -M main
git push -u origin main
```

## 注意事項

1. **元のディレクトリのバックアップ**
   - 元のディレクトリはそのまま残しておくことを推奨
   - 問題がなければ後で削除可能

2. **未コミットの変更**
   - 現在の変更をコミットしてから実行することを推奨
   - または、新しいディレクトリにコピー後にコミット

3. **環境変数ファイル**
   - `.env`ファイルはコピーされない（`.gitignore`に含まれているため）
   - 必要に応じて手動でコピー

4. **GitHubリポジトリ**
   - 新しいリポジトリを作成してから、リモートを追加

## 実行後の確認

```powershell
# Git履歴にCognito IDが含まれていないことを確認
git log --all --full-history -S "ap-northeast-1_N1tJXbg2w"
# 何も表示されなければ成功

# 現在のファイルにCognito IDが含まれていないことを確認
Select-String -Path "apps\**\*.ts" -Pattern "ap-northeast-1_N1tJXbg2w"
Select-String -Path "apps\**\*.tsx" -Pattern "ap-northeast-1_N1tJXbg2w"
# 何も表示されなければ成功
```

