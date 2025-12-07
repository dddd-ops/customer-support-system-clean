import os
from pydantic import BaseModel
from typing import Optional


class Settings(BaseModel):
    OPENAI_API_KEY: str | None = os.getenv("OPENAI_API_KEY")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-3.5-turbo")  # GPT-4も使用可能
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "info")
    SERVICE_PORT: int = int(os.getenv("SERVICE_PORT", "8080"))
    
    # MCP Settings
    CRM_MCP_ENDPOINT: str = os.getenv("CRM_MCP_ENDPOINT", "https://api.crm-system.com/v1")
    CRM_CLIENT_ID: str = os.getenv("CRM_CLIENT_ID", "")
    CRM_CLIENT_SECRET: str = os.getenv("CRM_CLIENT_SECRET", "")
    CRM_TOKEN_URL: str = os.getenv("CRM_TOKEN_URL", "")
    
    BILLING_MCP_ENDPOINT: str = os.getenv("BILLING_MCP_ENDPOINT", "https://api.billing-system.com/v1")
    BILLING_API_KEY: str = os.getenv("BILLING_API_KEY", "")
    
    KNOWLEDGE_MCP_ENDPOINT: str = os.getenv("KNOWLEDGE_MCP_ENDPOINT", "https://api.knowledge-base.com/v1")
    KNOWLEDGE_API_TOKEN: str = os.getenv("KNOWLEDGE_API_TOKEN", "")
    
    # Redis (optional, for caching)
    REDIS_HOST: Optional[str] = os.getenv("REDIS_HOST")
    REDIS_PORT: int = int(os.getenv("REDIS_PORT", "6379"))
    REDIS_PASSWORD: Optional[str] = os.getenv("REDIS_PASSWORD")
    
    # LangChain Settings (Phase 4)
    USE_LANGCHAIN: bool = os.getenv("USE_LANGCHAIN", "false").lower() == "true"
    LANGCHAIN_TRACING: bool = os.getenv("LANGCHAIN_TRACING", "false").lower() == "true"
    LANGCHAIN_PROJECT: Optional[str] = os.getenv("LANGCHAIN_PROJECT")


settings = Settings()



