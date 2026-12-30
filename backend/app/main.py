import logging
import os
import shutil
from contextlib import asynccontextmanager

import hmac

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles

from .config import get_settings
from .db import init_db
from .routers import ads, agents, auth, brands, jobs, posts, public, reels, social, usage

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


# Pixabay puts the API key in its query string. Keep HTTP clients from logging full URLs.
for client_logger in ("httpx", "httpx2"):
    logging.getLogger(client_logger).setLevel(logging.WARNING)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    if get_settings().insecure_secret:
        logging.getLogger("seet").error("JWT_SECRET is not set: anyone can forge a login. Set it before real users sign in.")
    stop = None
    from .jobs import is_serverless

    if get_settings().embedded_worker and not is_serverless():
        from .worker import start_background

        stop = start_background()
    yield
    if stop:
        stop.set()


def create_app() -> FastAPI:
    s = get_settings()
    s.export_ai_env()
    app = FastAPI(title="Seet API", version="0.3.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in s.cors_origins.split(",") if o.strip()],
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:[0-9]+)?$",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    for r in (auth, brands, posts, reels, social, ads, usage, jobs, agents, public):
        app.include_router(r.router)
    app.include_router(auth.v1_router)

    if s.storage_backend == "local":
        try:
            os.makedirs(s.upload_dir, exist_ok=True)
            app.mount("/uploads", StaticFiles(directory=s.upload_dir), name="uploads")
        except OSError:
            pass

    @app.get("/api/media/{media_key}")
    def serve_media(media_key: str):
        """Publicly serves persistent Postgres-backed media so Facebook & Instagram can download rendered designs."""
        from .db import SessionLocal
        from .models import StoredMedia

        media_id = media_key.split(".", 1)[0]
        db = SessionLocal()
        try:
            row = db.get(StoredMedia, media_id)
            if not row or not row.data:
                raise HTTPException(404, "not found")
            return Response(
                content=bytes(row.data),
                media_type=row.content_type or "image/png",
                headers={"Cache-Control": "public, max-age=31536000, immutable"},
            )
        finally:
            db.close()

    @app.get("/api/health")
    def health():
        from .db import is_postgres

        cur = get_settings()
        return {"ok": True, "db": "postgres" if is_postgres() else "sqlite", "ai": "live" if cur.ai_live else "mock",
                "social": "live" if cur.social_live else "mock", "images": cur.image_backend,
                "stock": cur.stock_backend or "off", "voice": cur.voice_backend, "free_ai_only": cur.free_ai_only,
                "reel_tools": bool(shutil.which(cur.ffmpeg_bin) and shutil.which(cur.ffprobe_bin))}

    @app.get("/api/health/ai")
    def health_ai():
        from .ai.llm import probe_providers

        return {"ok": True, "providers": probe_providers()}

    @app.post("/api/cron/tick")
    def cron_tick(x_cron_secret: str = Header(default="")):
        """For free hosts that sleep: an external cron (cron-job.org) calls this every few minutes to run due work."""
        if not s.cron_secret or not hmac.compare_digest(x_cron_secret, s.cron_secret):
            raise HTTPException(403, "forbidden")
        from .jobs import process_due_posts, process_jobs

        return {"jobs": process_jobs(), "posts": process_due_posts()}

    return app


app = create_app()
