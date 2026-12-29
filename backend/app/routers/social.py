import os
import re
from pathlib import Path
from urllib.parse import quote

import jwt
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..deps import current_user, is_admin
from ..models import SocialAccount, User
from ..security import create_token, decode_token, decrypt, encrypt
from ..serializers import account_out
from ..social import meta

router = APIRouter(prefix="/api/social", tags=["social"])
PLATFORMS = ["instagram", "facebook", "tiktok", "snapchat", "x"]
MOCK_PLATFORMS = [*PLATFORMS, "meta_ads"]
PLATFORM_NAMES = {
    "instagram": "Instagram",
    "facebook": "Facebook",
    "tiktok": "TikTok",
    "snapchat": "Snapchat",
    "x": "X",
    "meta_ads": "Meta Ads Manager",
}


class MockConnectIn(BaseModel):
    platform: str


class TokenIn(BaseModel):
    token: str


class MetaConfigIn(BaseModel):
    app_id: str = Field(min_length=6, max_length=64)
    app_secret: str = Field(min_length=12, max_length=128)


class MetaSelectIn(BaseModel):
    page_id: str = Field(min_length=1, max_length=120)
    ad_account_id: str = Field(default="", max_length=120)


def _write_env_values(updates: dict[str, str]) -> None:
    """Safely updates specific keys in backend/.env while preserving all other settings."""
    env_path = Path(__file__).resolve().parents[2] / ".env"
    lines = env_path.read_text(encoding="utf-8").splitlines() if env_path.exists() else []
    seen: set[str] = set()
    out: list[str] = []
    for line in lines:
        m = re.match(r"^\s*([A-Z0-9_]+)\s*=", line)
        if m and m.group(1) in updates:
            key = m.group(1)
            out.append(f"{key}={updates[key]}")
            seen.add(key)
        else:
            out.append(line)
    for key, val in updates.items():
        if key not in seen:
            out.append(f"{key}={val}")
    env_path.write_text("\n".join(out) + "\n", encoding="utf-8")


def save_meta_assets(db: Session, company_id: str, token: str, assets: dict, *, replace_ads: bool = True) -> list[SocialAccount]:
    """Saves connected Meta assets (Facebook Page, linked Instagram Business account, and Ad Account)."""
    pages = sorted(assets["pages"], key=lambda p: 0 if p.get("instagram_business_account") else 1)
    to_replace = []
    if pages:
        to_replace.extend(["facebook", "instagram"])
    if assets.get("ad_accounts") or replace_ads:
        to_replace.append("meta_ads")
    if to_replace:
        db.execute(delete(SocialAccount).where(SocialAccount.company_id == company_id,
                                               SocialAccount.platform.in_(to_replace)))
    saved = []
    if pages:
        page = pages[0]
        saved.append(SocialAccount(company_id=company_id, provider="meta", platform="facebook", external_id=page["id"],
                                   name=page.get("name", ""), access_token_enc=encrypt(page["access_token"])))
        ig = page.get("instagram_business_account")
        if ig:
            saved.append(SocialAccount(company_id=company_id, provider="meta", platform="instagram", external_id=ig["id"],
                                       name=ig.get("username", ""), access_token_enc=encrypt(page["access_token"])))
    if assets.get("ad_accounts"):
        ad = assets["ad_accounts"][0]
        saved.append(SocialAccount(company_id=company_id, provider="meta", platform="meta_ads", external_id=ad["id"],
                                   name=ad.get("name", ""), access_token_enc=encrypt(token), extra={"currency": ad.get("currency")}))
    db.add_all(saved)
    db.commit()
    return saved


