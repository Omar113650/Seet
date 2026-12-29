import hashlib

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import current_user, get_brand
from ..models import AdCampaign, SocialAccount, User
from ..security import decrypt
from ..serializers import campaign_out
from ..social import meta

router = APIRouter(prefix="/api/ads", tags=["ads"])


class CampaignIn(BaseModel):
    brand_id: str = ""
    plan: dict


class ToggleIn(BaseModel):
    active: bool
    confirm_spend: bool = False  # turning an ad on spends real money, so the owner says yes to that exact step


def _needs_confirmation(body: ToggleIn) -> None:
    if body.active and not body.confirm_spend:
        raise HTTPException(428, "التشغيل هيبدأ صرف فلوس حقيقية. أكّد الصرف الأول")


@router.get("/meta/overview")
def meta_overview(date_preset: str = "last_30d", user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Syncs all real Campaigns, Ad Sets (Groups), Ads, and Insights from the connected Meta Ad Account."""
    acct = db.scalar(select(SocialAccount).where(
        SocialAccount.company_id == user.company_id,
        SocialAccount.platform == "meta_ads",
    ))
    if not acct:
        return {
            "connected": False,
            "simulated": False,
            "account": None,
            "date_preset": date_preset,
            "totals": {"spend": 0, "impressions": 0, "reach": 0, "clicks": 0, "conversions": 0, "ctr": 0, "cpc": 0, "cpm": 0},
            "campaigns": [],
            "adsets": [],
            "ads": [],
        }
    if acct.provider == "mock":
        return {
            "connected": True,
            "simulated": True,
            "account": {"id": acct.external_id, "name": acct.name, "currency": (acct.extra or {}).get("currency") or "EGP", "amount_spent": 0},
            "date_preset": date_preset,
            "totals": {"spend": 0, "impressions": 0, "reach": 0, "clicks": 0, "conversions": 0, "ctr": 0, "cpc": 0, "cpm": 0},
            "campaigns": [],
            "adsets": [],
            "ads": [],
        }
    try:
        data = meta.list_ad_account_data(acct.external_id, decrypt(acct.access_token_enc), date_preset=date_preset)
    except meta.MetaError as exc:
        raise HTTPException(502, f"تعذّر سحب حملات Meta Ads: {exc}")
    return {"connected": True, "simulated": False, **data}


@router.patch("/meta/object/{meta_id}/toggle")
def toggle_meta_object(meta_id: str, body: ToggleIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Pauses or activates ANY Meta Campaign, Ad Set, or Ad directly in Meta Ads Manager."""
    _needs_confirmation(body)
    acct = db.scalar(select(SocialAccount).where(
        SocialAccount.company_id == user.company_id,
        SocialAccount.platform == "meta_ads",
    ))
    if not acct:
        raise HTTPException(409, "اربط حساب Meta Ads الأول")
    new_status = "ACTIVE" if body.active else "PAUSED"
    if acct.provider != "mock":
        try:
            meta.toggle_campaign_status(meta_id, decrypt(acct.access_token_enc), new_status)
        except meta.MetaError as exc:
            raise HTTPException(502, str(exc))
    # Keep matching local AdCampaign row in sync and cascade status to its AdSet + Ad
    local_rows = db.scalars(select(AdCampaign).where(AdCampaign.company_id == user.company_id)).all()
    for row in local_rows:
        ext = row.external_ids or {}
        if ext.get("meta_campaign_id") == meta_id:
            if acct.provider != "mock":
                token = decrypt(acct.access_token_enc)
                for child_key in ("meta_adset_id", "meta_ad_id"):
                    child_id = ext.get(child_key)
                    if child_id:
                        try:
                            meta.toggle_campaign_status(child_id, token, new_status)
                        except meta.MetaError:
                            pass
            row.status = "active" if body.active else "created_paused"
            row.external_ids = {**ext, "meta_status": new_status}
    db.commit()
    return {"ok": True, "id": meta_id, "status": new_status}


@router.get("/campaigns")
def list_campaigns(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(AdCampaign).where(AdCampaign.company_id == user.company_id).order_by(AdCampaign.created_at.desc())).all()
    return [campaign_out(c) for c in rows]


@router.post("/campaigns")
def save_campaign(body: CampaignIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    from ..models import Brand
    if body.brand_id:
        brand = get_brand(body.brand_id, user, db)
    else:
        brand = db.scalar(select(Brand).where(Brand.company_id == user.company_id).order_by(Brand.created_at.asc()))
        if not brand:
            brand = Brand(
                company_id=user.company_id,
                name=str((body.plan or {}).get("campaign_name") or "حملات الإعلانات")[:60],
                brief={"idea": "مساحة حملات إعلانية", "market": "EG", "dialect": "egyptian"},
            )
            db.add(brand)
            db.flush()
    p = body.plan
    try:
        camp = AdCampaign(company_id=user.company_id, brand_id=brand.id, objective=str(p["objective"]),
                          budget=float(p["budget"]), currency=str(p["currency"]), days=int(p["days"]),
                          platforms=[str(x.get("platform")) for x in p.get("split", [])], plan=p)
    except (KeyError, TypeError, ValueError):
        raise HTTPException(422, "الخطة ناقصة بيانات")
    db.add(camp)
    db.commit()
    return campaign_out(camp)


def _campaign(cid: str, user: User, db: Session) -> AdCampaign:
    c = db.get(AdCampaign, cid)
    if not c or c.company_id != user.company_id:
        raise HTTPException(404, "الحملة مش موجودة")
    return c


@router.delete("/campaigns/{campaign_id}")
def delete_campaign(campaign_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    c = _campaign(campaign_id, user, db)
    db.delete(c)
    db.commit()
    return {"ok": True}


@router.patch("/campaigns/{campaign_id}/toggle")
def toggle_campaign(campaign_id: str, body: ToggleIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Switches a launched Meta campaign between ACTIVE and PAUSED (safe on mock and live Meta accounts)."""
    _needs_confirmation(body)
    c = _campaign(campaign_id, user, db)
    ext = c.external_ids or {}
    mid = ext.get("meta_campaign_id")
    if not mid:
        raise HTTPException(409, "أنشئ الحملة في Meta الأول")
    new_meta_status = "ACTIVE" if body.active else "PAUSED"
    if ext.get("simulated"):
        c.status = "active" if body.active else "created_paused"
        c.external_ids = {**ext, "meta_status": new_meta_status}
        db.commit()
        return campaign_out(c)
    acct = db.scalar(select(SocialAccount).where(SocialAccount.company_id == user.company_id, SocialAccount.platform == "meta_ads"))
    if not acct:
        raise HTTPException(409, "اربط حساب Meta Ads الأول")
    try:
        meta.toggle_campaign_status(mid, decrypt(acct.access_token_enc), new_meta_status)
        c.status = "active" if body.active else "created_paused"
        c.external_ids = {**ext, "meta_status": new_meta_status}
        c.error = ""
    except meta.MetaError as exc:
        raise HTTPException(502, str(exc))
    db.commit()
    return campaign_out(c)


@router.post("/campaigns/{campaign_id}/launch")
def launch(campaign_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Creates the campaign in Meta Ads Manager as PAUSED (no spend). Supports both live Meta and demo Meta Ads accounts."""
    c = _campaign(campaign_id, user, db)
    if c.status == "created_paused":
        raise HTTPException(409, "الحملة اتعملت قبل كده")
    acct = db.scalar(select(SocialAccount).where(SocialAccount.company_id == user.company_id,
                                                 SocialAccount.platform == "meta_ads"))
    if not acct:
        c.status = "ready"
        db.commit()
        return campaign_out(c)
    if acct.provider == "mock":
        c.external_ids = {"meta_campaign_id": f"mock_camp_{c.id[:8]}", "simulated": True}
        c.status, c.error = "created_paused", ""
        db.commit()
        return campaign_out(c)
    try:
        plan = c.plan or {}
        aud = plan.get("audience") or {}
        first_ad = (plan.get("ads") or [{}])[0] or {}
        age_str = str(aud.get("age") or "18-55")
        age_parts = [int(x) for x in age_str.replace("–", "-").split("-") if x.strip().isdigit()]
        age_min = age_parts[0] if len(age_parts) >= 1 else 18
        age_max = age_parts[-1] if len(age_parts) >= 2 else 55
        daily_budget = float(plan.get("daily_budget") or (c.budget / max(1, c.days)))
        camp_name = str(plan.get("campaign_name") or first_ad.get("headline") or f"Seet · {c.objective}")
        acct_currency = str((acct.extra or {}).get("currency") or c.currency or "EGP")

        fb_acct = db.scalar(select(SocialAccount).where(
            SocialAccount.company_id == user.company_id,
            SocialAccount.platform == "facebook",
            SocialAccount.provider == "meta",
        ))
        ig_acct = db.scalar(select(SocialAccount).where(
            SocialAccount.company_id == user.company_id,
            SocialAccount.platform == "instagram",
            SocialAccount.provider == "meta",
        ))

        created = meta.create_full_paused_campaign(
            acct.external_id,
            decrypt(acct.access_token_enc),
            name=camp_name,
            objective=c.objective,
            daily_budget=daily_budget,
            currency=acct_currency,
            locations=aud.get("locations") or [],
            age_min=age_min,
            age_max=age_max,
            gender=str(aud.get("gender") or "الكل"),
            placements=plan.get("placements") or {},
            page_id=fb_acct.external_id if fb_acct else "",
            instagram_actor_id=ig_acct.external_id if ig_acct else "",
            ad_name=str(first_ad.get("headline") or camp_name),
            headline=str(first_ad.get("headline") or camp_name),
            primary_text=str(first_ad.get("primary_text") or camp_name),
            target_url=str(plan.get("target_url") or ""),
            cta=str(first_ad.get("cta") or "اعرف المزيد"),
            image_data_url=str(plan.get("image_data_url") or ""),
        )
        c.external_ids = {
            "meta_campaign_id": created["campaign_id"],
            "meta_adset_id": created.get("adset_id", ""),
            "meta_creative_id": created.get("creative_id", ""),
            "meta_ad_id": created.get("ad_id", ""),
            "meta_status": "PAUSED",
            "adset_warning": created.get("adset_warning", ""),
            "ad_warning": created.get("ad_warning", ""),
        }
        c.status = "created_paused"
        c.error = ""
    except meta.MetaError as exc:
        c.status, c.error = "failed", str(exc)
    db.commit()
    return campaign_out(c)


def _demo_insights(c: AdCampaign) -> dict:
    seed = int(hashlib.sha256(c.id.encode("utf-8")).hexdigest()[:8], 16)
    budget = max(100.0, float(c.budget or 1000))
    spend = round(budget * 0.18, 2)
    impressions = int(budget * (3.2 + (seed % 15) / 10.0))
    reach = int(impressions * 0.78)
    ctr = round(1.8 + (seed % 18) / 10.0, 2)
    clicks = max(12, int(impressions * (ctr / 100.0)))
    cpc = round(spend / max(1, clicks), 2)
    return {
        "impressions": impressions,
        "reach": reach,
        "clicks": clicks,
        "spend": spend,
        "cpc": cpc,
        "ctr": ctr,
        "simulated": True,
    }


@router.get("/campaigns/{campaign_id}/insights")
def insights(campaign_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    c = _campaign(campaign_id, user, db)
    ext = c.external_ids or {}
    mid = ext.get("meta_campaign_id")
    if ext.get("simulated"):
        return {"available": True, "simulated": True, "data": _demo_insights(c)}
    if not mid:
        return {"available": False}
    acct = db.scalar(select(SocialAccount).where(SocialAccount.company_id == user.company_id, SocialAccount.platform == "meta_ads"))
    if not acct:
        return {"available": False}
    if acct.provider == "mock":
        return {"available": True, "simulated": True, "data": _demo_insights(c)}
    try:
        return {"available": True, "simulated": False, "data": meta.campaign_insights(mid, decrypt(acct.access_token_enc))}
    except meta.MetaError as exc:
        raise HTTPException(502, str(exc))
