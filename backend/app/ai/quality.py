"""Quality Guard specialist agent: reviews dialect accuracy, factual claims, and media rights before approval."""

import re
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from ..models import Brand, Post
from ..storage import load_bytes
from .catalog import DIALECTS
from .llm import complete_json
from .prompts import dialect_rule

MSA_MARKERS = ("ماذا", "لماذا", "حالياً", "يشهد", "لديك", "الذي", "التي", "يمكنك الآن", "نقدم لكم")
RISK_CLAIMS = ("مضمون 100%", "علاج نهائي", "أرخص سعر في مصر", "أرخص سعر في السعودية", "نتائج فورية مضمونة", "بدون أي مخاطر")


def _heuristic_review(brand: Brand, post: Post) -> dict:
    """Fast local checks used in mock mode and as a baseline."""
    brief = brand.brief or {}
    dialect = brief.get("dialect", "egyptian")
    text = f"{post.headline}\n{post.caption}\n{post.cta}"
    fixes: list[str] = []

    # 1) Dialect check
    found_msa = [w for w in MSA_MARKERS if w in text]
    if dialect in ("egyptian", "saudi") and found_msa:
        dialect_ok = False
        dialect_note = f"في كلمات فصحى رسمية ({'، '.join(found_msa[:3])}) محتاجة تتقال بلهجة {DIALECTS.get(dialect)}."
        fixes.append(f"بدّل الكلمات الرسمية ({'، '.join(found_msa[:2])}) بصياغة طبيعية بلهجة البراند.")
    else:
        dialect_ok = True
        dialect_note = f"اللهجة متناسقة مع أسلوب البراند ({DIALECTS.get(dialect, dialect)})."

    # 2) Claims & numbers check
    found_claims = [c for c in RISK_CLAIMS if c in text]
    has_unverified_pct = bool(re.search(r"(?:خصم|تخفيض)\s*\d+%", text)) and "عرض" not in (post.pillar or "")
    if found_claims:
        claims_ok = False
        claims_note = f"ادعاءات مبالغ فيها قد ترفضها منصات الإعلانات: {'، '.join(found_claims[:2])}."
        fixes.append("خفف صيغة الضمان المطلق وخلي الكلام مبني على دليل حقيقي من شغلك.")
    elif has_unverified_pct:
        claims_ok = False
        claims_note = "البوست فيه نسبة خصم — اتأكد إنها نسبة معتمدة فعلاً في عروضك."
        fixes.append("راجع نسبة الخصم المذكورة أو شيلها لو مش عرض رسمي.")
    else:
        claims_ok = True
        claims_note = "مفيش وعود مبالغ فيها أو أرقام متألفة."

    # 3) Media & rights check
    design = post.design or {}
    reel = design.get("reel") or {}
    if reel.get("music") == "custom":
        rights_ok = False
        rights_note = "مستخدم موسيقى مرفوعة من عندك — اتأكد إن معاك حقوق استخدامها التجاري."
        fixes.append("لو مش متأكد من حقوق الموسيقى المرفوعة، اختار واحدة من مقطوعات المنصة المجانية.")
    elif design.get("photo_credit"):
        c = design["photo_credit"]
        rights_ok = True
        rights_note = f"الصورة مرخّصة للاستخدام التجاري ({c.get('source', 'Stock')} — {c.get('name', '')})."
    else:
        rights_ok = True
        rights_note = "التصميم والخطوط والمحتوى جاهزين للنشر بدون مشاكل حقوق."

    score = 100
    if not dialect_ok:
        score -= 22
    if not claims_ok:
        score -= 28
    if not rights_ok:
        score -= 15
    if len((post.headline or "").split()) > 8:
        score -= 8
        fixes.append("العنوان على التصميم أطول من 6–8 كلمات — اختصره عشان يبان أقوى على الموبايل.")

    verdict = "pass" if score >= 85 else ("warn" if score >= 65 else "fail")
    return {
        "score": max(0, min(100, score)),
        "verdict": verdict,
        "checks": {
            "dialect": {"ok": dialect_ok, "note": dialect_note},
            "claims": {"ok": claims_ok, "note": claims_note},
            "rights": {"ok": rights_ok, "note": rights_note},
        },
        "fixes": fixes,
        "suggested_headline": post.headline if dialect_ok else "",
        "suggested_caption": "",
    }