@router.get("/status")
def status():
    s = get_settings()
    return {
        "live": s.social_live,
        "meta_configured": bool(s.meta_app_id and s.meta_app_secret),
        "instagram_direct_configured": bool(s.instagram_app_id and s.instagram_app_secret),
        "has_env_token": bool(s.meta_page_access_token.strip()),
        "redirect_uri": meta.redirect_uri(),
        "instagram_redirect_uri": meta.ig_redirect_uri(),
        "platforms": PLATFORMS,
        "live_platforms": sorted(["facebook", "instagram"]),
        "token_connect": True,
    }


@router.post("/meta/configure")
def configure_meta(body: MetaConfigIn, user: User = Depends(current_user)):
    """Saves META_APP_ID and META_APP_SECRET to backend/.env and activates live OAuth immediately."""
    if not is_admin(user):  # app keys are shared by every company, so an empty ADMIN_EMAILS means nobody, not everybody
        raise HTTPException(403, "الإعداد ده للأدمن فقط. ضيف إيميلك في ADMIN_EMAILS على السيرفر الأول")
    app_id = body.app_id.strip()
    app_secret = body.app_secret.strip()
    if not app_id.isdigit():
        raise HTTPException(422, "META_APP_ID لازم يكون أرقام فقط من صفحة تطبيق Meta")
    if "\n" in app_secret or "\r" in app_secret:
        raise HTTPException(422, "قيمة App Secret غير صالحة")
    saved_file = True
    try:
        _write_env_values({"META_APP_ID": app_id, "META_APP_SECRET": app_secret})
    except OSError:
        saved_file = False  # serverless read-only filesystem (Vercel)
    os.environ["META_APP_ID"] = app_id
    os.environ["META_APP_SECRET"] = app_secret
    get_settings.cache_clear()
    new_s = get_settings()
    return {
        "ok": True,
        "live": new_s.social_live,
        "meta_configured": bool(new_s.meta_app_id and new_s.meta_app_secret),
        "redirect_uri": meta.redirect_uri(),
        "persisted_to_env": saved_file,
        "message": (
            "تم حفظ إعدادات تطبيق Meta وتفعيل الربط الرسمي بـ Facebook فوراً!"
            if saved_file
            else "تم تفعيل الإعدادات مؤقتاً — لحفظها دائماً على Vercel أضف META_APP_ID و META_APP_SECRET في Environment Variables."
        ),
    }


