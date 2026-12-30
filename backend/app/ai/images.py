"""Background photos for post designs. The design itself (Arabic text, layout) is drawn by the frontend on top."""

import base64
import random
import struct
import time
import zlib
from urllib.parse import quote

import httpx
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import Brand, Post, UsageEvent
from ..storage import load_bytes, save_image
from . import stock
from .catalog import PHOTO_LAYOUTS
from .llm import AIError, month_spend
from .templates import pack


def _solid_png(hex_color: str, w: int = 16, h: int = 16) -> bytes:
    r, g, b = (int(hex_color[i:i + 2], 16) for i in (1, 3, 5))
    raw = b"".join(b"\x00" + bytes([r, g, b]) * w for _ in range(h))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


def product_refs(brand: Brand, text: str) -> list[str]:
    """Keep angles of one item together. Never blend two different products or send competitor references."""
    photos = [r for r in (brand.style or {}).get("refs") or [] if r.get("kind") == "product" and r.get("url")]
    if not photos:
        return []
    named = [r for r in photos if r.get("note") and r["note"].casefold() in text.casefold()]
    hero = max(named, key=lambda r: len(r["note"]), default=photos[0])
    if not named and len({r.get("note") for r in photos}) > 1:
        return []
    if not hero.get("note"):
        return [hero["url"]]
    return [r["url"] for r in photos if r.get("note") == hero["note"]][:3]


def shot_direction(brand: Brand, subject: str, framing: str) -> str:
    brief = brand.brief or {}
    profile = (brand.style or {}).get("profile") or {}
    style = " ".join([profile.get("summary", ""), *(profile.get("do") or [])[:2]])[:400]
    avoid = "".join(f", {v}" for v in (profile.get("avoid") or [])[:2])
    return (f"{subject}. {framing}. {pack(brief.get('vertical'))['photo']}. "
            f"Local context: {brief.get('market', '')}. {style} "
            "One believable instant. Physically consistent shadows, scale and reflections. Retain fine texture and natural colour. "
            "Keep any supplied product unchanged, including proportions and packaging. "
            f"Avoid staged stock poses, airbrushed skin, synthetic glow, distorted hands, CGI{avoid}. "
            "No added text, letters, watermarks or invented logos.")


def build_prompt(post: Post, brand: Brand, custom: str = "", *, layout: str = "") -> str:
    design = post.design or {}
    subject = custom or design.get("visual_prompt") or f"{(brand.brief or {}).get('idea', '')}, {post.headline}"
    key = layout or design.get("layout")
    if key in ("poster", "photo_overlay"):
        framing = "Keep the top third quiet for Arabic type, hero below centre, leave both edges clear"
    elif key in ("arch", "editorial", "stage"):
        framing = "Centre the entire subject with generous margins for a narrow portrait crop"
    else:
        framing = "Compose for a wide centre crop, subject clear of edges with space around it"
    return shot_direction(brand, subject, framing)


def _size(post: Post) -> tuple[int, int]:
    return (1080, 1080) if post.format == "post" else (1080, 1920)


def _download(client: httpx.Client, url: str) -> tuple[bytes, str]:
    r = client.get(url, follow_redirects=True)
    ctype = r.headers.get("content-type", "").split(";")[0]
    if r.status_code >= 400 or not ctype.startswith("image/"):
        raise AIError("image_failed", f"مزود الصور رجّع {r.status_code}")
    return r.content, ctype


def stock_query(post: Post, brand: Brand, custom: str = "") -> str:
    design = post.design or {}
    q = custom or design.get("photo_query") or ""
    if not q:  # fall back to the first words of the English visual prompt
        q = " ".join((design.get("visual_prompt") or "business").replace(",", " ").split()[:4])
    return q[:80]


