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
    brand_id: str
    plan: dict


class ToggleIn(BaseModel):
    active: bool


@router.get("/campaigns")
def list_campaigns(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(AdCampaign).where(AdCampaign.company_id == user.company_id).order_by(AdCampaign.created_at.desc())).all()
    return [campaign_out(c) for c in rows]


@router.post("/campaigns")
def save_campaign(body: CampaignIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    brand = get_brand(body.brand_id, user, db)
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
        cid = meta.create_paused_campaign(acct.external_id, decrypt(acct.access_token_enc),
                                          f"Seet · {c.objective} · {c.id[:6]}", c.objective)
        c.external_ids, c.status, c.error = {"meta_campaign_id": cid}, "created_paused", ""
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
