"""Meta (Facebook Pages + Instagram Business) via the Graph API.

Needs a Meta app with Facebook Login and these permissions approved in App Review:
pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic, instagram_content_publish,
business_management (+ ads_management, ads_read for campaigns).
"""

import functools
import time
from urllib.parse import urlencode

import httpx

from ..config import get_settings

SCOPES = [
    "pages_show_list", "pages_read_engagement", "pages_manage_posts", "pages_manage_metadata",
    "instagram_basic", "instagram_content_publish", "business_management",
    "ads_management", "ads_read",
]


class MetaError(Exception):
    pass


def _network_safe(fn):
    """Turns connection failures and timeouts into MetaError so callers handle one error type."""
    @functools.wraps(fn)
    def wrapper(*args, **kwargs):
        try:
            return fn(*args, **kwargs)
        except httpx.HTTPError as exc:
            raise MetaError(f"مش قادرين نوصل لـ Meta: {exc.__class__.__name__}") from exc
    return wrapper


def _graph(direct_ig: bool = False) -> str:
    host = "graph.instagram.com" if direct_ig else "graph.facebook.com"
    return f"https://{host}/{get_settings().meta_graph_version}"


def _check(resp: httpx.Response) -> dict:
    data = resp.json() if resp.content else {}
    if resp.status_code >= 400 or "error" in data:
        err = data.get("error", {}) if isinstance(data, dict) else {}
        raise MetaError(err.get("message") or f"Meta API error {resp.status_code}")
    return data


def redirect_uri() -> str:
    s = get_settings()
    if s.meta_redirect_uri.strip():
        return s.meta_redirect_uri.strip()
    return f"{s.public_base_url.rstrip('/')}{s.meta_redirect_path}"


def login_url(state: str) -> str:
    s = get_settings()
    q = urlencode({
        "client_id": s.meta_app_id,
        "redirect_uri": redirect_uri(),
        "state": state,
        "scope": ",".join([*SCOPES, *(x.strip() for x in s.meta_extra_scopes.split(",") if x.strip())]),
        "response_type": "code",
        "auth_type": "rerequest",
    })
    return f"https://www.facebook.com/{s.meta_graph_version}/dialog/oauth?{q}"


@_network_safe
def exchange_code(code: str) -> str:
    """Returns a long-lived user access token."""
    s = get_settings()
    with httpx.Client(timeout=30) as c:
        short = _check(c.get(f"{_graph()}/oauth/access_token", params={
            "client_id": s.meta_app_id, "client_secret": s.meta_app_secret,
            "redirect_uri": redirect_uri(), "code": code}))["access_token"]
        long = _check(c.get(f"{_graph()}/oauth/access_token", params={
            "grant_type": "fb_exchange_token", "client_id": s.meta_app_id,
            "client_secret": s.meta_app_secret, "fb_exchange_token": short}))
    return long["access_token"]


@_network_safe
def list_assets(user_token: str) -> dict:
    """Pages (with page tokens and linked Instagram accounts) and ad accounts the user granted."""
    with httpx.Client(timeout=30) as c:
        pages = _check(c.get(f"{_graph()}/me/accounts", params={
            "access_token": user_token,
            "fields": "id,name,access_token,instagram_business_account{id,username}"})).get("data", [])
        try:
            ad_accounts = _check(c.get(f"{_graph()}/me/adaccounts", params={
                "access_token": user_token, "fields": "id,name,currency"})).get("data", [])
        except MetaError:
            ad_accounts = []
    return {"pages": pages, "ad_accounts": ad_accounts}


