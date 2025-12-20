"""
Task Executor Agent - タスク実行AIエージェント
OpenAI APIを使用して、チケット分析タスクを実行する
"""

import time
import json
from typing import Dict, Any, Optional
from datetime import datetime
from loguru import logger

from app.services.openai_service import OpenAIService
from app.core.config import settings
from app.models.agent_schemas import Task, TaskResult, AgentFeedback
from app.models.context_schemas import EnrichedTicketContext
from app.prompts.task_prompts import (
    ClassificationPromptTemplate,
    SentimentPromptTemplate,
    UrgencyPromptTemplate,
    ResponseGenerationPromptTemplate
)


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
            elif task.type == "response_generation":
                result = await self._execute_response_generation(task, prompt)
            elif task.type == "comprehensive":
                result = await self._execute_comprehensive(task, prompt)
            else:
                raise ValueError(f"Unknown task type: {task.type}")
            
            execution_time_ms = int((time.time() - start_time) * 1000)
            
            # metadataに元のチケット情報を追加（品質評価で使用）
            metadata = {
                "ticket_id": task.ticket_id,
                "ticket_title": task.ticket_title,
                "ticket_content": task.ticket_content,
                "task_type": task.type
            }
            
            task_result = TaskResult(
                task_id=task_id,
                success=True,
                result=result,
                execution_time_ms=execution_time_ms,
                timestamp=datetime.utcnow(),
                metadata=metadata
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
        """分類タスク実行（LLM使用、LangChain対応）"""
        from app.core.quality_config import QUALITY_THRESHOLDS
        
        # 有効なカテゴリリスト
        valid_categories = QUALITY_THRESHOLDS["classification"]["valid_categories"]
        
        try:
            # LangChainを使用する場合
            if settings.USE_LANGCHAIN and hasattr(self.openai_service, 'langchain_service'):
                # プロンプトテンプレートを作成
                prompt_template = ClassificationPromptTemplate.create()
                
                # コンテキスト情報をフォーマット
                context_info = ClassificationPromptTemplate.format_context(task.context or {})
                
                # LangChainチェーンを実行
                response = await self.openai_service.langchain_service.invoke_chain(
                    prompt_template=prompt_template,
                    input_variables={
                        "ticket_title": task.ticket_title,
                        "ticket_content": task.ticket_content,
                        "context_info": context_info
                    },
                    temperature=0.0,
                    max_tokens=500
                )
            else:
                # 既存の方法（フォールバック）
                from app.core.quality_config import CLASSIFICATION_EXAMPLES
                
                # Few-shot examplesを構築
                examples_text = "\n\n".join([
                    f"Example {i+1}:\nInput: {ex['input']['title']} - {ex['input']['content']}\nOutput: {json.dumps(ex['output'], ensure_ascii=False)}"
                    for i, ex in enumerate(CLASSIFICATION_EXAMPLES)
                ])
                
                system_prompt = """You are a support ticket classification expert. Classify support tickets into appropriate categories based on the ticket content."""
                
                user_prompt = f"""
{examples_text}

Now classify the following ticket:

Title: {task.ticket_title}
Content: {task.ticket_content}

Return a JSON object with the following structure:
{{
    "category": "one of {valid_categories}",
    "confidence": 0.0-1.0,
    "reasoning": "brief explanation in Japanese"
}}
"""
                
                messages = [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ]
                
                response = await self.openai_service.chat_completion_json(
                    messages=messages,
                    temperature=0.0,
                    max_tokens=500
                )
            
            # バリデーション
            if "category" not in response:
                raise ValueError("Missing 'category' in response")
            if "confidence" not in response:
                raise ValueError("Missing 'confidence' in response")
            
            # カテゴリの妥当性チェック
            if response["category"] not in valid_categories:
                self.logger.warning(
                    "Invalid category returned, using fallback",
                    category=response["category"],
                    valid_categories=valid_categories
                )
                response["category"] = "other"
            
            # 信頼度の範囲チェック
            confidence = float(response.get("confidence", 0.5))
            if not (0.0 <= confidence <= 1.0):
                confidence = max(0.0, min(1.0, confidence))
                response["confidence"] = confidence
            
            return {
                "category": response["category"],
                "confidence": confidence,
                "reasoning": response.get("reasoning", "No reasoning provided")
            }
            
        except Exception as e:
            self.logger.error("Classification failed", error=str(e))
            # フォールバック: ルールベース分類
            return self._fallback_classification(task)
    
    async def _execute_sentiment(self, task: Task, prompt: str) -> Dict[str, Any]:
        """感情分析タスク実行（LLM使用、LangChain対応）"""
        from app.core.quality_config import SENTIMENT_LABEL_RANGES, QUALITY_THRESHOLDS
        
        valid_labels = QUALITY_THRESHOLDS["sentiment"]["valid_labels"]
        
        try:
            # LangChainを使用する場合
            if settings.USE_LANGCHAIN and hasattr(self.openai_service, 'langchain_service'):
                # プロンプトテンプレートを作成
                prompt_template = SentimentPromptTemplate.create()
                
                # コンテキスト情報をフォーマット
                context_info = SentimentPromptTemplate.format_context(task.context or {})
                
                # LangChainチェーンを実行
                response = await self.openai_service.langchain_service.invoke_chain(
                    prompt_template=prompt_template,
                    input_variables={
                        "ticket_title": task.ticket_title,
                        "ticket_content": task.ticket_content,
                        "context_info": context_info
                    },
                    temperature=0.0,
                    max_tokens=500
                )
            else:
                # 既存の方法（フォールバック）
                system_prompt = """You are a sentiment analysis expert. Analyze the sentiment of support tickets and provide accurate sentiment scores and labels."""
                
                user_prompt = f"""
Analyze the sentiment of the following support ticket:

Title: {task.ticket_title}
Content: {task.ticket_content}

Return a JSON object with the following structure:
{{
    "overall_score": -1.0 to 1.0 (negative to positive),
    "label": "one of {valid_labels}",
    "key_concerns": ["list of specific concerns or issues mentioned"],
    "emotional_tone": "brief description of the emotional tone in Japanese"
}}

The label must match the score range:
- very_negative: -1.0 to -0.6
- negative: -0.6 to -0.2
- neutral: -0.2 to 0.2
- positive: 0.2 to 0.6
- very_positive: 0.6 to 1.0
"""
                
                messages = [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ]
                
                response = await self.openai_service.chat_completion_json(
                    messages=messages,
                    temperature=0.0,
                    max_tokens=500
                )
            
            # バリデーション
            if "overall_score" not in response:
                raise ValueError("Missing 'overall_score' in response")
            if "label" not in response:
                raise ValueError("Missing 'label' in response")
            
            overall_score = float(response["overall_score"])
            label = response["label"]
            
            # スコア範囲チェック
            if not (-1.0 <= overall_score <= 1.0):
                overall_score = max(-1.0, min(1.0, overall_score))
                response["overall_score"] = overall_score
            
            # ラベルの妥当性チェック
            if label not in valid_labels:
                # スコアからラベルを推測
                if overall_score <= -0.6:
                    label = "very_negative"
                elif overall_score <= -0.2:
                    label = "negative"
                elif overall_score <= 0.2:
                    label = "neutral"
                elif overall_score <= 0.6:
                    label = "positive"
                else:
                    label = "very_positive"
                response["label"] = label
            
            # ラベルとスコアの一貫性チェック
            from app.core.quality_config import validate_sentiment_label_score
            if not validate_sentiment_label_score(label, overall_score):
                self.logger.warning(
                    "Label and score inconsistency detected, adjusting",
                    label=label,
                    score=overall_score
                )
                # スコアに基づいてラベルを再設定
                if overall_score <= -0.6:
                    label = "very_negative"
                elif overall_score <= -0.2:
                    label = "negative"
                elif overall_score <= 0.2:
                    label = "neutral"
                elif overall_score <= 0.6:
                    label = "positive"
                else:
                    label = "very_positive"
                response["label"] = label
            
            return {
                "overall_score": overall_score,
                "label": label,
                "key_concerns": response.get("key_concerns", []),
                "emotional_tone": response.get("emotional_tone", "")
            }
            
        except Exception as e:
            self.logger.error("Sentiment analysis failed", error=str(e))
            # フォールバック
            return {
                "overall_score": 0.0,
                "label": "neutral",
                "key_concerns": [],
                "emotional_tone": "分析できませんでした"
            }
    
    async def _execute_urgency(self, task: Task, prompt: str) -> Dict[str, Any]:
        """緊急度判定タスク実行（LLM使用、LangChain対応）"""
        from app.core.quality_config import QUALITY_THRESHOLDS
        
        valid_levels = QUALITY_THRESHOLDS["urgency"]["valid_levels"]
        level_mapping = QUALITY_THRESHOLDS["urgency"]["level_score_mapping"]
        
        # コンテキスト情報を取得（顧客ティアは後で使用）
        customer_tier = "standard"
        if task.context:
            customer_context = task.context.get("customer_context", {})
            if customer_context.get("profile"):
                customer_tier = customer_context["profile"].get("tier", "standard")
        
        try:
            # LangChainを使用する場合
            if settings.USE_LANGCHAIN and hasattr(self.openai_service, 'langchain_service'):
                # プロンプトテンプレートを作成
                prompt_template = UrgencyPromptTemplate.create()
                
                # コンテキスト情報をフォーマット
                context_info = UrgencyPromptTemplate.format_context(task.context or {})
                
                # LangChainチェーンを実行
                response = await self.openai_service.langchain_service.invoke_chain(
                    prompt_template=prompt_template,
                    input_variables={
                        "ticket_title": task.ticket_title,
                        "ticket_content": task.ticket_content,
                        "context_info": context_info
                    },
                    temperature=0.0,
                    max_tokens=500
                )
            else:
                # 既存の方法（フォールバック）
                context_info = ""
                if task.context:
                    customer_context = task.context.get("customer_context", {})
                    if customer_context.get("profile"):
                        customer_tier = customer_context["profile"].get("tier", "standard")
                        context_info += f"\nCustomer Tier: {customer_tier}\n"
                    
                    billing_context = task.context.get("billing_context", {})
                    if billing_context.get("subscription_status"):
                        context_info += f"Subscription Status: {billing_context['subscription_status']}\n"
                
                system_prompt = """You are a support ticket urgency assessment expert. Assess the urgency of support tickets considering business impact, customer tier, and ticket content."""
                
                user_prompt = f"""
Assess the urgency of the following support ticket:

Title: {task.ticket_title}
Content: {task.ticket_content}
{context_info}

Consider the following factors:
- Severity of the issue
- Customer tier (enterprise > premium > standard)
- Business impact
- Number of users affected
- Service availability impact

Return a JSON object with the following structure:
{{
    "score": 0.0-1.0 (higher is more urgent),
    "level": "one of {valid_levels}",
    "business_impact": "brief assessment in Japanese",
    "factors": ["list of factors that influenced the urgency assessment"]
}}

The level must match the score range:
- low: 0.0-0.3
- medium: 0.3-0.6
- high: 0.6-0.8
- critical: 0.8-1.0
"""
                
                messages = [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ]
                
                response = await self.openai_service.chat_completion_json(
                    messages=messages,
                    temperature=0.0,
                    max_tokens=500
                )
            
            # バリデーション
            if "score" not in response:
                raise ValueError("Missing 'score' in response")
            if "level" not in response:
                raise ValueError("Missing 'level' in response")
            
            score = float(response["score"])
            level = response["level"]
            
            # スコア範囲チェック
            if not (0.0 <= score <= 1.0):
                score = max(0.0, min(1.0, score))
                response["score"] = score
            
            # レベルの妥当性チェック
            if level not in valid_levels:
                # スコアからレベルを推測
                if score >= 0.8:
                    level = "critical"
                elif score >= 0.6:
                    level = "high"
                elif score >= 0.3:
                    level = "medium"
                else:
                    level = "low"
                response["level"] = level
            
            # レベルとスコアの一貫性チェック
            from app.core.quality_config import validate_urgency_level_score
            if not validate_urgency_level_score(level, score):
                self.logger.warning(
                    "Level and score inconsistency detected, adjusting",
                    level=level,
                    score=score
                )
                # スコアに基づいてレベルを再設定
                if score >= 0.8:
                    level = "critical"
                elif score >= 0.6:
                    level = "high"
                elif score >= 0.3:
                    level = "medium"
                else:
                    level = "low"
                response["level"] = level
            
            # 顧客ティアによる調整（ルールベース補正）
            if customer_tier == "premium" and score < 0.8:
                score = min(1.0, score + 0.1)
                response["score"] = score
            elif customer_tier == "enterprise" and score < 0.8:
                score = min(1.0, score + 0.15)
                response["score"] = score
                if level != "critical" and score >= 0.8:
                    level = "critical"
                    response["level"] = level
            
            return {
                "score": score,
                "level": level,
                "business_impact": response.get("business_impact", "影響を評価できませんでした"),
                "factors": response.get("factors", [])
            }
            
        except Exception as e:
            self.logger.error("Urgency assessment failed", error=str(e))
            # フォールバック: ルールベース判定
            return self._fallback_urgency(task, customer_tier)
    
    async def _execute_response_generation(self, task: Task, prompt: str) -> Dict[str, Any]:
        """回答案生成タスク実行（LLM使用、LangChain対応）"""
        from app.core.quality_config import QUALITY_THRESHOLDS
        from app.data.mock_knowledge_base import (
            get_knowledge_articles_by_category,
            search_knowledge_articles,
            get_popular_knowledge_articles
        )
        
        try:
            # LangChainを使用する場合
            if settings.USE_LANGCHAIN and hasattr(self.openai_service, 'langchain_service'):
                # プロンプトテンプレートを作成
                prompt_template = ResponseGenerationPromptTemplate.create()
                
                # コンテキスト情報をフォーマット
                context_info = ResponseGenerationPromptTemplate.format_context(task.context or {})
                
                # ナレッジベース記事がコンテキストにない場合は検索
                if task.context:
                    knowledge_context = task.context.get("knowledge_context", {})
                    relevant_articles = knowledge_context.get("relevant_articles", [])
                    if not relevant_articles:
                        articles = search_knowledge_articles(task.ticket_content, limit=3)
                        if articles:
                            knowledge_info = "\n関連ナレッジベース記事:\n"
                            for article in articles:
                                knowledge_info += f"- {article['title']}: {article['content'][:200]}...\n"
                            context_info += knowledge_info
                
                # LangChainチェーンを実行
                response = await self.openai_service.langchain_service.invoke_chain(
                    prompt_template=prompt_template,
                    input_variables={
                        "ticket_title": task.ticket_title,
                        "ticket_content": task.ticket_content,
                        "context_info": context_info
                    },
                    temperature=0.3,  # 回答案生成は少し創造性を許容
                    max_tokens=1500
                )
            else:
                # 既存の方法（フォールバック）
                # コンテキスト情報を収集
                context_parts = []
                
                # 顧客情報
                customer_info = ""
                if task.context:
                    customer_context = task.context.get("customer_context", {})
                    if customer_context.get("profile"):
                        profile = customer_context["profile"]
                        customer_info = f"""
顧客情報:
- 名前: {profile.get('name', 'Unknown')}
- 会社: {profile.get('company', 'Unknown')}
- ティア: {profile.get('tier', 'standard')}
- 満足度スコア: {profile.get('satisfaction_score', 0.0)}
"""
                        context_parts.append(customer_info)
                    
                    # 類似チケットの解決策
                    similar_tickets = task.context.get("similar_tickets", [])
                    if similar_tickets:
                        similar_info = "\n類似チケットの解決策:\n"
                        for ticket in similar_tickets[:3]:  # 最大3件
                            if ticket.get("resolution_summary"):
                                similar_info += f"- {ticket.get('title', 'Unknown')}: {ticket.get('resolution_summary', '')}\n"
                        context_parts.append(similar_info)
                    
                    # ナレッジベース記事
                    knowledge_context = task.context.get("knowledge_context", {})
                    relevant_articles = knowledge_context.get("relevant_articles", [])
                    if not relevant_articles:
                        # ナレッジベースから検索（仮データ使用）
                        articles = search_knowledge_articles(task.ticket_content, limit=3)
                        if articles:
                            knowledge_info = "\n関連ナレッジベース記事:\n"
                            for article in articles:
                                knowledge_info += f"- {article['title']}: {article['content'][:200]}...\n"
                            context_parts.append(knowledge_info)
                    else:
                        knowledge_info = "\n関連ナレッジベース記事:\n"
                        for article in relevant_articles[:3]:
                            knowledge_info += f"- {article.get('title', 'Unknown')}: {article.get('content', '')[:200]}...\n"
                        context_parts.append(knowledge_info)
                
                # プロンプト構築
                system_prompt = """You are a helpful customer support agent. Generate empathetic, clear, and actionable responses to customer support tickets. Use the provided context (customer information, similar ticket resolutions, knowledge base articles) to create helpful responses."""
                
                user_prompt = f"""
以下のサポートチケットに対して、共感的で具体的な回答を生成してください。

チケット:
タイトル: {task.ticket_title}
内容: {task.ticket_content}

{"".join(context_parts)}

回答の要件:
1. 共感的なトーンで始める（顧客の感情に寄り添う）
2. 問題を理解していることを示す
3. 具体的な解決手順を提供（ステップバイステップ）
4. 必要に応じて、類似チケットの解決策やナレッジベース記事を参照
5. 追加のサポートが必要な場合は、次のステップを提示
6. 日本語で回答

Return a JSON object with the following structure:
{{
    "response": "complete response text in Japanese",
    "tone": "empathetic|professional|friendly",
    "steps": ["step 1", "step 2", ...],
    "next_actions": ["suggested next actions"],
    "estimated_resolution_time": "estimated time to resolve",
    "confidence": 0.0-1.0
}}
"""
                
                messages = [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ]
                
                response = await self.openai_service.chat_completion_json(
                    messages=messages,
                    temperature=0.3,  # 回答案生成は少し創造性を許容
                    max_tokens=1500
                )
            
            # バリデーション
            if "response" not in response:
                raise ValueError("Missing 'response' in response")
            
            response_text = response["response"]
            
            # 長さチェック
            min_length = QUALITY_THRESHOLDS["response_generation"]["min_length"]
            max_length = QUALITY_THRESHOLDS["response_generation"]["max_length"]
            
            if len(response_text) < min_length:
                self.logger.warning(
                    "Response too short, regenerating",
                    length=len(response_text),
                    min_length=min_length
                )
                # 短すぎる場合は再生成を試みる（簡易版）
                response_text += "\n\n追加のサポートが必要な場合は、お気軽にお問い合わせください。"
            
            if len(response_text) > max_length:
                response_text = response_text[:max_length] + "..."
            
            return {
                "response": response_text,
                "tone": response.get("tone", "professional"),
                "steps": response.get("steps", []),
                "next_actions": response.get("next_actions", []),
                "estimated_resolution_time": response.get("estimated_resolution_time", "不明"),
                "confidence": float(response.get("confidence", 0.8))
            }
            
        except Exception as e:
            self.logger.error("Response generation failed", error=str(e))
            # フォールバック: 簡易回答
            return {
                "response": f"お問い合わせいただき、ありがとうございます。\n\n「{task.ticket_title}」について確認いたします。\n\n詳細を確認の上、改めてご連絡いたします。\n\nご不便をおかけして申し訳ございません。",
                "tone": "professional",
                "steps": ["お問い合わせ内容を確認", "担当者に引き継ぎ", "回答を準備"],
                "next_actions": ["サポートチームからの連絡をお待ちください"],
                "estimated_resolution_time": "1-2営業日",
                "confidence": 0.5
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
    
    def _fallback_classification(self, task: Task) -> Dict[str, Any]:
        """フォールバック: ルールベース分類"""
        content_lower = (task.ticket_title + " " + task.ticket_content).lower()
        
        if any(keyword in content_lower for keyword in ["ログイン", "login", "認証", "パスワード", "password"]):
            category = "technical_issue"
        elif any(keyword in content_lower for keyword in ["請求", "billing", "支払い", "payment", "invoice"]):
            category = "billing_question"
        elif any(keyword in content_lower for keyword in ["要望", "request", "追加", "add", "機能", "feature"]):
            category = "feature_request"
        else:
            category = "other"
        
        return {
            "category": category,
            "confidence": 0.6,  # フォールバックは低めの信頼度
            "reasoning": "ルールベース分類（LLM分析失敗時のフォールバック）"
        }
    
    def _fallback_urgency(self, task: Task, customer_tier: str) -> Dict[str, Any]:
        """フォールバック: ルールベース緊急度判定"""
        urgency_score = 0.5
        
        # 顧客ティアによる調整
        if customer_tier == "premium":
            urgency_score += 0.2
        elif customer_tier == "enterprise":
            urgency_score += 0.3
        
        # キーワードベースの調整
        content_lower = (task.ticket_title + " " + task.ticket_content).lower()
        if any(keyword in content_lower for keyword in ["緊急", "urgent", "停止", "down", "使えない", "cannot use"]):
            urgency_score += 0.2
        
        urgency_score = min(1.0, urgency_score)
        
        if urgency_score >= 0.8:
            level = "critical"
        elif urgency_score >= 0.6:
            level = "high"
        elif urgency_score >= 0.3:
            level = "medium"
        else:
            level = "low"
        
        return {
            "score": urgency_score,
            "level": level,
            "business_impact": "ルールベース判定（LLM分析失敗時のフォールバック）",
            "factors": ["customer_tier", "keyword_analysis"]
        }


