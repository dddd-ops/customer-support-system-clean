"""
品質評価基準と閾値の設定
"""

from typing import Dict, Any, Tuple


# 品質評価の閾値設定
QUALITY_THRESHOLDS: Dict[str, Dict[str, Any]] = {
    "classification": {
        "min_confidence": 0.7,
        "require_reasoning": True,
        "valid_categories": [
            "technical_issue",
            "billing_question",
            "feature_request",
            "bug_report",
            "account_issue",
            "product_inquiry",
            "other"
        ]
    },
    "sentiment": {
        "min_score_range": (-1.0, 1.0),
        "label_consistency_check": True,
        "valid_labels": [
            "very_negative",
            "negative",
            "neutral",
            "positive",
            "very_positive"
        ]
    },
    "urgency": {
        "min_score_range": (0.0, 1.0),
        "valid_levels": ["low", "medium", "high", "critical"],
        "level_score_mapping": {
            "low": (0.0, 0.3),
            "medium": (0.3, 0.6),
            "high": (0.6, 0.8),
            "critical": (0.8, 1.0)
        }
    },
    "response_generation": {
        "min_length": 100,
        "max_length": 2000,
        "require_steps": True,
        "tone_check": True,
        "require_empathy": True,
        "min_helpfulness_score": 0.7
    },
    "similar_tickets": {
        "min_similarity_score": 0.5,
        "max_results": 5
    }
}


# LLM評価の閾値（QualityEvaluatorAgent用）
LLM_EVALUATION_THRESHOLDS: Dict[str, float] = {
    "consistency_min_score": 0.7,
    "tone_appropriateness_min_score": 0.7,
    "usefulness_min_score": 0.7,
    "overall_min_score": 0.7
}


# OpenAI API設定
OPENAI_CONFIG: Dict[str, Any] = {
    "model": "gpt-3.5-turbo",
    "temperature": 0.0,  # 一貫性のため低め
    "max_tokens": 2000,
    "json_mode": True,  # JSON構造化出力
    "timeout": 30.0,
    "max_retries": 3
}


# カテゴリ分類のFew-shot examples
CLASSIFICATION_EXAMPLES = [
    {
        "input": {
            "title": "ログインできない",
            "content": "パスワードを入力してもログインできません。エラーメッセージが表示されます。"
        },
        "output": {
            "category": "technical_issue",
            "confidence": 0.95,
            "reasoning": "ログイン機能に関する技術的な問題"
        }
    },
    {
        "input": {
            "title": "請求書の確認",
            "content": "先月の請求金額について確認したいです。"
        },
        "output": {
            "category": "billing_question",
            "confidence": 0.90,
            "reasoning": "請求に関する質問"
        }
    },
    {
        "input": {
            "title": "新機能の要望",
            "content": "モバイルアプリにダークモードを追加してほしいです。"
        },
        "output": {
            "category": "feature_request",
            "confidence": 0.85,
            "reasoning": "新機能の要望"
        }
    }
]


# 感情分析のラベル範囲マッピング
SENTIMENT_LABEL_RANGES: Dict[str, Tuple[float, float]] = {
    "very_negative": (-1.0, -0.6),
    "negative": (-0.6, -0.2),
    "neutral": (-0.2, 0.2),
    "positive": (0.2, 0.6),
    "very_positive": (0.6, 1.0)
}


def get_threshold(task_type: str) -> Dict[str, Any]:
    """タスクタイプに応じた閾値を取得"""
    return QUALITY_THRESHOLDS.get(task_type, {})


def get_llm_evaluation_threshold(evaluation_type: str) -> float:
    """LLM評価タイプに応じた閾値を取得"""
    return LLM_EVALUATION_THRESHOLDS.get(evaluation_type, 0.7)


def validate_sentiment_label_score(label: str, score: float) -> bool:
    """感情ラベルとスコアの一貫性をチェック"""
    if label not in SENTIMENT_LABEL_RANGES:
        return False
    min_score, max_score = SENTIMENT_LABEL_RANGES[label]
    return min_score <= score <= max_score


def validate_urgency_level_score(level: str, score: float) -> bool:
    """緊急度レベルとスコアの一貫性をチェック"""
    level_mapping = QUALITY_THRESHOLDS["urgency"]["level_score_mapping"]
    if level not in level_mapping:
        return False
    min_score, max_score = level_mapping[level]
    return min_score <= score <= max_score