@_network_safe
def assets_from_token(token: str) -> tuple[str, dict]:
    """Accepts a user token (Graph API Explorer or Facebook Login) or a Page token.

    Returns (token to store for ads, assets). User tokens are exchanged for a long-lived token when the
    Meta app id/secret are configured.
    """
    s = get_settings()
    if s.meta_app_id and s.meta_app_secret:
        try:
            with httpx.Client(timeout=30) as c:
                token = _check(c.get(f"{_graph()}/oauth/access_token", params={
                    "grant_type": "fb_exchange_token", "client_id": s.meta_app_id,
                    "client_secret": s.meta_app_secret, "fb_exchange_token": token}))["access_token"]
        except MetaError:
            pass  # page tokens and already long-lived tokens cannot always be exchanged; keep the original
    try:
        assets = list_assets(token)
        if assets["pages"]:
            return token, assets
    except MetaError:
        pass
    # A Page token: /me is the page itself
    with httpx.Client(timeout=30) as c:
        me = _check(c.get(f"{_graph()}/me", params={
            "access_token": token, "fields": "id,name,instagram_business_account{id,username}"}))
    if not me.get("id"):
        raise MetaError("التوكن ده مش مربوط بصفحة. استخدم توكن فيه صلاحية pages_show_list")
    page = {"id": me["id"], "name": me.get("name", ""), "access_token": token}
    if me.get("instagram_business_account"):
        page["instagram_business_account"] = me["instagram_business_account"]
    return token, {"pages": [page], "ad_accounts": []}


@_network_safe
def post_metrics(platform: str, external_id: str, token: str, *, direct_ig: bool = False) -> dict:
    """Real engagement for one published post. Missing permissions just leave fields out."""
    out: dict = {}
    with httpx.Client(timeout=30) as c:
        if platform == "facebook":
            data = _check(c.get(f"{_graph()}/{external_id}", params={
                "access_token": token, "fields": "likes.summary(true).limit(0),comments.summary(true).limit(0),shares"}))
            out["likes"] = data.get("likes", {}).get("summary", {}).get("total_count")
            out["comments"] = data.get("comments", {}).get("summary", {}).get("total_count")
            out["shares"] = data.get("shares", {}).get("count", 0)
        elif platform == "instagram":
            base = _graph(direct_ig=direct_ig)
            data = _check(c.get(f"{base}/{external_id}", params={"access_token": token, "fields": "like_count,comments_count"}))
            out["likes"], out["comments"] = data.get("like_count"), data.get("comments_count")
            try:
                ins = _check(c.get(f"{base}/{external_id}/insights", params={"access_token": token, "metric": "reach"}))
                for row in ins.get("data", []):
                    if row.get("name") == "reach":
                        out["reach"] = (row.get("values") or [{}])[0].get("value")
            except MetaError:
                pass
    return {k: v for k, v in out.items() if v is not None}


@_network_safe
def instagram_posts(ig_user_id: str, token: str, username: str = "", *, direct_ig: bool = False, limit: int = 9) -> list[dict]:
    """Recent posts through Meta's official API: our own, or (with a username) another public business account's.
    The second one needs instagram_manage_insights on the app: set META_EXTRA_SCOPES once Meta approves it."""
    media = f"media.limit({limit}){{media_type,media_url,thumbnail_url,permalink,caption,like_count}}"
    with httpx.Client(timeout=30) as c:
        fields = f"business_discovery.username({username}){{{media}}}" if username else media
        data = _check(c.get(f"{_graph(direct_ig)}/{ig_user_id}", params={"fields": fields, "access_token": token}))
    rows = (((data.get("business_discovery") if username else data) or {}).get("media") or {}).get("data") or []
    return [{"url": m.get("thumbnail_url") or m.get("media_url"), "source": m.get("permalink", ""), "note": (m.get("caption") or "")[:120]}
            for m in rows if m.get("thumbnail_url") or m.get("media_url")]


@_network_safe
def publish_facebook(
    page_id: str,
    page_token: str,
    image_url: str,
    caption: str,
    *,
    image_bytes: bytes | None = None,
) -> str:
    with httpx.Client(timeout=60) as c:
        if image_bytes:
            data = _check(c.post(
                f"{_graph()}/{page_id}/photos",
                data={"caption": caption, "access_token": page_token},
                files={"source": ("post.png", image_bytes, "image/png")},
            ))
        else:
            data = _check(c.post(f"{_graph()}/{page_id}/photos", data={
                "url": image_url, "caption": caption, "access_token": page_token}))
    return data.get("post_id") or data.get("id", "")


