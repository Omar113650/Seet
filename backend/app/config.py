import os
import shutil
from importlib.util import find_spec
from pathlib import Path
from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

AI_KEY_VARS = ("GROQ_API_KEY", "ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "TOGETHERAI_API_KEY")
DEV_SECRET = "dev-only-change-me"
PUBLIC_SECRETS = {DEV_SECRET, "change-me-to-a-long-random-string-of-at-least-32-chars"}  # both are in the public repo


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Core
    database_url: str = "sqlite:///./egbrand.db"
    postgres_url: str = ""  # injected automatically by Vercel Neon integration
    jwt_secret: str = DEV_SECRET
    jwt_expire_minutes: int = 60 * 24 * 7
    token_encryption_key: str = ""  # Fernet key for social tokens; derived from jwt_secret when empty (dev only)
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001"
    public_base_url: str = "http://localhost:8000"  # where uploaded images are served from
    frontend_url: str = "http://localhost:3000"
    admin_emails: str = ""  # comma-separated; these users see cost across all companies

    # Background work: run the worker loop inside the API process (dev) or as its own process (prod)
    embedded_worker: bool = True
    worker_poll_seconds: int = 10

    # AI
    free_ai_only: bool = os.getenv("VERCEL") == "1"
    ai_mode: str = "auto"  # auto | mock | live
    groq_api_key: str = ""
    anthropic_api_key: str = ""
    openai_api_key: str = ""
    gemini_api_key: str = ""
    togetherai_api_key: str = ""
    llm_fast_models: str = "groq/openai/gpt-oss-20b"
    llm_quality_models: str = "groq/openai/gpt-oss-120b,groq/qwen/qwen3.8-27b"
    # Models that can look at pictures: design review and competitor style study
    llm_vision_models: str = "gemini/gemini-3.8-flash,openai/gpt-4o-mini"
    llm_timeout_seconds: int = 120
    # Fallback prices when the gateway has no price for a model: "model=in_per_million:out_per_million;..."
    llm_price_overrides: str = ""
    default_monthly_ai_budget_usd: float = 5.0

    # AI background photos. auto: fal (paid) > Cloudflare Workers AI (free tier) > pollinations (free, no key) > mock
    image_provider: str = "auto"  # auto | fal | cloudflare | pollinations | mock
    fal_key: str = ""
    fal_model: str = "fal-ai/nano-banana-2"  # follows Arabic text and keeps a real product photo intact ("<model>/edit")
    image_cost_usd: float = 0.08  # per fal image at 1K, for the cost page (fal.ai/pricing, Dec 2026)
    cf_account_id: str = ""
    cf_api_token: str = ""
    cf_image_model: str = "@cf/black-forest-labs/flux-1-schnell"
    # Real stock photos (free for commercial use, no attribution required)
    pexels_api_key: str = ""
    pixabay_api_key: str = ""

    # External scheduler (e.g. cron-job.org) can call /api/cron/tick when free hosting sleeps
    cron_secret: str = ""

    # Arabic voice-over for reels. auto = azure (official free tier) if a key is set, else edge (free, no key), else mock
    tts_provider: str = "auto"  # auto | azure | edge | mock
    azure_speech_key: str = ""
    azure_speech_region: str = "uaenorth"
    ffmpeg_bin: str = "ffmpeg"
    ffprobe_bin: str = "ffprobe"

    @field_validator("ffmpeg_bin", "ffprobe_bin")
    @classmethod
    def _local_media_tool(cls, value: str) -> str:
        if value not in ("ffmpeg", "ffprobe"):
            return value
        if os.name == "nt":
            exe = Path(__file__).resolve().parents[1] / ".venv" / "media" / (value + ".exe")
            if exe.is_file():
                return str(exe)
        elif not shutil.which(value):
            # Use the packaged Linux executables without downloading code on a request.
            spec = find_spec("ffmpeg_binaries")
            if spec and spec.origin:
                exe = Path(spec.origin).parent / "binaries" / value
                if exe.is_file() and os.access(exe, os.X_OK):
                    return str(exe)
        return value

    # Storage for rendered images (must be publicly reachable for Instagram publishing)
    storage_backend: str = "local"  # local | s3
    upload_dir: str = "./uploads"
    s3_bucket: str = ""
    s3_endpoint_url: str = ""  # e.g. Cloudflare R2 endpoint
    s3_access_key: str = ""
    s3_secret_key: str = ""
    s3_public_base_url: str = ""
    cloudinary_cloud_name: str = ""
    cloudinary_api_key: str = ""
    cloudinary_api_secret: str = ""

    # Social publishing
    social_mode: str = "auto"  # auto | mock | live
    meta_app_id: str = ""
    meta_app_secret: str = ""
    meta_graph_version: str = "v23.0"
    meta_redirect_path: str = "/api/social/meta/callback"
    meta_redirect_uri: str = ""  # optional explicit override (e.g. https://seet-api.vercel.app/api/social/meta/callback)
    meta_extra_scopes: str = ""  # e.g. instagram_manage_insights, after Meta approves it for the app
    meta_page_access_token: str = ""  # optional pre-configured token for 1-click connect without pasting in UI
    # Direct Instagram Login (API setup with Instagram Login — no Facebook Page required)
    instagram_app_id: str = ""
    instagram_app_secret: str = ""
    instagram_redirect_path: str = "/api/social/instagram/callback"
    instagram_redirect_uri: str = ""

    @field_validator("jwt_secret")
    @classmethod
    def _never_empty(cls, v: str) -> str:
        return v.strip() or DEV_SECRET  # a blank line in .env must not turn into a blank signing key

    @property
    def insecure_secret(self) -> bool:
        return self.jwt_secret in PUBLIC_SECRETS and "localhost" not in self.public_base_url and "127.0.0.1" not in self.public_base_url

    def export_ai_env(self) -> None:
        """Copies AI keys loaded from .env into os.environ so LiteLLM discovers them automatically."""
        for k in (("GROQ_API_KEY",) if self.free_ai_only else AI_KEY_VARS):
            val = getattr(self, k.lower(), "")
            if val and not os.environ.get(k):
                os.environ[k] = val

    @property
    def effective_database_url(self) -> str:
        """Prefers real persistent Postgres (including Vercel Storage prefix vars like STORAGE_DATABASE_URL)."""
        explicit = (
            self.database_url,
            os.environ.get("DATABASE_URL", ""),
            self.postgres_url,
            os.environ.get("POSTGRES_URL", ""),
            os.environ.get("STORAGE_DATABASE_URL", ""),
            os.environ.get("STORAGE_POSTGRES_URL", ""),
            os.environ.get("DATABASE_URL_UNPOOLED", ""),
            os.environ.get("POSTGRES_URL_NON_POOLING", ""),
            os.environ.get("STORAGE_DATABASE_URL_UNPOOLED", ""),
            os.environ.get("STORAGE_POSTGRES_URL_NON_POOLING", ""),
        )
        for raw in explicit:
            u = (raw or "").strip()
            if u and (u.startswith("postgres://") or u.startswith("postgresql")):
                return u
        # Fallback: scan any prefixed Vercel integration key ending in _DATABASE_URL / _POSTGRES_URL
        for k, v in os.environ.items():
            if k.endswith(("_DATABASE_URL", "_POSTGRES_URL")) and not k.endswith("_NO_SSL"):
                u = (v or "").strip()
                if u.startswith("postgres://") or u.startswith("postgresql"):
                    return u
        return (self.database_url or "").strip() or "sqlite:///./egbrand.db"

    @property
    def ai_live(self) -> bool:
        if self.ai_mode == "mock":
            return False
        if self.free_ai_only:
            return bool(self.groq_api_key.strip() or os.environ.get("GROQ_API_KEY", "").strip())
        if self.ai_mode == "live":
            return True
        return any(os.environ.get(k) or getattr(self, k.lower(), "") for k in AI_KEY_VARS)

    @property
    def image_backend(self) -> str:
        if self.free_ai_only:
            if self.ai_mode == "mock":
                return "mock"
            return "cloudflare" if self.cf_account_id.strip() and self.cf_api_token.strip() else "off"
        if self.image_provider != "auto":
            return self.image_provider
        if self.fal_key:
            return "fal"
        if self.cf_account_id and self.cf_api_token:
            return "cloudflare"
        return "pollinations" if self.ai_live else "mock"

    @property
    def stock_backend(self) -> str:
        if self.free_ai_only and self.ai_mode == "mock":
            return "mock"
        if self.pexels_api_key:
            return "pexels"
        if self.pixabay_api_key:
            return "pixabay"
        return "mock" if not self.ai_live and not self.free_ai_only else ""

    @property
    def voice_backend(self) -> str:
        if self.free_ai_only:
            return "mock" if self.ai_mode == "mock" else "edge"
        if self.tts_provider != "auto":
            return self.tts_provider
        if self.azure_speech_key:
            return "azure"
        return "edge" if self.ai_live else "mock"

    @property
    def social_live(self) -> bool:
        if self.social_mode == "mock":
            return False
        if self.social_mode == "live":
            return True
        return bool(self.meta_app_id and self.meta_app_secret)

    def model_list(self, tier: str) -> list[str]:
        raw = self.llm_quality_models if tier == "quality" else self.llm_fast_models
        return [m.strip() for m in raw.split(",") if m.strip()]

    def price_overrides(self) -> dict[str, tuple[float, float]]:
        out: dict[str, tuple[float, float]] = {}
        for part in self.llm_price_overrides.split(";"):
            if "=" not in part:
                continue
            name, prices = part.split("=", 1)
            try:
                i, o = prices.split(":")
                out[name.strip()] = (float(i), float(o))
            except ValueError:
                continue
        return out


@lru_cache
def get_settings() -> Settings:
    return Settings()