def _cloudflare(client: httpx.Client, prompt: str) -> tuple[bytes, str]:
    s = get_settings()
    model = "@cf/black-forest-labs/flux-1-schnell" if s.free_ai_only else s.cf_image_model
    r = client.post(f"https://api.cloudflare.com/client/v4/accounts/{s.cf_account_id}/ai/run/{model}",
                    headers={"Authorization": f"Bearer {s.cf_api_token}"}, json={"prompt": prompt[:2000], "steps": 8 if s.free_ai_only else 4})
    if r.status_code in (429, 402):
        raise AIError("quota", "حصة Cloudflare خلصت أو وصلت لحد الطلبات. جرّب صورة حقيقية أو ارفع صورتك.")
    if r.status_code >= 400:
        raise AIError("image_failed", f"Cloudflare رجّع {r.status_code}، راجع رقم الحساب وصلاحيات Workers AI")
    try:
        data = base64.b64decode(r.json()["result"]["image"], validate=True)
        if not data.startswith((b"\xff\xd8\xff", b"\x89PNG")):
            raise ValueError
        return data, "image/png" if data.startswith(b"\x89PNG") else "image/jpeg"
    except (KeyError, TypeError, ValueError) as exc:
        raise AIError("image_failed", "Cloudflare ما رجّعش صورة") from exc


def _stock_photo(client: httpx.Client, provider: str, query: str, portrait: bool, db: Session, brand: Brand,
                 used: set[str] | None) -> tuple[bytes, str, dict]:
    s = get_settings()
    assets = []
    if provider == "pexels":
        rows = stock.search(client, "https://api.pexels.com/v1/search",
                            {"query": query, "orientation": "portrait" if portrait else "square", "per_page": 15},
                            {"Authorization": s.pexels_api_key})
        for row in rows:
            src = row.get("src") or {}
            url = src.get("large2x") or src.get("large") or src.get("original")
            credit = {"name": row.get("photographer", ""), "url": row.get("url") or url, "source": "Pexels"}
            assets.append(stock.Asset(url, credit, src.get("medium") or "", row.get("alt") or "",
                                      row.get("width") or 0, row.get("height") or 0))
    else:
        rows = stock.search(client, "https://pixabay.com/api/", {"key": s.pixabay_api_key, "q": query[:100],
                            "image_type": "photo", "orientation": "vertical" if portrait else "all",
                            "safesearch": "true", "per_page": 20})
        for row in rows:
            url = row.get("largeImageURL") or row.get("webformatURL")
            credit = {"name": row.get("user", ""), "url": row.get("pageURL") or url, "source": "Pixabay"}
            assets.append(stock.Asset(url, credit, row.get("webformatURL") or row.get("previewURL") or "",
                                      row.get("tags") or "", row.get("imageWidth") or 0, row.get("imageHeight") or 0))
    chosen = stock.select_asset(client, assets, query, portrait, used=used, db=db, brand=brand)
    data, ctype = _download(client, chosen.url)
    return data, ctype, chosen.credit


def can_design() -> bool:
    """A complete design needs a model that can write Arabic; the free photo models can't."""
    s = get_settings()
    return s.image_backend == "mock" or (s.image_backend == "fal" and "nano-banana" in s.fal_model)


def _fal_request(prompt: str, w: int, h: int, refs: list[str], final: bool) -> tuple[str, dict]:
    s = get_settings()
    if "nano-banana" not in s.fal_model:  # flux-style models: text to image only
        return f"https://fal.run/{s.fal_model}", {"prompt": prompt, "image_size": {"width": w, "height": h}, "num_images": 1}
    body: dict = {"prompt": prompt, "num_images": 1, "aspect_ratio": "9:16" if h > w else "1:1", "resolution": "1K", "output_format": "png" if final else "jpeg"}
    if refs:
        body["image_urls"] = [_data_uri(load_bytes(u, 8_000_000)) for u in refs[:3]]
    return f"https://fal.run/{s.fal_model}{'/edit' if refs else ''}", body


def _data_uri(data: bytes) -> str:
    mime = "image/png" if data[:4] == b"\x89PNG" else "image/webp" if data[8:12] == b"WEBP" else "image/jpeg"
    return f"data:{mime};base64,{base64.b64encode(data).decode()}"