@_network_safe
def publish_facebook_video(page_id: str, page_token: str, video_url: str, caption: str) -> str:
    """Facebook downloads the MP4 from the public URL and posts it on the page."""
    with httpx.Client(timeout=180) as c:
        data = _check(c.post(f"{_graph()}/{page_id}/videos", data={
            "file_url": video_url, "description": caption, "access_token": page_token}))
    return data.get("id", "")


@_network_safe
def publish_instagram(
    ig_user_id: str,
    token: str,
    image_url: str,
    caption: str,
    fmt: str = "post",
    video_url: str | None = None,
    *,
    direct_ig: bool = False,
) -> str:
    base = _graph(direct_ig=direct_ig)
    params = {"access_token": token}
    if video_url:  # reels (or a video story) need a public MP4 that Instagram downloads and processes
        params.update(video_url=video_url, media_type="STORIES" if fmt == "story" else "REELS")
        if fmt != "story":
            params.update(caption=caption, share_to_feed="true")
    else:
        params["image_url"] = image_url
        if fmt == "story":
            params["media_type"] = "STORIES"
        else:
            params["caption"] = caption  # without a video, a reel goes out as a feed image
    tries, wait = (60, 4) if video_url else (10, 2)
    with httpx.Client(timeout=120) as c:
        creation_id = _check(c.post(f"{base}/{ig_user_id}/media", data=params))["id"]
        for _ in range(tries):  # wait until the container is ready (videos take a while)
            status = _check(c.get(f"{base}/{creation_id}", params={"fields": "status_code", "access_token": token}))
            if status.get("status_code") in (None, "FINISHED"):
                break
            if status.get("status_code") == "ERROR":
                raise MetaError("Instagram رفض " + ("الفيديو" if video_url else "الصورة"))
            time.sleep(wait)
        else:
            raise MetaError("Instagram لسه بيجهز الفيديو، هنحاول تاني")
        data = _check(c.post(f"{base}/{ig_user_id}/media_publish", data={"creation_id": creation_id, "access_token": token}))
    return data.get("id", "")


# ---- Ads (Marketing API). Campaigns are always created PAUSED: nothing spends until the owner turns it on in Ads Manager.

OBJECTIVE_MAP = {
    "وعي بالبراند": "OUTCOME_AWARENESS",
    "زيارات للمتجر أو الموقع": "OUTCOME_TRAFFIC",
    "رسائل واتساب": "OUTCOME_ENGAGEMENT",
    "مبيعات": "OUTCOME_SALES",
    "OUTCOME_AWARENESS": "OUTCOME_AWARENESS",
    "OUTCOME_TRAFFIC": "OUTCOME_TRAFFIC",
    "OUTCOME_ENGAGEMENT": "OUTCOME_ENGAGEMENT",
    "OUTCOME_SALES": "OUTCOME_SALES",
}

OPT_GOAL_MAP = {
    "OUTCOME_AWARENESS": "REACH",
    "OUTCOME_TRAFFIC": "LINK_CLICKS",
    "OUTCOME_ENGAGEMENT": "POST_ENGAGEMENT",
    "OUTCOME_SALES": "LINK_CLICKS",
}

CTA_MAP = {
    "اعرف المزيد": "LEARN_MORE",
    "اطلب الآن": "ORDER_NOW",
    "تواصل عبر واتساب": "LEARN_MORE",
    "سجّل الآن": "SIGN_UP",
    "تسوّق الآن": "SHOP_NOW",
    "LEARN_MORE": "LEARN_MORE",
    "ORDER_NOW": "ORDER_NOW",
    "SHOP_NOW": "SHOP_NOW",
    "SIGN_UP": "SIGN_UP",
}

ZERO_DECIMAL_CURRENCIES = {"JPY", "KRW", "VND", "CLP", "ISK", "TWD", "HUF", "IDR"}

