import hashlib
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai import timing
from ..ai import designs
from ..ai.catalog import ALL_LAYOUTS, PHOTO_LAYOUTS
from ..ai.templates import CUT_DESIGNS, cuts_for, pick_cuts
from ..ai.llm import AIError
from ..ai.services import connected_platforms
from ..db import get_db
from ..deps import current_user
from ..jobs import enqueue
from ..models import Brand, Post, SocialAccount, User
from ..security import decrypt
from ..serializers import job_out, post_out
from ..social import meta
from ..social.publisher import publish_post
from ..storage import save_image

router = APIRouter(prefix="/api/posts", tags=["posts"])
MAX_IMAGE_BYTES = 8 * 1024 * 1024


class PostPatch(BaseModel):
    headline: str | None = Field(default=None, max_length=300)
    caption: str | None = Field(default=None, max_length=2200)  # Instagram caption limit
    hashtags: list[str] | None = None
    cta: str | None = Field(default=None, max_length=300)
    template: int | None = Field(default=None, ge=0, le=2)
    day: int | None = Field(default=None, ge=1, le=31)
    time: str | None = Field(default=None, pattern=r"^\d{1,2}:\d{2}$")
    approved: bool | None = None
    subheadline: str | None = Field(default=None, max_length=200)
    badge: str | None = Field(default=None, max_length=40)
    layout: str | None = None
    format: str | None = Field(default=None, pattern="^(post|reel|story)$")


class BackgroundIn(BaseModel):
    prompt: str = Field(default="", max_length=600)
    source: str = Field(default="ai", pattern="^(ai|stock)$")


class DesignsIn(BaseModel):
    mode: str = Field(default="both", pattern="^(both|template|ai)$")
    count: int | None = Field(default=None, ge=1, le=12)  # default: 3 photo templates, or 8 product designs


class RegenIn(BaseModel):
    instruction: str = Field(default="", max_length=500)


class ScheduleIn(BaseModel):
    scheduled_at: datetime | None = None
    local_at: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$")  # in the brand's timezone
    platforms: list[str] = Field(min_length=1)


class PublishNowIn(BaseModel):
    platforms: list[str] = Field(min_length=1)


def _post(post_id: str, user: User, db: Session) -> Post:
    post = db.get(Post, post_id)
    if not post or post.company_id != user.company_id:
        raise HTTPException(404, "البوست مش موجود")
    return post


def _editable(post: Post) -> None:
    if post.status in ("publishing", "published"):
        raise HTTPException(409, "البوست اتنشر خلاص ومينفعش يتعدل")


def _demo_metrics(post: Post, platform: str) -> dict:
    """Deterministic simulated engagement for mock-published posts, clearly marked simulated=True."""
    seed = int(hashlib.sha256(f"{post.id}:{platform}".encode("utf-8")).hexdigest()[:8], 16)
    mult = 1.8 if post.format == "reel" else (1.2 if post.format == "story" else 1.0)
    reach = int((640 + (seed % 2100)) * mult)
    likes = int((38 + ((seed >> 4) % 145)) * mult)
    comments = int((4 + ((seed >> 8) % 24)) * mult)
    shares = int((3 + ((seed >> 12) % 19)) * mult)
    return {"likes": likes, "comments": comments, "shares": shares, "reach": reach, "simulated": True}


def sync_post_metrics(db: Session, company_id: str, post: Post) -> tuple[dict, list[str]]:
    """Refreshes metrics for one published post (live Meta Graph API or labeled demo metrics for mock accounts)."""
    out, notes = {}, []
    for platform, res in (post.publish_results or {}).items():
        if not res.get("ok") or not res.get("id"):
            continue
        acct = db.scalar(select(SocialAccount).where(SocialAccount.company_id == company_id, SocialAccount.platform == platform))
        if not acct:
            notes.append(f"{platform}: الحساب غير متصل حالياً")
            continue
        if acct.provider == "mock":
            out[platform] = _demo_metrics(post, platform)
            notes.append(f"{platform}: أرقام تجريبية للمعاينة (اربط Meta الحقيقي لجلب الأرقام الفعلية)")
            continue
        try:
            out[platform] = meta.post_metrics(
                platform,
                res["id"],
                decrypt(acct.access_token_enc),
                direct_ig=(acct.provider == "instagram"),
            )
        except meta.MetaError as exc:
            notes.append(f"{platform}: {exc}")
    if out:
        post.metrics = {**(post.metrics or {}), **out}
        post.metrics_at = datetime.now(timezone.utc)
    return out, notes


