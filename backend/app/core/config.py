from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    """Application settings loaded from environment variables and .env file."""

    APP_NAME: str = "PharmaTalent Consultancy API"
    CONSULTANCY_NAME: str = "PharmaTalent Consultancy"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    DATABASE_URL: str = "postgresql+psycopg2://postgres:postgres@localhost:5432/pharmatalent_db"

    JWT_SECRET_KEY: str = "dev-secret-change-in-production-pharmatalent-2026"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    ADMIN_USERNAME: str = "admin"
    ADMIN_EMAIL: str = "admin@pharmatalent.com"
    ADMIN_PASSWORD: str = "Admin@12345"
    ADMIN_FULL_NAME: str = "Consultancy Administrator"
    OWNER_USERNAME: str = "ravi"
    OWNER_EMAIL: str = "ravindramarasu23@gmail.com"
    MFA_CODE_EXPIRE_MINUTES: int = 10

    UPLOAD_DIR: str = "uploads/resumes"
    MAX_RESUME_SIZE_BYTES: int = 5 * 1024 * 1024  # 5 MB

    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000"
    FRONTEND_URL: str = "http://localhost:5173"

    PASSWORD_RESET_EXPIRE_MINUTES: int = 30
    SMTP_ENABLED: bool = False
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "no-reply@pharmalaunchcareers.com"
    SMTP_USE_TLS: bool = True

    GOOGLE_SHEETS_ENABLED: bool = False
    GOOGLE_SPREADSHEET_ID: str = ""
    GOOGLE_WORKSHEET_NAME: str = "Candidates"
    GOOGLE_SERVICE_ACCOUNT_FILE: str = ""
    GOOGLE_SERVICE_ACCOUNT_JSON: str = ""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def upload_path(self) -> Path:
        base_dir = Path(__file__).resolve().parent.parent.parent
        path = Path(self.UPLOAD_DIR)
        if not path.is_absolute():
            path = base_dir / path
        path.mkdir(parents=True, exist_ok=True)
        return path


@lru_cache
def get_settings() -> Settings:
    return Settings()