LOCATION_TO_COUNTRY = {
    "مصر": "EG", "مصر بالكامل": "EG", "القاهرة": "EG", "الجيزة": "EG", "الإسكندرية": "EG",
    "المنصورة": "EG", "طنطا": "EG", "الدلتا": "EG", "الصعيد": "EG", "egypt": "EG", "cairo": "EG",
    "السعودية": "SA", "السعودية بالكامل": "SA", "الرياض": "SA", "جدة": "SA", "الدمام": "SA",
    "مكة": "SA", "المدينة": "SA", "saudi": "SA", "riyadh": "SA",
    "الإمارات": "AE", "الإمارات بالكامل": "AE", "دبي": "AE", "أبوظبي": "AE", "الشارقة": "AE",
    "عجمان": "AE", "uae": "AE", "dubai": "AE",
    "الكويت": "KW", "kuwait": "KW",
    "قطر": "QA", "الدوحة": "QA", "qatar": "QA",
    "البحرين": "BH", "bahrain": "BH",
    "الأردن": "JO", "عمان": "JO", "jordan": "JO",
}


def _currency_divisor(currency: str) -> float:
    return 1.0 if (currency or "EGP").upper() in ZERO_DECIMAL_CURRENCIES else 100.0


def _from_minor(val, currency: str) -> float | None:
    if val is None or val == "":
        return None
    try:
        return round(float(val) / _currency_divisor(currency), 2)
    except (TypeError, ValueError):
        return None


def _to_minor(amount: float, currency: str) -> int:
    div = _currency_divisor(currency)
    return max(int(round(max(1.0, float(amount)) * div)), int(div))


def _countries_from_locations(locations: list[str] | None, default_country: str = "EG") -> list[str]:
    out: list[str] = []
    for raw in locations or []:
        key = str(raw or "").strip()
        code = LOCATION_TO_COUNTRY.get(key) or LOCATION_TO_COUNTRY.get(key.lower())
        if not code and len(key) == 2 and key.isalpha():
            code = key.upper()
        if code and code not in out:
            out.append(code)
    return out or [default_country]


def _extract_insights(obj: dict) -> dict:
    rows = ((obj.get("insights") or {}).get("data") or [])
    row = rows[0] if rows else {}
    actions = row.get("actions") or []
    conversions = 0
    for a in actions:
        atype = str(a.get("action_type") or "")
        if any(k in atype for k in ("purchase", "lead", "complete_registration", "messaging_conversation_started")):
            try:
                conversions += int(float(a.get("value") or 0))
            except (TypeError, ValueError):
                pass
    def _num(k: str) -> float | None:
        v = row.get(k)
        if v is None or v == "":
            return None
        try:
            return round(float(v), 2)
        except (TypeError, ValueError):
            return None
    return {
        "spend": _num("spend"),
        "impressions": int(float(row["impressions"])) if row.get("impressions") not in (None, "") else None,
        "reach": int(float(row["reach"])) if row.get("reach") not in (None, "") else None,
        "clicks": int(float(row["clicks"])) if row.get("clicks") not in (None, "") else None,
        "cpm": _num("cpm"),
        "cpc": _num("cpc"),
        "ctr": _num("ctr"),
        "conversions": conversions if conversions > 0 else None,
    }


def _clean_meta_name(name: str) -> str:
    """Strips 4-byte emojis/surrogates that Meta Ads API sometimes rejects in campaign names."""
    return "".join(ch for ch in (name or "Seet Campaign") if ord(ch) <= 0xFFFF).strip() or "Seet Campaign"


@_network_safe
def create_paused_campaign(ad_account_id: str, token: str, name: str, objective: str) -> str:
    act = ad_account_id if ad_account_id.startswith("act_") else f"act_{ad_account_id}"
    with httpx.Client(timeout=30) as c:
        data = _check(c.post(f"{_graph()}/{act}/campaigns", data={
            "name": _clean_meta_name(name),
            "objective": OBJECTIVE_MAP.get(objective, "OUTCOME_TRAFFIC"),
            "status": "PAUSED",
            "special_ad_categories": "[]",
            "is_adset_budget_sharing_enabled": "false",
            "access_token": token,
        }))
    return data["id"]


