"""Free stock video clips for AI-made reels: Pixabay Videos (same free key as photos) or Pexels Videos.

Clips are downloaded and stored on our side (Pixabay asks for this; no hotlinking). The photographer is credited.
"""

import subprocess
import time

import httpx
from sqlalchemy.orm import Session

from ..ai import stock
from ..ai.llm import AIError
from ..config import get_settings
from ..models import Brand, UsageEvent
from ..storage import save_image

MAX_CLIP_BYTES = 40_000_000


def backend() -> str:
    return get_settings().stock_backend


def _best_file(files: list[dict], field: str) -> dict | None:
    valid = [f for f in files if f and f.get(field) and (f.get("size") or 0) <= MAX_CLIP_BYTES
             and (f.get("width") or 0) <= 2560 and (f.get("height") or 0) <= 2560]
    def score(f):
        width, height = f.get("width") or 0, f.get("height") or 0
        return (height > width, min(height, 1920) * min(width, 1080), -abs(height - 1920))
    return max(valid, key=score, default=None)


def _pick_pixabay(client: httpx.Client, query: str, min_seconds: float, used: set[str] | None = None,
                  db: Session | None = None, brand: Brand | None = None) -> tuple[str, dict]:
    rows = stock.search(client, "https://pixabay.com/api/videos/", {"key": get_settings().pixabay_api_key,
                        "q": query[:100], "video_type": "film", "safesearch": "true", "per_page": 20})
    assets = []
    for row in rows:
        f = _best_file(list((row.get("videos") or {}).values()), "url")
        if not f:
            continue
        credit = {"name": row.get("user", ""), "url": row.get("pageURL") or f["url"], "source": "Pixabay"}
        assets.append(stock.Asset(f["url"], credit, f.get("thumbnail") or "", row.get("tags") or "",
                                  f.get("width") or 0, f.get("height") or 0, row.get("duration") or 0))
    choice = stock.select_asset(client, assets, query, True, min_seconds, used, db, brand)
    return choice.url, choice.credit


def _pick_pexels(client: httpx.Client, query: str, min_seconds: float, used: set[str] | None = None,
                 db: Session | None = None, brand: Brand | None = None) -> tuple[str, dict]:
    rows = stock.search(client, "https://api.pexels.com/videos/search",
                        {"query": query, "orientation": "portrait", "per_page": 15},
                        {"Authorization": get_settings().pexels_api_key})
    assets = []
    for row in rows:
        f = _best_file(row.get("video_files") or [], "link")
        if not f:
            continue
        credit = {"name": (row.get("user") or {}).get("name", ""), "url": row.get("url") or f["link"], "source": "Pexels"}
        assets.append(stock.Asset(f["link"], credit, row.get("image") or "", row.get("url") or "",
                                  f.get("width") or 0, f.get("height") or 0, row.get("duration") or 0))
    choice = stock.select_asset(client, assets, query, True, min_seconds, used, db, brand)
    return choice.url, choice.credit


def _mock_clip(hex_color: str, seconds: float) -> bytes:
    """A short moving test clip in the brand colour, for tests and keyless dev."""
    out = subprocess.run([get_settings().ffmpeg_bin, "-v", "error", "-f", "lavfi", "-i", f"color=c={hex_color}:s=720x1280:r=30,noise=alls=20:allf=t",
                          "-t", f"{seconds:.1f}", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p",
                          "-movflags", "+frag_keyframe+empty_moov", "-f", "mp4", "-"], capture_output=True, timeout=60)
    if out.returncode != 0:
        raise AIError("video_failed", "مقدرناش نعمل لقطة تجريبية")
    return out.stdout


def fetch_clip(db: Session, brand: Brand, query: str, min_seconds: float = 4.0, used: set[str] | None = None) -> tuple[str, dict | None]:
    """Downloads one clip for the query and stores it. Returns (url, credit)."""
    kind = backend()
    if not kind:
        raise AIError("no_stock", "حط PIXABAY_API_KEY في الإعدادات عشان لقطات الفيديو تشتغل (مجاني)")
    started = time.monotonic()
    credit = None
    if kind == "mock":
        palette = (brand.dna or {}).get("palette") or [{"hex": "#556677"}]
        data = _mock_clip(palette[0]["hex"].replace("#", "0x"), max(4.0, min_seconds))
    else:
        try:
            with httpx.Client(timeout=120, follow_redirects=True) as client:
                url, credit = (_pick_pexels if kind == "pexels" else _pick_pixabay)(client, query, min_seconds, used, db, brand)
                with client.stream("GET", url) as r:
                    if r.status_code >= 400:
                        raise AIError("video_failed", f"تحميل اللقطة رجّع {r.status_code}")
                    chunks, size = [], 0
                    for chunk in r.iter_bytes():
                        size += len(chunk)
                        if size > MAX_CLIP_BYTES:
                            raise AIError("video_failed", "اللقطة كبيرة جداً")
                        chunks.append(chunk)
                    data = b"".join(chunks)
        except httpx.HTTPError as exc:
            raise AIError("video_failed", f"مكتبة الفيديو مش متاحة: {exc.__class__.__name__}") from exc
    stored = save_image(data, brand.company_id, "mp4", "video/mp4")
    db.add(UsageEvent(company_id=brand.company_id, brand_id=brand.id, feature="stock_video", model=kind,
                      latency_ms=int((time.monotonic() - started) * 1000), ok=True))
    return stored, credit
