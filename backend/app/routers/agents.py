"""Routers for the multi-agent roster and the 3 new specialist agents:
Trend Radar, Quality Guard, and Monthly Report (with strategy feedback loop)."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai import reports as reports_mod
from ..ai import roster
from ..ai import timing
from ..ai import trends as trends_mod
from ..ai.llm import AIError
from ..config import get_settings
from ..db import get_db
from ..deps import current_user, get_brand
from ..jobs import enqueue
from ..models import Brand, MonthlyReport, Post, Trend, User
from ..serializers import brand_out, job_out, post_out, report_out, trend_out
from .posts import sync_post_metrics

router = APIRouter(prefix="/api", tags=["agents"])


class ReportIn(BaseModel):
    month: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}$")


@router.get("/agents/roster")
def get_roster():
    return {"coordinator": roster.COORDINATOR, "specialists": roster.SPECIALISTS}


@router.get("/integrations/status")
def integrations_status(user: User = Depends(current_user)):
    """Structured readiness checklist for all external integrations (no secrets exposed)."""
    s = get_settings()
    return {
        "items": [
            {
                "id": "ai",
                "name": "محرك الذكاء الاصطناعي (LLM)",
                "mode": "live" if s.ai_live else "mock",
                "provider": (s.model_list("quality")[0].split("/")[0] if s.ai_live and s.model_list("quality") else "mock"),
                "detail": ("مفتاح Groq موجود، تأكد من استخدام الخطة المجانية" if s.ai_live else "أضف GROQ_API_KEY للكتابة ومراجعة الصور") if s.free_ai_only else
                          "متصل ويعمل بالموديلات الحقيقية" if s.ai_live else "يعمل بالوضع التجريبي — أضف GROQ_API_KEY أو OPENAI_API_KEY أو GEMINI_API_KEY في .env",
                "env_keys": ["GROQ_API_KEY"] if s.free_ai_only else ["GROQ_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY"],
            },
            {
                "id": "meta_social",
                "name": "نشر Facebook و Instagram (Meta)",
                "mode": "live" if s.social_live else "mock",
                "provider": "meta" if s.social_live else "token_or_mock",
                "detail": "OAuth الرسمي مفعّل وجاهز" if s.social_live else "الربط بالتوكن المباشر والتجريبي شغالين — لـ OAuth أضف META_APP_ID و META_APP_SECRET",
                "env_keys": ["META_APP_ID", "META_APP_SECRET"],
            },
            {
                "id": "meta_ads",
                "name": "مدير إعلانات Meta (PAUSED)",
                "mode": "live" if s.social_live else "mock",
                "provider": "meta_ads" if s.social_live else "demo_ready",
                "detail": "إنشاء الحملات الموقوفة وسحب النتايج جاهز" if s.social_live else "جاهز في الوضع التجريبي أو عبر توكن Meta بصلاحية ads_management",
                "env_keys": ["META_APP_ID", "META_APP_SECRET"],
            },
            {
                "id": "stock",
                "name": "صور وفيديوهات حقيقية (Stock)",
                "mode": "live" if s.stock_backend in ("pexels", "pixabay") else "mock",
                "provider": s.stock_backend or "off",
                "detail": f"إعدادات {s.stock_backend} موجودة" if s.stock_backend in ("pexels", "pixabay") else "أضف PIXABAY_API_KEY (مجاني) لصور وفيديوهات الريلز الحقيقية",
                "env_keys": ["PIXABAY_API_KEY", "PEXELS_API_KEY"],
            },
            {
                "id": "images",
                "name": "توليد صور التصميم بالـ AI",
                "mode": "live" if s.image_backend not in ("mock", "off") else "mock",
                "provider": s.image_backend,
                "detail": ("إعدادات Cloudflare موجودة" if s.image_backend == "cloudflare" else "أضف CF_ACCOUNT_ID وCF_API_TOKEN لتوليد الصور") if s.free_ai_only else
                          f"يعمل عبر {s.image_backend}" if s.image_backend not in ("mock", "off") else "أضف FAL_KEY أو CF_ACCOUNT_ID + CF_API_TOKEN أو مفتاح AI",
                "env_keys": ["CF_ACCOUNT_ID", "CF_API_TOKEN"] if s.free_ai_only else ["FAL_KEY", "CF_ACCOUNT_ID", "CF_API_TOKEN"],
            },
            {
                "id": "voice",
                "name": "التعليق الصوتي العربي (TTS)",
                "mode": "live" if s.voice_backend in ("azure", "edge") else "mock",
                "provider": s.voice_backend,
                "detail": f"يعمل عبر {s.voice_backend} (أصوات مصرية وسعودية)" if s.voice_backend in ("azure", "edge") else "يعمل بالوضع التجريبي — أضف AZURE_SPEECH_KEY للصوت الرسمي",
                "env_keys": [] if s.free_ai_only else ["AZURE_SPEECH_KEY", "AZURE_SPEECH_REGION"],
            },
            {
                "id": "storage",
                "name": "تخزين الصور والفيديوهات",
                "mode": "live" if s.storage_backend == "s3" and s.s3_bucket else "local",
                "provider": s.storage_backend,
                "detail": "تخزين سحابي عام (مناسب لـ Instagram)" if s.storage_backend == "s3" and s.s3_bucket else "تخزين محلي (/uploads) — للإنتاج اربط Cloudflare R2 أو S3",
                "env_keys": ["STORAGE_BACKEND", "S3_BUCKET", "S3_PUBLIC_BASE_URL"],
            },
            {
                "id": "worker",
                "name": "الجدولة والمهام الخلفية",
                "mode": "live" if s.embedded_worker or s.cron_secret else "manual",
                "provider": "embedded" if s.embedded_worker else "cron",
                "detail": "الـ Worker مدمج وشغال تلقائياً" if s.embedded_worker else "يعتمد على /api/cron/tick مع X-Cron-Secret",
                "env_keys": ["EMBEDDED_WORKER", "CRON_SECRET"],
            },
        ]
    }


# ---- Trend Radar Agent ----


@router.get("/brands/{brand_id}/trends")
def list_brand_trends(brand_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    brand = get_brand(brand_id, user, db)
    return [trend_out(t) for t in trends_mod.list_trends(db, brand.id)]


@router.post("/brands/{brand_id}/trends/scan")
def scan_brand_trends(brand_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    brand = get_brand(brand_id, user, db)
    return job_out(enqueue(db, user.company_id, "trends", {"brand_id": brand.id}))


@router.post("/brands/{brand_id}/trends/{trend_id}/to-post")
def convert_trend(brand_id: str, trend_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    brand = get_brand(brand_id, user, db)
    trend = db.get(Trend, trend_id)
    if not trend or trend.brand_id != brand.id or trend.company_id != user.company_id:
        raise HTTPException(404, "التريند مش موجود")
    post = trends_mod.convert_to_post(db, brand, trend)
    return {"trend": trend_out(trend), "post": post_out(post)}


@router.delete("/brands/{brand_id}/trends/{trend_id}")
def dismiss_trend(brand_id: str, trend_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    brand = get_brand(brand_id, user, db)
    trend = db.get(Trend, trend_id)
    if not trend or trend.brand_id != brand.id or trend.company_id != user.company_id:
        raise HTTPException(404, "التريند مش موجود")
    trend.status = "dismissed"
    db.commit()
    return {"ok": True}


# ---- Quality Guard Agent ----


@router.post("/posts/{post_id}/quality-check")
def check_post_quality(post_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    post = db.get(Post, post_id)
    if not post or post.company_id != user.company_id:
        raise HTTPException(404, "البوست مش موجود")
    brand = db.get(Brand, post.brand_id)
    if not brand:
        raise HTTPException(404, "البراند مش موجود")
    return job_out(enqueue(db, user.company_id, "quality_check", {"brand_id": brand.id, "post_id": post.id}))


# ---- Monthly Report & Strategy Feedback Agent ----


@router.get("/brands/{brand_id}/reports")
def list_brand_reports(brand_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    brand = get_brand(brand_id, user, db)
    rows = db.scalars(
        select(MonthlyReport)
        .where(MonthlyReport.brand_id == brand.id)
        .order_by(MonthlyReport.created_at.desc())
        .limit(24)
    ).all()
    return [report_out(r) for r in rows]


@router.post("/brands/{brand_id}/reports/generate")
def generate_brand_report(brand_id: str, body: ReportIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    brand = get_brand(brand_id, user, db)
    if body.month:
        month_key = body.month
    else:
        now = timing.now_local(timing.brand_tz(brand.brief or {}))
        month_key = f"{now.year:04d}-{now.month:02d}"
    return job_out(enqueue(db, user.company_id, "monthly_report", {"brand_id": brand.id, "month": month_key}))


@router.post("/brands/{brand_id}/reports/{report_id}/apply-strategy")
def apply_report_strategy(brand_id: str, report_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    brand = get_brand(brand_id, user, db)
    report = db.get(MonthlyReport, report_id)
    if not report or report.brand_id != brand.id or report.company_id != user.company_id:
        raise HTTPException(404, "التقرير مش موجود")
    try:
        reports_mod.apply_to_strategy(db, brand, report)
    except AIError as exc:
        raise HTTPException(409, exc.message) from exc
    return {"brand": brand_out(brand), "report": report_out(report)}


@router.post("/brands/{brand_id}/metrics/sync")
def sync_brand_metrics(brand_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Refreshes engagement metrics across all published posts for this brand."""
    brand = get_brand(brand_id, user, db)
    posts = list(
        db.scalars(
            select(Post)
            .where(Post.brand_id == brand.id, Post.status == "published")
            .order_by(Post.created_at.desc())
        ).all()
    )
    all_notes: list[str] = []
    synced = 0
    for p in posts:
        out, notes = sync_post_metrics(db, user.company_id, p)
        if out:
            synced += 1
        all_notes.extend(notes)
    db.commit()
    totals = {"likes": 0, "comments": 0, "shares": 0, "reach": 0}
    simulated = False
    for p in posts:
        for m in (p.metrics or {}).values():
            if not isinstance(m, dict):
                continue
            totals["likes"] += int(m.get("likes") or 0)
            totals["comments"] += int(m.get("comments") or 0)
            totals["shares"] += int(m.get("shares") or 0)
            totals["reach"] += int(m.get("reach") or 0)
            if m.get("simulated"):
                simulated = True
    return {
        "synced": synced,
        "published_count": len(posts),
        "totals": totals,
        "simulated": simulated,
        "notes": list(dict.fromkeys(all_notes))[:6],
        "posts": [post_out(p) for p in posts],
    }