@_network_safe
def create_full_paused_campaign(
    ad_account_id: str,
    token: str,
    *,
    name: str,
    objective: str,
    daily_budget: float,
    currency: str = "EGP",
    locations: list[str] | None = None,
    age_min: int = 18,
    age_max: int = 55,
    gender: str = "الكل",
    placements: dict | None = None,
    page_id: str = "",
    instagram_actor_id: str = "",
    ad_name: str = "",
    headline: str = "",
    primary_text: str = "",
    target_url: str = "",
    cta: str = "اعرف المزيد",
    image_data_url: str = "",
) -> dict:
    """Creates a full 3-layer PAUSED Meta Campaign -> Ad Set -> Ad Image + Ad Creative + Ad."""
    import json

    act = ad_account_id if ad_account_id.startswith("act_") else f"act_{ad_account_id}"
    meta_obj = OBJECTIVE_MAP.get(objective, "OUTCOME_TRAFFIC")
    clean_name = _clean_meta_name(name)

    with httpx.Client(timeout=45) as c:
        camp = _check(c.post(f"{_graph()}/{act}/campaigns", data={
            "name": clean_name,
            "objective": meta_obj,
            "status": "PAUSED",
            "special_ad_categories": "[]",
            "is_adset_budget_sharing_enabled": "false",
            "access_token": token,
        }))
        campaign_id = camp["id"]

        countries = _countries_from_locations(locations)
        targeting: dict = {
            "geo_locations": {"countries": countries},
            "age_min": max(18, min(65, int(age_min or 18))),
            "age_max": max(18, min(65, int(age_max or 55))),
        }
        if targeting["age_max"] < targeting["age_min"]:
            targeting["age_max"] = targeting["age_min"]
        if gender in ("رجال", "male", "Male"):
            targeting["genders"] = [1]
        elif gender in ("نساء", "female", "Female"):
            targeting["genders"] = [2]

        pl = placements or {}
        pub_platforms = []
        fb_pos = []
        ig_pos = []
        if pl.get("fb_feed", True):
            fb_pos.append("feed")
        if pl.get("fb_stories", False):
            fb_pos.append("story")
        if fb_pos:
            pub_platforms.append("facebook")
            targeting["facebook_positions"] = fb_pos
        if pl.get("ig_feed", True):
            ig_pos.append("stream")
        if pl.get("ig_stories", False):
            ig_pos.append("story")
        if ig_pos:
            pub_platforms.append("instagram")
            targeting["instagram_positions"] = ig_pos
        if pub_platforms:
            targeting["publisher_platforms"] = pub_platforms

        adset_id = ""
        adset_warning = ""
        try:
            adset_data = _check(c.post(f"{_graph()}/{act}/adsets", data={
                "name": _clean_meta_name(f"{clean_name} - AdSet"),
                "campaign_id": campaign_id,
                "daily_budget": str(_to_minor(daily_budget, currency)),
                "billing_event": "IMPRESSIONS",
                "optimization_goal": OPT_GOAL_MAP.get(meta_obj, "LINK_CLICKS"),
                "bid_strategy": "LOWEST_COST_WITHOUT_CAP",
                "targeting": json.dumps(targeting),
                "status": "PAUSED",
                "access_token": token,
            }))
            adset_id = adset_data.get("id", "")
        except MetaError as exc:
            adset_warning = str(exc)

        image_hash = ""
        creative_id = ""
        ad_id = ""
        ad_warning = ""

        if adset_id and page_id:
            try:
                # 1. Upload ad image if user picked one in Design step
                if image_data_url and "," in image_data_url and image_data_url.startswith("data:image/"):
                    b64 = image_data_url.split(",", 1)[1].strip()
                    if b64:
                        img_res = _check(c.post(f"{_graph()}/{act}/adimages", data={
                            "bytes": b64,
                            "access_token": token,
                        }))
                        images_map = img_res.get("images") or {}
                        first_img = next(iter(images_map.values()), {}) if isinstance(images_map, dict) else {}
                        image_hash = str(first_img.get("hash") or "")

                # 2. Build Object Story Spec + Ad Creative
                link = (target_url or "").strip()
                if link and not link.startswith(("http://", "https://")):
                    link = f"https://{link}"
                if not link:
                    link = f"https://www.facebook.com/{page_id}"

                cta_type = CTA_MAP.get(cta, "LEARN_MORE")
                link_data: dict = {
                    "link": link,
                    "message": _clean_meta_name(primary_text or clean_name)[:1000],
                    "name": _clean_meta_name(headline or ad_name or clean_name)[:255],
                    "call_to_action": {
                        "type": cta_type,
                        "value": {"link": link},
                    },
                }
                if image_hash:
                    link_data["image_hash"] = image_hash

                story_spec: dict = {
                    "page_id": page_id,
                    "link_data": link_data,
                }
                if instagram_actor_id:
                    story_spec["instagram_user_id"] = instagram_actor_id

                cr_res = _check(c.post(f"{_graph()}/{act}/adcreatives", data={
                    "name": _clean_meta_name(f"{clean_name} - Creative"),
                    "object_story_spec": json.dumps(story_spec),
                    "access_token": token,
                }))
                creative_id = str(cr_res.get("id") or "")

                # 3. Create the PAUSED Ad attached to the Ad Set + Creative
                if creative_id:
                    ad_res = _check(c.post(f"{_graph()}/{act}/ads", data={
                        "name": _clean_meta_name(ad_name or f"{clean_name} - Ad"),
                        "adset_id": adset_id,
                        "creative": json.dumps({"creative_id": creative_id}),
                        "status": "PAUSED",
                        "access_token": token,
                    }))
                    ad_id = str(ad_res.get("id") or "")
            except MetaError as exc:
                ad_warning = str(exc)
        elif adset_id and not page_id:
            ad_warning = "اربط صفحة Facebook من «ربط السوشيال» عشان ننشئ الإعلان (Ad Creative) تلقائياً."

    return {
        "campaign_id": campaign_id,
        "adset_id": adset_id,
        "creative_id": creative_id,
        "ad_id": ad_id,
        "image_hash": image_hash,
        "adset_warning": adset_warning,
        "ad_warning": ad_warning,
        "objective": meta_obj,
        "countries": countries,
    }