def make_photo(db: Session, brand: Brand, *, prompt: str, query: str, size: tuple[int, int], source: str = "ai",
               refs: list[str] | None = None, final: bool = False, used: set[str] | None = None) -> tuple[str, dict | None]:
    """One background photo: source="ai" generates it, source="stock" picks a real photo (Pixabay or Pexels).
    refs: photos of the real product, kept as they are. final: a complete design with Arabic text (needs fal).
    Returns (stored url, credit or None). Checks the AI budget and records the call."""
    s = get_settings()
    company = brand.company_id
    budget = s.default_monthly_ai_budget_usd
    from ..models import Company

    c = db.get(Company, company)
    if c:
        budget = c.monthly_ai_budget_usd
    if budget and month_spend(db, company) >= budget:
        raise AIError("budget_exceeded", "الشركة وصلت لحد ميزانية الـ AI الشهرية")

    if source == "stock":
        backend = s.stock_backend
        if not backend:
            raise AIError("no_stock", "حط PIXABAY_API_KEY في الإعدادات عشان الصور الحقيقية تشتغل (مجاني)")
    else:
        backend = s.image_backend
        if backend == "off":
            raise AIError("no_provider", "أضف CF_ACCOUNT_ID وCF_API_TOKEN أو استخدم صورة حقيقية أو صورة منتجك")
    w, h = size
    started = time.monotonic()
    cost = 0.0
    credit = None
    if backend == "mock":
        palette = (brand.dna or {}).get("palette") or [{"hex": "#556677"}]
        data, ctype = _solid_png(palette[0]["hex"]), "image/png"
    else:
        try:
            with httpx.Client(timeout=180) as client:
                if backend in ("pexels", "pixabay"):
                    data, ctype, credit = _stock_photo(client, backend, query, h > w, db, brand, used)
                elif backend == "fal":
                    fal_url, fal_body = _fal_request(prompt, w, h, refs or [], final)
                    r = client.post(fal_url, json=fal_body, headers={"Authorization": f"Key {s.fal_key}"})
                    if r.status_code >= 400:
                        raise AIError("image_failed", f"fal رجّع {r.status_code}: {r.text[:200]}")
                    data, ctype = _download(client, r.json()["images"][0]["url"])
                    cost = s.image_cost_usd
                elif backend == "cloudflare":
                    data, ctype = _cloudflare(client, prompt)
                else:
                    url = (f"https://image.pollinations.ai/prompt/{quote(prompt)}"
                           f"?width={w}&height={h}&nologo=true&model=flux&seed={random.randint(1, 10**6)}")
                    data, ctype = _download(client, url)
        except httpx.HTTPError as exc:
            db.add(UsageEvent(company_id=company, brand_id=brand.id, feature="image", model=backend, ok=False,
                              latency_ms=int((time.monotonic() - started) * 1000)))
            db.commit()
            raise AIError("image_failed", f"مزود الصور مش متاح: {exc.__class__.__name__}") from exc
    ext = "png" if ctype == "image/png" else "jpg"
    url = save_image(data, company, ext, ctype)
    db.add(UsageEvent(company_id=company, brand_id=brand.id, feature="image", model=backend, cost_usd=cost,
                      latency_ms=int((time.monotonic() - started) * 1000), ok=True))
    return url, credit


def generate_background(db: Session, brand: Brand, post: Post, custom_prompt: str = "", source: str = "ai") -> str:
    """source="ai" makes a new photo with the image model; source="stock" picks a real photo from Pixabay or Pexels."""
    previous = ((post.design or {}).get("photo_credit") or {}).get("url")
    avoid = {previous} if previous else set()
    if source == "stock" and post.month:
        from sqlalchemy import select
        batch = db.scalars(select(Post.design).where(Post.brand_id == post.brand_id, Post.month == post.month))
        avoid.update(c["url"] for d in batch if (c := (d or {}).get("photo_credit")) and c.get("url"))
    url, credit = make_photo(db, brand, used=avoid, prompt=build_prompt(post, brand, custom_prompt),
                             query=stock_query(post, brand, custom_prompt), size=_size(post), source=source,
                             refs=product_refs(brand, f"{post.headline} {post.caption} {custom_prompt}") if source == "ai" else None)
    post.bg_url = url
    design = dict(post.design or {})
    design.update(mode="template", ai_design_url=None)
    design.pop("bg_source", None)
    design.pop("variants", None)
    post.quality_review = None
    if credit:
        design["photo_credit"] = credit
    else:
        design.pop("photo_credit", None)
    if design.get("layout") not in PHOTO_LAYOUTS:  # a photo is only visible on the photo layouts
        design["layout"] = "photo_overlay"
    post.design = design
    post.image_url = None
    post.approved = False
    db.commit()
    return url
