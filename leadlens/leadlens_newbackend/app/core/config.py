import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional, Union, Any

_backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
_env_path = os.path.join(_backend_dir, ".env")


class Settings(BaseSettings):
    """
    Application settings loaded from environment variables or .env file.
    Follows Pydantic v2 BaseSettings specification.
    """
    # Application settings
    APP_NAME: str = "LeadLens Backend"
    APP_ENV: str = "development"
    DEBUG: Union[bool, str] = True
    
    # Master Database URL (PostgreSQL by default, support sqlite for local tests)
    MASTER_DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/leadlens_master"
    
    # Tenant Database URL template (e.g. postgresql+asyncpg://user:pass@host:port/{db_name})
    TENANT_DATABASE_URL_TEMPLATE: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/{db_name}"
    
    # Database Provisioning Strategy: 'dynamic' (creates actual DB) or 'pooled' (uses pre-allocated/SQLite databases)
    PROVISIONING_STRATEGY: str = "dynamic"
    
    # Security / JWT
    JWT_SECRET: str = "leadlens-super-secret-jwt-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours
    
    # Setup & Login configuration
    SETUP_TOKEN_EXPIRE_HOURS: int = 48
    SETUP_BASE_URL: str = "http://localhost:3000/setup"
    LOGIN_BASE_URL: str = "http://localhost:3000/login"
    
    # Email settings
    EMAIL_PROVIDER: str = "console"  # 'console' or 'smtp'
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM_EMAIL: str = "noreply@leadlens.io"
    SMTP_TLS: bool = True
    BULK_EMAIL_THROTTLE_SECONDS: float = 1.0  # Pause between bulk onboarding emails to prevent SMTP rate-limiting

    # Registration OTP & Email Verification settings
    REQUIRE_EMAIL_VERIFICATION: bool = True
    OTP_EXPIRE_MINUTES: int = 10
    OTP_RESEND_COOLDOWN_SECONDS: int = 60
    OTP_MAX_ATTEMPTS: int = 5

    # CORS settings
    CORS_ORIGINS: list[str] = ["*"]

    # Azure Blob Storage settings
    AZURE_STORAGE_CONNECTION_STRING: Optional[str] = None
    AZURE_STORAGE_CONTAINER_NAME: Optional[str] = "call-recordings"
    AZURE_STORAGE_CONTAINER_URL: Optional[str] = None
    AZURE_STORAGE_ACCOUNT_NAME: Optional[str] = None
    AZURE_STORAGE_ACCOUNT_KEY: Optional[str] = None
    AZURE_STORAGE_SAS_TOKEN: Optional[str] = None
    # Subscription & Billing settings
    SUBSCRIPTION_GRACE_DAYS: int = 3
    ALLOW_MOCK_PAYMENT: bool = True

    # Analysis & Sentiment settings
    ANALYSIS_DEFAULT_LANGUAGE: str = "auto"
    ANALYSIS_DECODING: str = "ctc"
    ANALYSIS_URL_TTL_SECONDS: int = 600
    ANALYSIS_TICKET_SECRET: Optional[str] = None
    ANALYSIS_TICKET_TTL_SECONDS: int = 600

    # Candidate App Integration API credentials (shared with the external developer)
    # Authentication: Authorization header must be "<CANDIDATE_API_KEY>:<CANDIDATE_API_SECRET>"
    CANDIDATE_API_KEY: Optional[str] = None
    CANDIDATE_API_SECRET: Optional[str] = None

    # Meta / WhatsApp Credentials
    META_ACCESS_TOKEN: Optional[str] = None
    Bre_WABA_ID: Optional[str] = None
    PHONE_NUMBER_ID: Optional[str] = None
    META_APP_ID: Optional[str] = None
    META_API_VERSION: str = "v25.0"
    DEFAULT_RECEIPT_POLL_URL: Optional[str] = None
    DEFAULT_RECEIPT_POLL_API_KEY: Optional[str] = None
    DEFAULT_RECEIPT_POLL_API_SECRET: Optional[str] = None

    model_config = SettingsConfigDict(
        env_file=_env_path,
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