@_network_safe
def list_ad_account_data(ad_account_id: str, token: str, date_preset: str = "last_30d") -> dict:
    """Fetches real Campaigns, Ad Sets (Groups), Ads, and Insights directly from Meta Ads Manager."""
    allowed_presets = {"today", "yesterday", "last_7d", "last_14d", "last_30d", "last_90d", "maximum"}
    preset = date_preset if date_preset in allowed_presets else "last_30d"
    act = ad_account_id if ad_account_id.startswith("act_") else f"act_{ad_account_id}"
    ins_q = f"insights.date_preset({preset}){{spend,impressions,reach,clicks,cpc,cpm,ctr,actions}}"

    with httpx.Client(timeout=35) as c:
        try:
            acct = _check(c.get(f"{_graph()}/{act}", params={
                "fields": "id,name,currency,account_status,amount_spent",
                "access_token": token,
            }))
        except MetaError:
            acct = {"id": act, "name": act, "currency": "EGP"}
        currency = str(acct.get("currency") or "EGP").upper()

        raw_camps = _check(c.get(f"{_graph()}/{act}/campaigns", params={
            "fields": f"id,name,objective,status,effective_status,daily_budget,lifetime_budget,bid_strategy,created_time,{ins_q}",
            "limit": 100,
            "access_token": token,
        })).get("data", [])

        try:
            raw_adsets = _check(c.get(f"{_graph()}/{act}/adsets", params={
                "fields": f"id,name,campaign_id,status,effective_status,daily_budget,lifetime_budget,optimization_goal,targeting,{ins_q}",
                "limit": 100,
                "access_token": token,
            })).get("data", [])
        except MetaError:
            raw_adsets = []

        try:
            raw_ads = _check(c.get(f"{_graph()}/{act}/ads", params={
                "fields": f"id,name,adset_id,campaign_id,status,effective_status,creative{{id,title,body,thumbnail_url,image_url}},{ins_q}",
                "limit": 100,
                "access_token": token,
            })).get("data", [])
        except MetaError:
            raw_ads = []

    # Roll up adset budgets onto campaigns when campaign-level CBO budget isn't set
    adset_daily_by_camp: dict[str, float] = {}
    adset_life_by_camp: dict[str, float] = {}
    adsets = []
    for s in raw_adsets:
        dbud = _from_minor(s.get("daily_budget"), currency)
        lbud = _from_minor(s.get("lifetime_budget"), currency)
        cid = str(s.get("campaign_id") or "")
        if dbud:
            adset_daily_by_camp[cid] = round(adset_daily_by_camp.get(cid, 0.0) + dbud, 2)
        if lbud:
            adset_life_by_camp[cid] = round(adset_life_by_camp.get(cid, 0.0) + lbud, 2)
        adsets.append({
            "id": str(s["id"]),
            "campaign_id": cid,
            "name": s.get("name") or "Ad Set",
            "status": str(s.get("status") or "PAUSED").upper(),
            "effective_status": str(s.get("effective_status") or s.get("status") or "PAUSED").upper(),
            "daily_budget": dbud,
            "lifetime_budget": lbud,
            "optimization_goal": s.get("optimization_goal") or "",
            "currency": currency,
            "metrics": _extract_insights(s),
        })

    campaigns = []
    totals = {"spend": 0.0, "impressions": 0, "reach": 0, "clicks": 0, "conversions": 0}
    for cm in raw_camps:
        cid = str(cm["id"])
        m = _extract_insights(cm)
        totals["spend"] = round(totals["spend"] + float(m["spend"] or 0), 2)
        totals["impressions"] += int(m["impressions"] or 0)
        totals["reach"] += int(m["reach"] or 0)
        totals["clicks"] += int(m["clicks"] or 0)
        totals["conversions"] += int(m["conversions"] or 0)
        c_daily = _from_minor(cm.get("daily_budget"), currency)
        c_life = _from_minor(cm.get("lifetime_budget"), currency)
        campaigns.append({
            "id": cid,
            "name": cm.get("name") or "Meta Campaign",
            "objective": cm.get("objective") or "",
            "status": str(cm.get("status") or "PAUSED").upper(),
            "effective_status": str(cm.get("effective_status") or cm.get("status") or "PAUSED").upper(),
            "strategy": cm.get("bid_strategy") or "",
            "daily_budget": c_daily if c_daily is not None else adset_daily_by_camp.get(cid),
            "lifetime_budget": c_life if c_life is not None else adset_life_by_camp.get(cid),
            "currency": currency,
            "created_time": cm.get("created_time") or "",
            "metrics": m,
        })

    ads = []
    for ad in raw_ads:
        cr = ad.get("creative") or {}
        ads.append({
            "id": str(ad["id"]),
            "adset_id": str(ad.get("adset_id") or ""),
            "campaign_id": str(ad.get("campaign_id") or ""),
            "name": ad.get("name") or "Ad",
            "status": str(ad.get("status") or "PAUSED").upper(),
            "effective_status": str(ad.get("effective_status") or ad.get("status") or "PAUSED").upper(),
            "title": cr.get("title") or "",
            "body": cr.get("body") or "",
            "thumbnail_url": cr.get("image_url") or cr.get("thumbnail_url") or "",
            "currency": currency,
            "metrics": _extract_insights(ad),
        })

    totals["ctr"] = round((totals["clicks"] / totals["impressions"]) * 100, 2) if totals["impressions"] > 0 else 0.0
    totals["cpc"] = round(totals["spend"] / totals["clicks"], 2) if totals["clicks"] > 0 else 0.0
    totals["cpm"] = round((totals["spend"] / totals["impressions"]) * 1000, 2) if totals["impressions"] > 0 else 0.0

    return {
        "account": {
            "id": str(acct.get("id") or act),
            "name": acct.get("name") or act,
            "currency": currency,
            "amount_spent": _from_minor(acct.get("amount_spent"), currency) or 0.0,
        },
        "date_preset": preset,
        "totals": totals,
        "campaigns": campaigns,
        "adsets": adsets,
        "ads": ads,
    }


