"""
Task Executor Agent - タスク実行AIエージェント
OpenAI APIを使用して、チケット分析タスクを実行する
"""

import time
from typing import Dict, Any, Optional
from datetime import datetime
from loguru import logger

from app.services.openai_service import OpenAIService
from app.models.agent_schemas import Task, TaskResult, AgentFeedback
from app.models.context_schemas import EnrichedTicketContext


class TaskExecutorAgent:
    """タスク実行AIエージェント"""
    
    def __init__(self, openai_service: OpenAIService):
        self.openai_service = openai_service
        self.logger = logger
    
    async def execute_task(self, task: Task, feedback: Optional[AgentFeedback] = None) -> TaskResult:
        """
        タスクを実行
        
        Args:
            task: 実行するタスク
            feedback: 前回の評価結果からのフィードバック（再実行時）
        
        Returns:
            TaskResult: タスク実行結果
        """
        start_time = time.time()
        task_id = task.id
        
        self.logger.info("Task executor started", task_id=task_id, task_type=task.type)
        
        try:
            # フィードバックがある場合は、それを考慮してプロンプトを調整
            prompt = self._build_prompt(task, feedback)
            
            # タスクタイプに応じた実行
            if task.type == "classification":
                result = await self._execute_classification(task, prompt)
            elif task.type == "sentiment":
                result = await self._execute_sentiment(task, prompt)
            elif task.type == "urgency":
                result = await self._execute_urgency(task, prompt)
            elif task.type == "similar_tickets":
                result = await self._execute_similar_tickets(task, prompt)
            elif task.type == "comprehensive":
                result = await self._execute_comprehensive(task, prompt)
            else:
                raise ValueError(f"Unknown task type: {task.type}")
            
            execution_time_ms = int((time.time() - start_time) * 1000)
            
            task_result = TaskResult(
                task_id=task_id,
                success=True,
                result=result,
                execution_time_ms=execution_time_ms,
                timestamp=datetime.utcnow()
            )
            
            self.logger.info(
                "Task executor completed",
                task_id=task_id,
                execution_time_ms=execution_time_ms
            )
            
            return task_result
            
        except Exception as e:
            execution_time_ms = int((time.time() - start_time) * 1000)
            
            self.logger.error(
                "Task executor failed",
                task_id=task_id,
                error=str(e),
                execution_time_ms=execution_time_ms
            )
            
            return TaskResult(
                task_id=task_id,
                success=False,
                error=str(e),
                execution_time_ms=execution_time_ms,
                timestamp=datetime.utcnow()
            )
    
    def _build_prompt(self, task: Task, feedback: Optional[AgentFeedback]) -> str:
        """プロンプト構築（フィードバックを考慮）"""
        base_prompt = f"""
Analyze the following support ticket:
Title: {task.ticket_title}
Content: {task.ticket_content}
"""
        
        # コンテキスト情報を追加
        if task.context:
            context = task.context
            if isinstance(context, dict):
                if context.get("customer_context"):
                    customer = context["customer_context"]
                    if customer.get("profile"):
                        base_prompt += f"\nCustomer: {customer['profile'].get('name', 'Unknown')} (Tier: {customer['profile'].get('tier', 'standard')})\n"
            
            if context.get("similar_tickets"):
                base_prompt += f"\nSimilar tickets found: {len(context['similar_tickets'])}\n"
        
        # フィードバックがある場合は追加
        if feedback and not feedback.passed:
            base_prompt += f"\n\nPrevious feedback:\n{feedback.feedback_message}\n"
            if feedback.specific_issues:
                base_prompt += f"Issues to address:\n" + "\n".join(f"- {issue}" for issue in feedback.specific_issues)
            if feedback.suggested_improvements:
                base_prompt += f"\nSuggested improvements:\n" + "\n".join(f"- {improvement}" for improvement in feedback.suggested_improvements)
            base_prompt += "\n\nPlease improve your analysis based on the feedback above.\n"
        
        return base_prompt.strip()
    
    async def _execute_classification(self, task: Task, prompt: str) -> Dict[str, Any]:
        """分類タスク実行"""
        # 実際のOpenAI API呼び出し（現在はダミー実装）
        # 本番では、OpenAI APIを呼び出してJSONレスポンスを取得
        
        enhanced_prompt = f"""
{prompt}

Classify this ticket into a category. Return a JSON object with:
- category: string (e.g., "technical_issue", "billing_question", "feature_request")
- confidence: float (0.0-1.0)
- reasoning: string (brief explanation)
"""
        
        # ここでは学習用のダミー実装
        # 本番では: response = await self.openai_service._client.chat.completions.create(...)
        
        return {
            "category": "technical_issue",
            "confidence": 0.85,
            "reasoning": "The ticket describes a technical problem with login functionality."
        }
    
    async def _execute_sentiment(self, task: Task, prompt: str) -> Dict[str, Any]:
        """感情分析タスク実行"""
        enhanced_prompt = f"""
{prompt}

Analyze the sentiment of this ticket. Return a JSON object with:
- overall_score: float (-1.0 to 1.0, negative to positive)
- label: string ("very_negative", "negative", "neutral", "positive", "very_positive")
"""
        
        return {
            "overall_score": 0.2,
            "label": "neutral"
        }
    
    async def _execute_urgency(self, task: Task, prompt: str) -> Dict[str, Any]:
        """緊急度判定タスク実行"""
        enhanced_prompt = f"""
{prompt}

Assess the urgency of this ticket. Return a JSON object with:
- score: float (0.0-1.0, higher is more urgent)
- level: string ("low", "medium", "high", "critical")
- business_impact: string (brief assessment)
"""
        
        # コンテキストから顧客ティアを考慮
        urgency_score = 0.5
        if task.context:
            customer_tier = task.context.get("customer_context", {}).get("profile", {}).get("tier", "standard")
            if customer_tier == "premium":
                urgency_score += 0.2
            elif customer_tier == "enterprise":
                urgency_score += 0.3
        
        level = "medium"
        if urgency_score >= 0.8:
            level = "critical"
        elif urgency_score >= 0.6:
            level = "high"
        elif urgency_score < 0.3:
            level = "low"
        
        return {
            "score": urgency_score,
            "level": level,
            "business_impact": "Medium impact on customer experience"
        }
    
    async def _execute_similar_tickets(self, task: Task, prompt: str) -> Dict[str, Any]:
        """類似チケット検索タスク実行"""
        enhanced_prompt = f"""
{prompt}

Find similar tickets. Return a JSON array with objects containing:
- id: int
- ticket_number: string
- title: string
- similarity_score: float (0.0-1.0)
"""
        
        # コンテキストから類似チケット情報を取得
        similar_tickets = []
        if task.context and task.context.get("similar_tickets"):
            for ticket in task.context["similar_tickets"]:
                similar_tickets.append({
                    "id": ticket.get("id", 0),
                    "ticket_number": f"T-{ticket.get('id', 0):06d}",
                    "title": ticket.get("title", ""),
                    "similarity_score": ticket.get("similarity_score", 0.0)
                })
        
        return {
            "similar_tickets": similar_tickets[:5]  # 最大5件
        }
    
    async def _execute_comprehensive(self, task: Task, prompt: str) -> Dict[str, Any]:
        """包括的分析タスク実行"""
        # すべての分析タイプを並行実行
        import asyncio
        
        classification_task = Task(
            id=f"{task.id}_classification",
            type="classification",
            ticket_id=task.ticket_id,
            ticket_title=task.ticket_title,
            ticket_content=task.ticket_content,
            context=task.context
        )
        
        sentiment_task = Task(
            id=f"{task.id}_sentiment",
            type="sentiment",
            ticket_id=task.ticket_id,
            ticket_title=task.ticket_title,
            ticket_content=task.ticket_content,
            context=task.context
        )
        
        urgency_task = Task(
            id=f"{task.id}_urgency",
            type="urgency",
            ticket_id=task.ticket_id,
            ticket_title=task.ticket_title,
            ticket_content=task.ticket_content,
            context=task.context
        )
        
        results = await asyncio.gather(
            self._execute_classification(classification_task, prompt),
            self._execute_sentiment(sentiment_task, prompt),
            self._execute_urgency(urgency_task, prompt),
            return_exceptions=True
        )
        
        return {
            "classification": results[0] if not isinstance(results[0], Exception) else None,
            "sentiment": results[1] if not isinstance(results[1], Exception) else None,
            "urgency": results[2] if not isinstance(results[2], Exception) else None
        }


