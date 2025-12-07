# Dockerでテストを実行するスクリプト
# 使用方法: .\run_test_docker.ps1

param(
    [Parameter(Mandatory=$false)]
    [string]$OpenAIApiKey = $env:OPENAI_API_KEY
)

if (-not $OpenAIApiKey) {
    Write-Host "エラー: OPENAI_API_KEYが設定されていません" -ForegroundColor Red
    Write-Host ""
    Write-Host "以下のいずれかの方法でAPIキーを設定してください:" -ForegroundColor Yellow
    Write-Host "1. 環境変数として設定: `$env:OPENAI_API_KEY='your_key_here'" -ForegroundColor Yellow
    Write-Host "2. スクリプト実行時に指定: .\run_test_docker.ps1 -OpenAIApiKey 'your_key_here'" -ForegroundColor Yellow
    Write-Host "3. .envファイルを作成（apps/ai-service/.env）" -ForegroundColor Yellow
    exit 1
}

Write-Host "Dockerコンテナでテストを実行します..." -ForegroundColor Green
Write-Host ""

docker run --rm -e OPENAI_API_KEY=$OpenAIApiKey ai-service:test