@_network_safe
def toggle_campaign_status(campaign_id: str, token: str, status: str) -> dict:
    """Switches a Meta campaign, ad set, or ad between PAUSED and ACTIVE."""
    if status not in ("PAUSED", "ACTIVE"):
        raise MetaError("حالة الحملة لازم تكون PAUSED أو ACTIVE")
    with httpx.Client(timeout=30) as c:
        return _check(c.post(f"{_graph()}/{campaign_id}", data={"status": status, "access_token": token}))


@_network_safe
def ig_permalink(media_id: str, token: str) -> str:
    """Fetches the public permalink URL for a published Instagram post/reel (best-effort)."""
    try:
        with httpx.Client(timeout=20) as c:
            data = _check(c.get(f"{_graph()}/{media_id}", params={"fields": "permalink", "access_token": token}))
            return str(data.get("permalink") or "")
    except MetaError:
        return ""


@_network_safe
def campaign_insights(campaign_id: str, token: str) -> dict:
    with httpx.Client(timeout=30) as c:
        data = _check(c.get(f"{_graph()}/{campaign_id}/insights", params={
            "fields": "impressions,reach,clicks,spend,cpc,ctr", "access_token": token}))
    rows = data.get("data", [])
    return rows[0] if rows else {}


# ---- Direct Instagram API with Instagram Login (no Facebook Page required) ----

