from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    SECRET_KEY: str = "sentinelops-dev-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    DATABASE_URL: str = "sqlite:///./sentinelops.db"
    CHROMA_PERSIST_DIR: str = "./chroma_db"

    N8N_BASE_URL: str = "http://localhost:5678"
    N8N_JIRA_WEBHOOK: str = "http://localhost:5678/webhook/jira"
    N8N_SLACK_WEBHOOK: str = "http://localhost:5678/webhook/slack"
    N8N_REPORT_WEBHOOK: str = "http://localhost:5678/webhook/report"

    ALLOWED_ORIGINS: str = "http://localhost:5173,chrome-extension://"

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
