import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    GEMINI_API_KEY: str
    EMBEDDING_MODEL: str = "models/gemini-embedding-2"
    LLM_MODEL: str = "gemini-3.1-flash-lite"
    POSTGRES_URL: str = "postgresql+asyncpg://postgres:postgres@postgres:5432/arena_genie"
    REDIS_URL: str = "redis://redis:6379"

    def __init__(self, **values):
        super().__init__(**values)
        # Support DATABASE_URL override from .env or environment
        database_url = os.getenv("DATABASE_URL")
        if database_url:
            # SQLAlchemy asyncpg requires postgresql+asyncpg:// prefix
            if database_url.startswith("postgresql://"):
                database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
            self.POSTGRES_URL = database_url

    class Config:
        env_file = (".env", "../.env")
        env_file_encoding = "utf-8"
        extra = "ignore"

settings = Settings()