@router.patch("/{post_id}")
def patch_post(post_id: str, body: PostPatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    post = _post(post_id, user, db)
    _editable(post)
    data = body.model_dump(exclude_none=True)
    design = dict(post.design or {})
    for k in ("subheadline", "badge", "layout"):
        if k in data:
            v = data.pop(k)
            if k == "layout" and v not in ALL_LAYOUTS:
                raise HTTPException(422, "شكل التصميم مش معروف")
            if k == "layout" and v in CUT_DESIGNS:
                brand = db.get(Brand, post.brand_id)
                cuts = pick_cuts(brand.style, f"{post.headline} {post.caption}", post.day)
                if not cuts:
                    raise HTTPException(409, "التصميم ده محتاج صورة لمنتجك. ضيفها من «ستايل البراند والمنافسين» الأول")
                design.update(cuts=cuts_for(v, cuts), ratio="9:16" if data.get("format", post.format) == "story" else "4:5")
            design[k] = v
            if k == "layout":
                design.update(mode="template", ai_design_url=None)
    text_changed = any(k in data and data[k] != getattr(post, k) for k in ("headline",)) or any(
        design.get(k) != (post.design or {}).get(k) for k in ("subheadline", "badge"))
    if "format" in data and data["format"] != post.format:
        design.pop("variants", None)
        if design.get("cuts"):
            design["ratio"] = "9:16" if data["format"] == "story" else "4:5"
        design = designs.drop_painted(design)
    if text_changed:  # an AI design has the old words painted into it
        design = designs.drop_painted(design)
    design_changed = design != (post.design or {}) or any(k in data for k in ("headline", "cta", "template", "format"))
    post.design = design
    for k, v in data.items():
        setattr(post, k, v)
    if design_changed:
        post.image_url = None
        if "approved" not in data:
            post.approved = False
    if design_changed or "caption" in data or "hashtags" in data:
        post.quality_review = None
    if post.status == "scheduled" and not post.approved:
        post.status, post.scheduled_at = "draft", None
    if data.get("approved") and post.status == "draft" and post.image_url and design.get("plan"):
        _apply_plan(db, post, user)
    db.commit()
    return post_out(post)


def _apply_plan(db: Session, post: Post, user: User) -> None:
    """The agent planned a time and platforms for this post: schedule it as soon as the owner approves it."""
    plan = (post.design or {}).get("plan") or {}
    platforms = [p for p in plan.get("platforms", []) if p in connected_platforms(db, user.company_id)]
    if not platforms or not plan.get("local_at"):
        return
    brand = db.get(Brand, post.brand_id)
    at = timing.local_to_utc(plan["local_at"], timing.brand_tz(brand.brief if brand else {}))
    now = datetime.now(timezone.utc)
    post.scheduled_at = at if at > now else now
    post.platforms, post.status, post.error, post.attempts = platforms, "scheduled", "", 0


@router.post("/{post_id}/regenerate")
def regenerate(post_id: str, body: RegenIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    post = _post(post_id, user, db)
    _editable(post)
    return job_out(enqueue(db, user.company_id, "regen", {"brand_id": post.brand_id, "post_id": post.id, "instruction": body.instruction}))


@router.post("/{post_id}/image")
async def upload_image(post_id: str, file: UploadFile = File(...), user: User = Depends(current_user), db: Session = Depends(get_db)):
    post = _post(post_id, user, db)
    _editable(post)
    if file.content_type not in ("image/png", "image/jpeg"):
        raise HTTPException(415, "الصورة لازم تكون PNG أو JPEG")
    data = await file.read()
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "الصورة أكبر من 8MB")
    ext = "png" if file.content_type == "image/png" else "jpg"
    post.quality_review = None
    post.image_url = save_image(data, user.company_id, ext, file.content_type)
    db.commit()
    return post_out(post)


def _check_accounts_ready(db: Session, user: User, post: Post, platforms: list[str]) -> list[str]:
    unique = list(dict.fromkeys(platforms))
    accts = list(db.scalars(select(SocialAccount).where(SocialAccount.company_id == user.company_id)).all())
    by_plat = {a.platform: a for a in accts}
    missing = [p for p in unique if p not in by_plat]
    if missing:
        raise HTTPException(409, f"اربط الحسابات دي الأول: {', '.join(missing)}")
    needs_media = any(by_plat[p].provider != "mock" for p in unique)
    if needs_media and not post.image_url and not post.video_url:
        raise HTTPException(409, "التصميم لسه ما اترفعش — اضغط «اعتمد» على البوست الأول")
    return unique


@router.post("/{post_id}/schedule")
def schedule(post_id: str, body: ScheduleIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    post = _post(post_id, user, db)
    _editable(post)
    if not post.approved:
        raise HTTPException(409, "اعتمد البوست الأول")
    chosen = _check_accounts_ready(db, user, post, body.platforms)
    if body.local_at:
        brand = db.get(Brand, post.brand_id)
        at = timing.local_to_utc(body.local_at, timing.brand_tz(brand.brief if brand else {}))
    elif body.scheduled_at:
        at = body.scheduled_at if body.scheduled_at.tzinfo else body.scheduled_at.replace(tzinfo=timezone.utc)
    else:
        raise HTTPException(422, "حدد ميعاد النشر")
    post.scheduled_at, post.platforms, post.status, post.error, post.attempts = at, chosen, "scheduled", "", 0
    db.commit()
    return post_out(post)


@router.post("/{post_id}/publish-now")
def publish_now(post_id: str, body: PublishNowIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Publishes immediately without waiting for the background worker loop."""
    post = _post(post_id, user, db)
    _editable(post)
    if not post.approved:
        raise HTTPException(409, "اعتمد البوست الأول")
    chosen = _check_accounts_ready(db, user, post, body.platforms)
    now = datetime.now(timezone.utc)
    post.platforms = chosen
    post.scheduled_at = now
    post.status = "publishing"
    db.commit()

    results = publish_post(db, post)
    post.attempts += 1
    post.publish_results = {**(post.publish_results or {}), **results}
    failed = [k for k, v in results.items() if not v.get("ok")]
    if not failed:
        post.status, post.error = "published", ""
        # Populate initial metrics right away for mock accounts so the user sees immediate results
        sync_post_metrics(db, user.company_id, post)
    else:
        post.status = "failed" if len(failed) == len(results) else "published"
        post.error = "; ".join(f"{k}: {results[k].get('error')}" for k in failed)
    db.commit()
    return post_out(post)


@router.post("/{post_id}/unschedule")
def unschedule(post_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    post = _post(post_id, user, db)
    if post.status != "scheduled":
        raise HTTPException(409, "البوست مش مجدول")
    post.status, post.scheduled_at = "draft", None
    db.commit()
    return post_out(post)


@router.post("/{post_id}/designs")
def make_designs(post_id: str, body: DesignsIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Several finished options for one post: designer templates, complete AI designs, or both."""
    post = _post(post_id, user, db)
    _editable(post)
    return job_out(enqueue(db, user.company_id, "designs", {"brand_id": post.brand_id, "post_id": post.id, "mode": body.mode, "count": body.count}))


@router.post("/{post_id}/designs/{variant_id}/choose")
def choose_design(post_id: str, variant_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    post = _post(post_id, user, db)
    _editable(post)
    if post.status == "scheduled":
        raise HTTPException(409, "البوست مجدول. الغي الجدولة الأول عشان تغيّر التصميم")
    try:
        return post_out(designs.choose(db, post, variant_id))
    except AIError as exc:
        raise HTTPException(404, exc.message)


@router.post("/{post_id}/background")
def background(post_id: str, body: BackgroundIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    post = _post(post_id, user, db)
    _editable(post)
    return job_out(enqueue(db, user.company_id, "background", {"brand_id": post.brand_id, "post_id": post.id,
                                                            "prompt": body.prompt, "source": body.source}))


@router.post("/{post_id}/background/upload")
async def upload_background(post_id: str, file: UploadFile = File(...), user: User = Depends(current_user), db: Session = Depends(get_db)):
    """The owner's own photo (their real product) as the design background."""
    post = _post(post_id, user, db)
    _editable(post)
    if file.content_type not in ("image/png", "image/jpeg", "image/webp"):
        raise HTTPException(415, "الصورة لازم تكون PNG أو JPEG أو WEBP")
    data = await file.read()
    if len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "الصورة أكبر من 8MB")
    ext = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}[file.content_type]
    post.bg_url = save_image(data, user.company_id, ext, file.content_type)
    post.image_url, post.approved, post.quality_review = None, False, None
    design = dict(post.design or {})
    design.pop("photo_credit", None)
    design.pop("variants", None)
    design.update(bg_source="upload", mode="template", ai_design_url=None)
    if design.get("layout") not in PHOTO_LAYOUTS:
        design["layout"] = "photo_overlay"
    post.design = design
    db.commit()
    return post_out(post)


@router.post("/{post_id}/metrics")
def refresh_metrics(post_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Reads real likes, comments and reach back from Meta, or clearly-labeled demo metrics in mock mode."""
    post = _post(post_id, user, db)
    _, notes = sync_post_metrics(db, user.company_id, post)
    db.commit()
    return {**post_out(post), "notes": notes}