@router.get("/meta/assets")
def meta_available_assets(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Lists all Facebook Pages, linked Instagram Business accounts, and Ad Accounts accessible by the saved Meta token."""
    rows = db.scalars(select(SocialAccount).where(SocialAccount.company_id == user.company_id, SocialAccount.provider == "meta")).all()
    if not rows:
        return {"pages": [], "ad_accounts": [], "connected": False}
    token = ""
    for pref in ("meta_ads", "facebook", "instagram"):
        acct = next((r for r in rows if r.platform == pref and r.access_token_enc), None)
        if acct:
            token = decrypt(acct.access_token_enc)
            break
    if not token:
        return {"pages": [], "ad_accounts": [], "connected": False}
    try:
        _, assets = meta.assets_from_token(token)
    except meta.MetaError as exc:
        raise HTTPException(400, f"مش قادرين نقرا صفحات Meta: {exc}")
    pages_safe = [
        {
            "id": p["id"],
            "name": p.get("name", ""),
            "has_instagram": bool(p.get("instagram_business_account")),
            "instagram_username": (p.get("instagram_business_account") or {}).get("username", ""),
        }
        for p in (assets.get("pages") or [])
    ]
    ads_safe = [
        {"id": a["id"], "name": a.get("name", ""), "currency": a.get("currency", "")}
        for a in (assets.get("ad_accounts") or [])
    ]
    return {"connected": True, "pages": pages_safe, "ad_accounts": ads_safe}


@router.post("/meta/select")
def meta_select_assets(body: MetaSelectIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Switches the company's active Facebook Page (+ linked Instagram) and Ad Account from the granted Meta token."""
    rows = db.scalars(select(SocialAccount).where(SocialAccount.company_id == user.company_id, SocialAccount.provider == "meta")).all()
    source = next((r for r in rows if r.platform == "meta_ads"), None) or next((r for r in rows if r.access_token_enc), None)
    if not source:
        raise HTTPException(404, "اربط حساب Facebook أولاً")
    token = decrypt(source.access_token_enc)
    try:
        long_token, assets = meta.assets_from_token(token)
    except meta.MetaError as exc:
        raise HTTPException(400, f"Meta رفضت التوكن: {exc}")
    page = next((p for p in (assets.get("pages") or []) if p["id"] == body.page_id), None)
    if not page:
        raise HTTPException(404, "الصفحة دي مش موجودة في حساب Meta المربوط")
    chosen_ads = [a for a in (assets.get("ad_accounts") or []) if a["id"] == body.ad_account_id] if body.ad_account_id else (assets.get("ad_accounts") or [])[:1]
    saved = save_meta_assets(db, user.company_id, long_token, {"pages": [page], "ad_accounts": chosen_ads}, replace_ads=bool(body.ad_account_id))
    return [account_out(a) for a in saved]


@router.get("/accounts")
def accounts(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(SocialAccount).where(SocialAccount.company_id == user.company_id)).all()
    return [account_out(a) for a in rows]


@router.delete("/accounts/{account_id}")
def disconnect(account_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    acct = db.get(SocialAccount, account_id)
    if not acct or acct.company_id != user.company_id:
        raise HTTPException(404, "الحساب مش موجود")
    db.delete(acct)
    db.commit()
    return {"ok": True}


@router.post("/accounts/{account_id}/verify")
def verify_account(account_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Verifies that a connected social account is active and reachable."""
    acct = db.get(SocialAccount, account_id)
    if not acct or acct.company_id != user.company_id:
        raise HTTPException(404, "الحساب مش موجود")
    if acct.provider == "mock":
        return {
            "ok": True,
            "live": False,
            "platform": acct.platform,
            "name": acct.name,
            "message": "الحساب التجريبي شغال وجاهز للجدولة والنشر والنتائج التجريبية.",
        }
    if acct.provider == "instagram":
        try:
            token = decrypt(acct.access_token_enc)
            prof = meta.ig_profile(token)
            uname = prof.get("username") or acct.name
            return {
                "ok": True,
                "live": True,
                "platform": "instagram",
                "name": f"@{uname}" if uname and not str(uname).startswith("@") else uname,
                "message": f"الاتصال المباشر بـ Instagram شغال تمام (@{str(uname).lstrip('@')}).",
            }
        except meta.MetaError as exc:
            return {"ok": False, "live": True, "platform": "instagram", "name": acct.name, "message": str(exc)}
    try:
        token = decrypt(acct.access_token_enc)
        _, assets = meta.assets_from_token(token)
        pages = assets.get("pages") or []
        return {
            "ok": True,
            "live": True,
            "platform": acct.platform,
            "name": acct.name,
            "pages_count": len(pages),
            "message": f"الاتصال بـ Meta شغال تمام ({acct.name}).",
        }
    except meta.MetaError as exc:
        return {"ok": False, "live": True, "platform": acct.platform, "name": acct.name, "message": str(exc)}


@router.post("/mock/connect")
def mock_connect(body: MockConnectIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if get_settings().social_live:
        raise HTTPException(409, "الربط التجريبي مقفول في وضع النشر الحقيقي")
    if body.platform not in MOCK_PLATFORMS:
        raise HTTPException(422, "منصة غير معروفة")
    db.execute(delete(SocialAccount).where(SocialAccount.company_id == user.company_id, SocialAccount.platform == body.platform))
    label = PLATFORM_NAMES.get(body.platform, body.platform)
    acct = SocialAccount(company_id=user.company_id, provider="mock", platform=body.platform,
                         external_id=f"mock-{body.platform}", name=f"حساب {label} تجريبي")
    db.add(acct)
    db.commit()
    return account_out(acct)


@router.post("/mock/connect-all")
def mock_connect_all(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """One-click demo setup: connects Facebook, Instagram, and Meta Ads Manager for full workflow testing."""
    if get_settings().social_live:
        raise HTTPException(409, "الربط التجريبي مقفول في وضع النشر الحقيقي")
    targets = ["facebook", "instagram", "meta_ads"]
    db.execute(delete(SocialAccount).where(SocialAccount.company_id == user.company_id, SocialAccount.platform.in_(targets)))
    saved = [
        SocialAccount(company_id=user.company_id, provider="mock", platform=pl,
                      external_id=f"mock-{pl}", name=f"حساب {PLATFORM_NAMES[pl]} تجريبي")
        for pl in targets
    ]
    db.add_all(saved)
    db.commit()
    return [account_out(a) for a in saved]


@router.get("/meta/login-url")
def meta_login_url(user: User = Depends(current_user)):
    s = get_settings()
    if not (s.meta_app_id and s.meta_app_secret):
        raise HTTPException(409, "تطبيق Meta مش متظبط (META_APP_ID و META_APP_SECRET)")
    state = create_token(user.id, purpose="meta_oauth", minutes=15, extra={"company_id": user.company_id})
    return {"url": meta.login_url(state)}


@router.get("/meta/callback")
def meta_callback(code: str = "", state: str = "", error: str = "", db: Session = Depends(get_db)):
    front = get_settings().frontend_url.rstrip("/")
    if error or not code:
        return RedirectResponse(f"{front}/settings?meta=cancelled")
    try:
        data = decode_token(state, purpose="meta_oauth")
    except jwt.PyJWTError:
        return RedirectResponse(f"{front}/settings?meta=expired")
    company_id = data["company_id"]
    try:
        token = meta.exchange_code(code)
        assets = meta.list_assets(token)
    except meta.MetaError as exc:
        return RedirectResponse(f"{front}/settings?meta=error&reason={quote(str(exc)[:140])}")
    saved = save_meta_assets(db, company_id, token, assets, replace_ads=True)
    return RedirectResponse(f"{front}/settings?meta=connected&pick=1")


@router.post("/instagram/configure")
def configure_instagram(body: MetaConfigIn, user: User = Depends(current_user)):
    """Saves INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET to activate standalone Instagram Login OAuth."""
    if not is_admin(user):  # app keys are shared by every company, so an empty ADMIN_EMAILS means nobody, not everybody
        raise HTTPException(403, "الإعداد ده للأدمن فقط. ضيف إيميلك في ADMIN_EMAILS على السيرفر الأول")
    app_id = body.app_id.strip()
    app_secret = body.app_secret.strip()
    if not app_id.isdigit():
        raise HTTPException(422, "INSTAGRAM_APP_ID لازم يكون أرقام فقط من Meta for Developers")
    if "\n" in app_secret or "\r" in app_secret:
        raise HTTPException(422, "قيمة Instagram App Secret غير صالحة")
    saved_file = True
    try:
        _write_env_values({"INSTAGRAM_APP_ID": app_id, "INSTAGRAM_APP_SECRET": app_secret})
    except OSError:
        saved_file = False
    os.environ["INSTAGRAM_APP_ID"] = app_id
    os.environ["INSTAGRAM_APP_SECRET"] = app_secret
    get_settings.cache_clear()
    new_s = get_settings()
    return {
        "ok": True,
        "instagram_direct_configured": bool(new_s.instagram_app_id and new_s.instagram_app_secret),
        "instagram_redirect_uri": meta.ig_redirect_uri(),
        "persisted_to_env": saved_file,
        "message": (
            "تم تفعيل الربط المباشر بـ Instagram بنجاح."
            if saved_file
            else "تم تفعيل الإعدادات مؤقتاً — لحفظها دائماً على Vercel أضف INSTAGRAM_APP_ID و INSTAGRAM_APP_SECRET في Environment Variables."
        ),
    }


@router.get("/instagram/login-url")
def instagram_login_url(user: User = Depends(current_user)):
    """Returns the official direct Instagram Login OAuth URL (no Facebook Page required)."""
    s = get_settings()
    if not (s.instagram_app_id and s.instagram_app_secret):
        raise HTTPException(409, "الربط المباشر بـ Instagram محتاج تفعيل INSTAGRAM_APP_ID و INSTAGRAM_APP_SECRET")
    state = create_token(user.id, purpose="ig_oauth", minutes=15, extra={"company_id": user.company_id})
    return {"url": meta.ig_login_url(state)}


@router.get("/instagram/callback")
def instagram_callback(code: str = "", state: str = "", error: str = "", db: Session = Depends(get_db)):
    """Handles redirect from direct Instagram Login and saves the connected Instagram account."""
    front = get_settings().frontend_url.rstrip("/")
    if error or not code:
        return RedirectResponse(f"{front}/settings?meta=cancelled")
    try:
        data = decode_token(state, purpose="ig_oauth")
    except jwt.PyJWTError:
        return RedirectResponse(f"{front}/settings?meta=expired")
    company_id = data["company_id"]
    try:
        clean_code = code.split("#")[0]
        token = meta.ig_exchange_code(clean_code)
        prof = meta.ig_profile(token)
    except meta.MetaError as exc:
        return RedirectResponse(f"{front}/settings?meta=error&reason={quote(str(exc)[:140])}")
    ig_id = str(prof.get("user_id") or prof.get("id") or "")
    username = prof.get("username") or prof.get("name") or "Instagram"
    db.execute(delete(SocialAccount).where(SocialAccount.company_id == company_id, SocialAccount.platform == "instagram"))
    db.add(SocialAccount(
        company_id=company_id,
        provider="instagram",
        platform="instagram",
        external_id=ig_id,
        name=f"@{username}",
        access_token_enc=encrypt(token),
        extra={"account_type": prof.get("account_type", "")},
    ))
    db.commit()
    return RedirectResponse(f"{front}/settings?meta=ig_connected")


@router.post("/meta/connect-env")
def meta_connect_env(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """One-click connect using the server's pre-configured META_PAGE_ACCESS_TOKEN (never exposed to client)."""
    token = get_settings().meta_page_access_token.strip()
    if len(token) < 20:
        raise HTTPException(409, "مفيش META_PAGE_ACCESS_TOKEN مضبوط على السيرفر")
    try:
        long_token, assets = meta.assets_from_token(token)
    except meta.MetaError as exc:
        raise HTTPException(400, f"Meta رفضت التوكن المحفوظ: {exc}")
    if not assets["pages"]:
        raise HTTPException(400, "التوكن المحفوظ مش شايف أي صفحة. اتأكد من صلاحية pages_show_list")
    saved = save_meta_assets(db, user.company_id, long_token, assets, replace_ads=bool(assets.get("ad_accounts")))
    return [account_out(a) for a in saved]


@router.post("/meta/token")
def meta_token(body: TokenIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Connect with a token pasted by the owner (Graph API Explorer). Works while the Meta app is in
    Development mode for pages whose admins have a role on the app."""
    token = body.token.strip()
    if len(token) < 20:
        raise HTTPException(422, "التوكن قصير، اتأكد إنك نسخته كامل")
    try:
        long_token, assets = meta.assets_from_token(token)
    except meta.MetaError as exc:
        raise HTTPException(400, f"Meta رفضت التوكن: {exc}")
    if not assets["pages"]:
        raise HTTPException(400, "التوكن مش شايف أي صفحة. اتأكد من صلاحية pages_show_list وإنك أدمن على الصفحة")
    saved = save_meta_assets(db, user.company_id, long_token, assets, replace_ads=bool(assets.get("ad_accounts")))
    return [account_out(a) for a in saved]
