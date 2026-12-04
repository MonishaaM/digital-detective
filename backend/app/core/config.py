import os
from pathlib import Path
from typing import List

ROOT_DIR = Path(__file__).resolve().parents[3]


def _load_dotenv(env_path: Path) -> None:
    if not env_path.exists():
        return
    raw = env_path.read_text(encoding="utf-8-sig")
    for line in raw.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        os.environ.setdefault(key, value)


_load_dotenv(ROOT_DIR / ".env")


class Settings:
    def __init__(self) -> None:
        self.APP_NAME: str = os.getenv("APP_NAME", "AI Digital Detective")
        self.APP_ENV: str = os.getenv("APP_ENV", "development")
        self.DEBUG: bool = os.getenv("DEBUG", "true").lower() in ("1", "true", "yes")
        self.API_V1_PREFIX: str = os.getenv("API_V1_PREFIX", "/api/v1")
        self.CORS_ORIGINS: str = os.getenv("CORS_ORIGINS", "http://localhost:5173")

        self.DB_HOST: str = os.getenv("DB_HOST", "127.0.0.1")
        self.DB_PORT: int = int(os.getenv("DB_PORT", "3306"))
        self.DB_USER: str = os.getenv("DB_USER", "root")
        self.DB_PASSWORD: str = os.getenv("DB_PASSWORD", "")
        self.DB_NAME: str = os.getenv("DB_NAME", "digital_detective")

        self.JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "unsafe_dev_secret_change_me")
        self.JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
        self.ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))

        self.EVIDENCE_STORAGE_DIR: str = str((ROOT_DIR / "storage" / "evidence").resolve())
        self.REPORT_STORAGE_DIR: str = str((ROOT_DIR / "storage" / "reports").resolve())
        self.MAX_UPLOAD_SIZE_MB: int = int(os.getenv("MAX_UPLOAD_SIZE_MB", "25"))

        self.AI_ENABLED: bool = os.getenv("AI_ENABLED", "false").lower() in ("1", "true", "yes")
        self.AI_PROVIDER: str = os.getenv("AI_PROVIDER", "none")
        self.GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
        self.GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


settings = Settings()