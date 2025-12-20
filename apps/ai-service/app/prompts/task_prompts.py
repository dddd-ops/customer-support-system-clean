"""
タスク実行用プロンプトテンプレート
"""

import json
from typing import Dict, Any, List
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from app.core.quality_config import CLASSIFICATION_EXAMPLES, QUALITY_THRESHOLDS


class ClassificationPromptTemplate:
    """カテゴリ分類用プロンプトテンプレート"""
    
    @staticmethod
    def create() -> ChatPromptTemplate:
        """分類用プロンプトテンプレートを作成"""
        valid_categories = QUALITY_THRESHOLDS["classification"]["valid_categories"]
        categories_str = ", ".join(valid_categories)
        
        # Few-shot examplesを構築
        examples_text = "\n\n".join([
            f"Example {i+1}:\nInput: {ex['input']['title']} - {ex['input']['content']}\nOutput: {json.dumps(ex['output'], ensure_ascii=False)}"
            for i, ex in enumerate(CLASSIFICATION_EXAMPLES)
        ])
        
        system_template = f"""You are a support ticket classification expert. Classify support tickets into appropriate categories based on the ticket content.

{examples_text}

Valid categories: {categories_str}

Return a JSON object with the following structure:
{{
    {{"category"}}: "one of {categories_str}",
    {{"confidence"}}: 0.0-1.0,
    {{"reasoning"}}: "brief explanation in Japanese"
}}"""
        
        human_template = """Classify the following ticket:

Title: {ticket_title}
Content: {ticket_content}

{context_info}"""
        
        return ChatPromptTemplate.from_messages([
            ("system", system_template),
            ("human", human_template)
        ])
    
    @staticmethod
    def format_context(context: Dict[str, Any]) -> str:
        """コンテキスト情報をフォーマット"""
        context_parts = []
        
        if context:
            customer_context = context.get("customer_context", {})
            if customer_context.get("profile"):
                profile = customer_context["profile"]
                context_parts.append(
                    f"Customer: {profile.get('name', 'Unknown')} (Tier: {profile.get('tier', 'standard')})"
                )
            
            similar_tickets = context.get("similar_tickets", [])
            if similar_tickets:
                context_parts.append(f"Similar tickets found: {len(similar_tickets)}")
        
        return "\n".join(context_parts) if context_parts else ""


class SentimentPromptTemplate:
    """感情分析用プロンプトテンプレート"""
    
    @staticmethod
    def create() -> ChatPromptTemplate:
        """感情分析用プロンプトテンプレートを作成"""
        valid_labels = QUALITY_THRESHOLDS["sentiment"]["valid_labels"]
        labels_str = ", ".join(valid_labels)
        
        system_template = f"""You are a sentiment analysis expert. Analyze the sentiment of support tickets and provide accurate sentiment scores and labels.

Valid labels: {labels_str}

Return a JSON object with the following structure:
{{
    {{"overall_score"}}: -1.0 to 1.0 (negative to positive),
    {{"label"}}: "one of {labels_str}",
    {{"key_concerns"}}: ["list of specific concerns or issues mentioned"],
    {{"emotional_tone"}}: "brief description of the emotional tone in Japanese"
}}

The label must match the score range:
- very_negative: -1.0 to -0.6
- negative: -0.6 to -0.2
- neutral: -0.2 to 0.2
- positive: 0.2 to 0.6
- very_positive: 0.6 to 1.0"""
        
        human_template = """Analyze the sentiment of the following support ticket:

Title: {ticket_title}
Content: {ticket_content}

{context_info}"""
        
        return ChatPromptTemplate.from_messages([
            ("system", system_template),
            ("human", human_template)
        ])
    
    @staticmethod
    def format_context(context: Dict[str, Any]) -> str:
        """コンテキスト情報をフォーマット"""
        # 感情分析では通常コンテキストは使用しないが、将来の拡張のために用意
        return ""