def _prompt(brand: Brand, post: Post) -> str:
    brief = brand.brief or {}
    dna = brand.dna or {}
    dialect = brief.get("dialect", "egyptian")
    design = post.design or {}
    return f"""You are the Quality Guard Agent inside Seet. Review this social media post BEFORE the client approves it.
Brand: {brand.name} — Idea: {brief.get('idea', '')}
Required dialect: {dialect_rule(dialect)}
Brand voice DO: {', '.join(dna.get('voice_do') or [])}
Brand voice DON'T: {', '.join(dna.get('voice_dont') or [])}
Photo source credit: {design.get('photo_credit') or 'uploaded/AI/text-only'}

Post to audit:
- Format: {post.format}
- Headline: {post.headline}
- Subheadline: {design.get('subheadline', '')}
- Caption: {post.caption}
- CTA: {post.cta}
- Hashtags: {' '.join(post.hashtags or [])}

Check 3 things strictly:
1. dialect: Does it sound natural in the requested dialect and follow brand DO/DON'T rules?
2. claims: Any exaggerated medical/financial promises, unverified guarantees, or invented discounts/numbers?
3. rights: Any copyright, trademark, or platform policy concerns?

Reply with ONLY one JSON object:
{{"score":92,"verdict":"pass|warn|fail","checks":{{"dialect":{{"ok":true,"note":"short Arabic explanation"}},"claims":{{"ok":true,"note":"short Arabic explanation"}},"rights":{{"ok":true,"note":"short Arabic explanation"}}}},"fixes":["short Arabic action items if any"],"suggested_headline":"improved Arabic headline only if needed else empty string","suggested_caption":"improved Arabic caption only if needed else empty string"}}"""


def review_post(db: Session, brand: Brand, post: Post) -> dict:
    data = complete_json(
        db,
        _prompt(brand, post),
        company_id=brand.company_id,
        brand_id=brand.id,
        feature="quality",
        tier="fast",
        mock=lambda: _heuristic_review(brand, post),
        max_tokens=1400,
    )
    if not isinstance(data, dict):
        data = _heuristic_review(brand, post)
    checks_in = data.get("checks") if isinstance(data.get("checks"), dict) else {}

    def _chk(key: str) -> dict:
        row = checks_in.get(key) if isinstance(checks_in.get(key), dict) else {}
        return {"ok": bool(row.get("ok", True)), "note": str(row.get("note") or "").strip()[:300]}

    try:
        score = max(0, min(100, int(data.get("score", 85))))
    except (TypeError, ValueError):
        score = 85
    verdict = data.get("verdict") if data.get("verdict") in ("pass", "warn", "fail") else ("pass" if score >= 85 else "warn")
    review = {
        "score": score,
        "verdict": verdict,
        "checks": {"dialect": _chk("dialect"), "claims": _chk("claims"), "rights": _chk("rights")},
        "fixes": [str(x).strip()[:240] for x in (data.get("fixes") or [])[:5] if str(x).strip()],
        "suggested_headline": str(data.get("suggested_headline") or "").strip()[:200],
        "suggested_caption": str(data.get("suggested_caption") or "").strip()[:1800],
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }
    if post.image_url:  # look at the finished design too, not only its words
        from . import designs

        look = designs.review(db, brand, post, load_bytes(post.image_url), "ai" if (post.design or {}).get("mode") == "ai" else "render")
        if look["score"] is not None:
            review["design"] = look
            review["score"] = min(review["score"], look["score"])
            order = ("fail", "warn", "pass")
            review["verdict"] = min(review["verdict"], look["verdict"], key=order.index)
            review["fixes"] = [*look["notes"], *review["fixes"]][:6]
    post.quality_review = review
    db.commit()
    return review
