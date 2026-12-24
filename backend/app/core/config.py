"""Application configuration loaded from environment variables."""

from __future__ import annotations

from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Pydantic settings for LogiPredict AI backend."""

    model_config = SettingsConfigDict(
        env_file=str(PROJECT_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "LogiPredict AI"
    app_env: str = "development"
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:8081,http://127.0.0.1:8081,"
        "http://localhost:8082,http://127.0.0.1:8082,"
        "http://localhost:19006,http://127.0.0.1:19006"
    )

    secret_key: str = "dev-only-insecure-secret-key-change-in-env-32b"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 120

    database_url: str = f"sqlite:///{(PROJECT_ROOT / 'logipredict_dev.db').as_posix()}"

    mlflow_tracking_uri: str = f"sqlite:///{(PROJECT_ROOT / 'mlflow.db').as_posix()}"
    prefect_api_url: str = "http://localhost:4200/api"

    node_red_webhook_url: str = ""
    high_risk_threshold: float = 0.70

    classifier_model_path: str = str(PROJECT_ROOT / "ml" / "models" / "late_delivery_classifier.joblib")
    regressor_model_path: str = str(PROJECT_ROOT / "ml" / "models" / "delivery_duration_regressor.joblib")

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