class UrgencyPromptTemplate:
    """緊急度判定用プロンプトテンプレート"""
    
    @staticmethod
    def create() -> ChatPromptTemplate:
        """緊急度判定用プロンプトテンプレートを作成"""
        valid_levels = QUALITY_THRESHOLDS["urgency"]["valid_levels"]
        levels_str = ", ".join(valid_levels)
        
        system_template = f"""You are a support ticket urgency assessment expert. Assess the urgency of support tickets considering business impact, customer tier, and ticket content.

Valid levels: {levels_str}

Consider the following factors:
- Severity of the issue
- Customer tier (enterprise > premium > standard)
- Business impact
- Number of users affected
- Service availability impact

Return a JSON object with the following structure:
{{
    {{"score"}}: 0.0-1.0 (higher is more urgent),
    {{"level"}}: "one of {levels_str}",
    {{"business_impact"}}: "brief assessment in Japanese",
    {{"factors"}}: ["list of factors that influenced the urgency assessment"]
}}

The level must match the score range:
- low: 0.0-0.3
- medium: 0.3-0.6
- high: 0.6-0.8
- critical: 0.8-1.0"""
        
        human_template = """Assess the urgency of the following support ticket:

Title: {ticket_title}
Content: {ticket_content}

{context_info}"""
        
        return ChatPromptTemplate.from_messages([
            ("system", system_template),
            ("human", human_template)
        ])
    
    @staticmethod
    def format_context(context: Dict[str, Any]) -> str:
        """コンテキスト情報をフォーマット"""
        context_parts = []
        
        if context:
            customer_context = context.get("customer_context", {})
            if customer_context.get("profile"):
                customer_tier = customer_context["profile"].get("tier", "standard")
                context_parts.append(f"Customer Tier: {customer_tier}")
            
            billing_context = context.get("billing_context", {})
            if billing_context.get("subscription_status"):
                context_parts.append(f"Subscription Status: {billing_context['subscription_status']}")
        
        return "\n".join(context_parts) if context_parts else ""


class ResponseGenerationPromptTemplate:
    """回答案生成用プロンプトテンプレート"""
    
    @staticmethod
    def create() -> ChatPromptTemplate:
        """回答案生成用プロンプトテンプレートを作成"""
        system_template = """You are a helpful customer support agent. Generate empathetic, clear, and actionable responses to customer support tickets. Use the provided context (customer information, similar ticket resolutions, knowledge base articles) to create helpful responses.

回答の要件:
1. 共感的なトーンで始める（顧客の感情に寄り添う）
2. 問題を理解していることを示す
3. 具体的な解決手順を提供（ステップバイステップ）
4. 必要に応じて、類似チケットの解決策やナレッジベース記事を参照
5. 追加のサポートが必要な場合は、次のステップを提示
6. 日本語で回答

Return a JSON object with the following structure:
{{
    {{"response"}}: "complete response text in Japanese",
    {{"tone"}}: "empathetic|professional|friendly",
    {{"steps"}}: ["step 1", "step 2", ...],
    {{"next_actions"}}: ["suggested next actions"],
    {{"estimated_resolution_time"}}: "estimated time to resolve",
    {{"confidence"}}: 0.0-1.0
}}"""
        
        human_template = """以下のサポートチケットに対して、共感的で具体的な回答を生成してください。

チケット:
タイトル: {ticket_title}
内容: {ticket_content}

{context_info}"""
        
        return ChatPromptTemplate.from_messages([
            ("system", system_template),
            ("human", human_template)
        ])
    
    @staticmethod
    def format_context(context: Dict[str, Any]) -> str:
        """コンテキスト情報をフォーマット"""
        context_parts = []
        
        if context:
            # 顧客情報
            customer_context = context.get("customer_context", {})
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
            similar_tickets = context.get("similar_tickets", [])
            if similar_tickets:
                similar_info = "\n類似チケットの解決策:\n"
                for ticket in similar_tickets[:3]:  # 最大3件
                    if ticket.get("resolution_summary"):
                        similar_info += f"- {ticket.get('title', 'Unknown')}: {ticket.get('resolution_summary', '')}\n"
                context_parts.append(similar_info)
            
            # ナレッジベース記事
            knowledge_context = context.get("knowledge_context", {})
            relevant_articles = knowledge_context.get("relevant_articles", [])
            if relevant_articles:
                knowledge_info = "\n関連ナレッジベース記事:\n"
                for article in relevant_articles[:3]:
                    knowledge_info += f"- {article.get('title', 'Unknown')}: {article.get('content', '')[:200]}...\n"
                context_parts.append(knowledge_info)
        
        return "".join(context_parts) if context_parts else ""

