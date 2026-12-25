"""Application configuration loaded from environment variables."""
from __future__ import annotations

import os
import shutil
from pathlib import Path
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "CutPulse"
    APP_ENV: str = "development"
    SECRET_KEY: str = "dev-only-change-in-production-cutpulse-secret-key-2026"
    FRONTEND_URL: str = "http://localhost:5173"
    BACKEND_URL: str = "http://localhost:8000"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    DATABASE_URL: str = "sqlite:///./cutpulse.db"

    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""
    SUPABASE_STORAGE_BUCKET: str = "cutpulse-media"

    STORAGE_DIR: str = "./storage"
    MAX_UPLOAD_SIZE_MB: int = 500

    FFMPEG_PATH: str = "ffmpeg"
    FFPROBE_PATH: str = "ffprobe"
    WHISPER_MODEL: str = "base"

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.0-flash"

    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""
    STRIPE_SECRET_KEY: str = ""
    STRIPE_WEBHOOK_SECRET: str = ""

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    YOUTUBE_REDIRECT_URI: str = "http://localhost:8000/api/social/oauth/youtube/callback"
    TIKTOK_CLIENT_KEY: str = ""
    TIKTOK_CLIENT_SECRET: str = ""
    META_APP_ID: str = ""
    META_APP_SECRET: str = ""
    X_CLIENT_ID: str = ""
    X_CLIENT_SECRET: str = ""

    ADMIN_EMAIL: str = "admin@cutpulse.ai"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def storage_path(self) -> Path:
        p = Path(self.STORAGE_DIR).resolve()
        p.mkdir(parents=True, exist_ok=True)
        for sub in ("uploads", "audio", "clips", "music", "reactions", "exports", "brand"):
            (p / sub).mkdir(parents=True, exist_ok=True)
        return p

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    def capabilities(self) -> dict[str, bool]:
        """Report which external tools and integrations are actually available."""
        def has_module(name: str) -> bool:
            try:
                __import__(name)
                return True
            except ImportError:
                return False

        return {
            "ffmpeg": shutil.which(self.FFMPEG_PATH) is not None or os.path.isfile(self.FFMPEG_PATH),
            "ffprobe": shutil.which(self.FFPROBE_PATH) is not None or os.path.isfile(self.FFPROBE_PATH),
            "faster_whisper": has_module("faster_whisper"),
            "opencv": has_module("cv2"),
            "scenedetect": has_module("scenedetect"),
            "gemini_configured": bool(self.GEMINI_API_KEY),
            "supabase_configured": bool(self.SUPABASE_URL and self.SUPABASE_ANON_KEY),
            "razorpay_configured": bool(self.RAZORPAY_KEY_ID and self.RAZORPAY_KEY_SECRET),
            "stripe_configured": bool(self.STRIPE_SECRET_KEY),
            "youtube_oauth_configured": bool(self.GOOGLE_CLIENT_ID and self.GOOGLE_CLIENT_SECRET),
            "tiktok_oauth_configured": bool(self.TIKTOK_CLIENT_KEY and self.TIKTOK_CLIENT_SECRET),
            "meta_oauth_configured": bool(self.META_APP_ID and self.META_APP_SECRET),
            "x_oauth_configured": bool(self.X_CLIENT_ID and self.X_CLIENT_SECRET),
        }


@lru_cache
def get_settings() -> Settings:
    return Settings()
