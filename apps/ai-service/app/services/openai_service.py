from openai import OpenAI
from app.core.config import settings


class OpenAIService:
    def __init__(self) -> None:
        if not settings.OPENAI_API_KEY:
            raise RuntimeError("OPENAI_API_KEY is required")
        self._client = OpenAI(api_key=settings.OPENAI_API_KEY)

    def classify(self, text: str) -> dict:
        prompt = f"""
        Classify the following support ticket into a category.
        Return JSON with keys: category, confidence.
        Text: {text}
        """.strip()
        _ = self._client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.0,
        )
        # ここではダミーの固定レスポンス（学習用）
        return {"category": "technical_issue", "confidence": 0.85}

    def sentiment(self, text: str) -> dict:
        return {"overall_score": 0.2, "label": "neutral"}

    def urgency(self, text: str) -> dict:
        return {"score": 0.6, "level": "high"}

    def similar_tickets(self, text: str) -> list[dict]:
        return [
            {"id": 101, "ticket_number": "T-000101", "title": "Login issue", "similarity_score": 0.78}
        ]