IG_DIRECT_SCOPES = [
    "instagram_business_basic",
    "instagram_business_content_publish",
    "instagram_business_manage_insights",
]


def ig_redirect_uri() -> str:
    s = get_settings()
    if s.instagram_redirect_uri.strip():
        return s.instagram_redirect_uri.strip()
    return f"{s.public_base_url.rstrip('/')}{s.instagram_redirect_path}"


def ig_login_url(state: str) -> str:
    s = get_settings()
    q = urlencode({
        "client_id": s.instagram_app_id,
        "redirect_uri": ig_redirect_uri(),
        "response_type": "code",
        "scope": ",".join(IG_DIRECT_SCOPES),
        "state": state,
        "enable_fb_login": "0",
        "force_authentication": "1",
    })
    return f"https://www.instagram.com/oauth/authorize?{q}"


@_network_safe
def ig_exchange_code(code: str) -> str:
    """Exchanges an Instagram Login authorization code for a long-lived user access token."""
    s = get_settings()
    with httpx.Client(timeout=30) as c:
        short = _check(c.post("https://api.instagram.com/oauth/access_token", data={
            "client_id": s.instagram_app_id,
            "client_secret": s.instagram_app_secret,
            "grant_type": "authorization_code",
            "redirect_uri": ig_redirect_uri(),
            "code": code,
        }))
        short_token = short["access_token"]
        try:
            long = _check(c.get("https://graph.instagram.com/access_token", params={
                "grant_type": "ig_exchange_token",
                "client_secret": s.instagram_app_secret,
                "access_token": short_token,
            }))
            return long.get("access_token") or short_token
        except MetaError:
            return short_token


@_network_safe
def ig_profile(token: str) -> dict:
    """Fetches the connected Instagram Business/Creator profile via graph.instagram.com."""
    with httpx.Client(timeout=20) as c:
        return _check(c.get("https://graph.instagram.com/me", params={
            "fields": "user_id,username,name,account_type",
            "access_token": token,
        }))
