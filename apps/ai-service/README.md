# AI Service (Python + FastAPI)

商用レベルの構成で実装したAIマイクロサービス。FastAPI + OpenAI統合、ヘルスチェック、構成/ログ/例外ハンドラ、基本分析API（分類/感情/緊急度/類似検索）。

## Endpoints
- GET /health: ヘルスチェック
- POST /v1/analysis: AI分析実行（analysis_types: classification|sentiment|urgency|similar_tickets）

## 環境変数
- OPENAI_API_KEY (必須)
- OPENAI_MODEL (既定: gpt-3.5-turbo)
- LOG_LEVEL (既定: info)
- SERVICE_PORT (既定: 8080)

## ローカル実行
```bash
cd apps/ai-service
python -m venv .venv && . .venv/Scripts/activate  # Windows PowerShell
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8080
```

## Docker
```bash
# ビルド
docker build -t ai-service:local -f Dockerfile .
# 実行
docker run -e OPENAI_API_KEY=*** -p 8080:8080 ai-service:local
```




