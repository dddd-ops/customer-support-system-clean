# 動作確認テスト実行スクリプト
# 使用方法: .\run_test.ps1

param(
    [Parameter(Mandatory=$false)]
    [switch]$Docker = $false
)

$ErrorActionPreference = "Stop"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "AI Service 動作確認テスト" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# .envファイルの確認
$envFile = Join-Path $PSScriptRoot ".env"
if (-not (Test-Path $envFile)) {
    Write-Host "エラー: .envファイルが見つかりません" -ForegroundColor Red
    Write-Host "場所: $envFile" -ForegroundColor Yellow
    Write-Host ""
    Write-Host ".envファイルを作成して、OPENAI_API_KEYを設定してください。" -ForegroundColor Yellow
    exit 1
}

# .envファイルから環境変数を読み込む
$envContent = Get-Content $envFile
$envVars = @{}
foreach ($line in $envContent) {
    if ($line -match '^\s*([^#][^=]+)=(.*)$') {
        $key = $matches[1].Trim()
        $value = $matches[2].Trim()
        if ($key -and $value) {
            $envVars[$key] = $value
        }
    }
}

# OPENAI_API_KEYの確認
if (-not $envVars.ContainsKey("OPENAI_API_KEY") -or $envVars["OPENAI_API_KEY"] -eq "your_openai_api_key_here") {
    Write-Host "エラー: OPENAI_API_KEYが設定されていません" -ForegroundColor Red
    Write-Host ".envファイルでOPENAI_API_KEYを設定してください。" -ForegroundColor Yellow
    exit 1
}

Write-Host "✅ .envファイルが見つかりました" -ForegroundColor Green
Write-Host ""

if ($Docker) {
    Write-Host "Dockerコンテナでテストを実行します..." -ForegroundColor Cyan
    Write-Host ""
    
    # Dockerイメージの確認
    $imageExists = docker images ai-service:test -q
    if (-not $imageExists) {
        Write-Host "Dockerイメージをビルドします..." -ForegroundColor Yellow
        docker build -t ai-service:test -f Dockerfile.test .
        if ($LASTEXITCODE -ne 0) {
            Write-Host "エラー: Dockerイメージのビルドに失敗しました" -ForegroundColor Red
            exit 1
        }
    }
    
    # 環境変数をDockerに渡す
    $dockerEnvArgs = @()
    foreach ($key in $envVars.Keys) {
        $dockerEnvArgs += "-e"
        $dockerEnvArgs += "$key=$($envVars[$key])"
    }
    
    Write-Host "テストを実行中..." -ForegroundColor Cyan
    Write-Host ""
    
    docker run --rm @dockerEnvArgs ai-service:test
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "✅ すべてのテストが成功しました！" -ForegroundColor Green
    } else {
        Write-Host ""
        Write-Host "❌ 一部のテストが失敗しました" -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "ローカル環境でテストを実行します..." -ForegroundColor Cyan
    Write-Host ""
    
    # 環境変数を設定
    foreach ($key in $envVars.Keys) {
        [Environment]::SetEnvironmentVariable($key, $envVars[$key], "Process")
    }
    
    # Pythonの確認
    $pythonCmd = Get-Command python -ErrorAction SilentlyContinue
    if (-not $pythonCmd) {
        Write-Host "エラー: Pythonが見つかりません" -ForegroundColor Red
        Write-Host "Pythonをインストールするか、-Dockerオプションを使用してください。" -ForegroundColor Yellow
        exit 1
    }
    
    # 仮想環境の確認
    $venvPath = Join-Path $PSScriptRoot ".venv"
    if (Test-Path $venvPath) {
        Write-Host "仮想環境を有効化します..." -ForegroundColor Cyan
        & "$venvPath\Scripts\Activate.ps1"
    } else {
        Write-Host "警告: 仮想環境が見つかりません" -ForegroundColor Yellow
        Write-Host "グローバルPython環境を使用します" -ForegroundColor Yellow
    }
    
    Write-Host "テストを実行中..." -ForegroundColor Cyan
    Write-Host ""
    
    python test_manual.py
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "✅ すべてのテストが成功しました！" -ForegroundColor Green
    } else {
        Write-Host ""
        Write-Host "❌ 一部のテストが失敗しました" -ForegroundColor Red
        exit 1
    }
}

