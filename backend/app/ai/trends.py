"""Trend Radar specialist agent: spots fresh regional trends (twice daily / on-demand) with expiry windows
and turns any trend into a ready-to-design draft post in one click."""

from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Brand, Post, Trend
from . import timing
from .catalog import DIALECTS, MARKETS, POST_FORMATS
from .llm import AIError, complete_json
from .prompts import dialect_rule
from .services import brand_context


def _mock_trends(market: str, brand_name: str) -> list[dict]:
    if market == "AE":
        return [
            {
                "title": "تريند «جولة سريعة في 15 ثانية» لجمهور دبي وأبوظبي",
                "summary": "الجمهور في الإمارات يفضّل الفيديوهات السريعة عالية الجودة اللي بتوصل القيمة من أول ثانية بدون مقدمات.",
                "angle": f"قدّم جولة بصرية سريعة أو نتيجة واضحة من {brand_name} مع CTA مباشر على الواتساب.",
                "hook": "في 15 ثانية بس… شوف ليه الكل يختارنا",
                "caption": f"وقت عميلنا ثمين — وعشان كذا لخصنالك كل التفاصيل في 15 ثانية.\nتواصل معنا على الواتساب وابدأ اليوم مع {brand_name}.",
                "hashtags": ["#الإمارات", "#دبي", "#ريلز"],
                "format": "reel",
                "category": "تريند الإمارات",
                "relevance": 94,
                "ttl_hours": 48,
            },
            {
                "title": "عرض باقة واضحة لنهاية الشهر بدون رسوم مخفية",
                "summary": "البحث عن العروض الشفافة والمقارنات المباشرة بيزيد بقوة مع نهاية الشهر في السوق الإماراتي.",
                "angle": "اعرض تفاصيل الباقة والسعر والقيمة المضافة بوضوح تام في تصميم نظيف.",
                "hook": "كل اللي تحتاجه في باقة واحدة واضحة",
                "caption": "بدون تعقيد أو شروط مخفية — تفاصيل واضحة ونتيجة ملموسة من أول يوم.",
                "hashtags": ["#عروض_دبي", "#أبوظبي", "#أعمال"],
                "format": "post",
                "category": "موسم شراء",
                "relevance": 90,
                "ttl_hours": 72,
            },
            {
                "title": "ستوري تصويت سريع (تختار أي باقة؟)",
                "summary": "الستوريز التفاعلية بتضاعف الوصول العضوي وتفتح رسائل مباشرة مع عملاء جاهزين للطلب.",
                "angle": "حط خيارين من خدماتك وخلي المتابع يصوّت وتابع اللي صوّتوا برسالة ترحيب لطيفة.",
                "hook": "لو بتبدأ اليوم… أي خيار يناسبك أكثر؟",
                "caption": "اختيارك يفرق معنا! صوّت الحين وشوف رأي الأغلبية.",
                "hashtags": ["#تفاعل", "#ستوري", "#الإمارات"],
                "format": "story",
                "category": "تفاعل يومي",
                "relevance": 87,
                "ttl_hours": 36,
            },
        ]
    if market == "SA":
        return [
            {
                "title": "تريند مقارنة «قبل وبعد» في 15 ثانية",
                "summary": "فيديوهات قصيرة سريعة بتوضح الفرق الحقيقي بدون كلام زايد، متصدرة Reels في السعودية اليومين دول.",
                "angle": f"وري العميل النتيجة الفعلية لمنتج أو خدمة {brand_name} في أول ثانيتين وبعدين اشرح السبب.",
                "hook": "الفرق في 3 ثواني بس… شوف النتيجة بنفسك!",
                "caption": f"ما نحب الكلام الكثير، النتيجة تتكلم عن نفسها.\nجرب {brand_name} واحكم بنفسك اليوم.",
                "hashtags": ["#السعودية", "#تريند_اليوم", "#ريلز"],
                "format": "reel",
                "category": "تريند صيغة",
                "relevance": 94,
                "ttl_hours": 48,
            },
            {
                "title": "موسم نزول الرواتب وعروض نهاية الشهر",
                "summary": "ارتفاع كبير في البحث عن الباقات والعروض الواضحة قبل وبعد يوم 27 من الشهر.",
                "angle": "قدّم باقة واضحة بسعر شفاف وسبب مباشر للشراء خلال 48 ساعة.",
                "hook": "عرض واضح لنهاية الشهر بدون أي شروط مخفية",
                "caption": "رتّبنا لك عرض مباشر يناسب احتياجك.\nتواصل معنا على الواتساب وخد التفاصيل كاملة.",
                "hashtags": ["#عروض_السعودية", "#الرياض", "#باقات"],
                "format": "post",
                "category": "موسم شراء",
                "relevance": 91,
                "ttl_hours": 72,
            },
            {
                "title": "سؤال سريع للجمهور في الستوري (هذا ولا هذا؟)",
                "summary": "ستوريز التصويت المباشر بتزود الوصول العضوي 2x وتفتح محادثات في الرسائل.",
                "angle": "اعمل مقارنة بين خيارين من منتجاتك وخلي الجمهور يختار.",
                "hook": "لو تختار واحد بس اليوم… أي واحد؟",
                "caption": "شاركنا اختيارك في التصويت وشوف أغلب الناس اختاروا إيش!",
                "hashtags": ["#تفاعل", "#ستوري", "#اختيارك"],
                "format": "story",
                "category": "تفاعل سريع",
                "relevance": 86,
                "ttl_hours": 36,
            },
        ]
    return [
        {
            "title": "تريند «الحقيقة ورا الكواليس» بالمصري",
            "summary": "الجمهور المصري حالياً بيتفاعل بقوة مع الفيديوهات العفوية اللي بتوري إزاي الشغل بيتعمل فعلاً بدون تجميل.",
            "angle": f"صوّر لقطة حقيقية من شغل {brand_name} اليومي ووضّح تفصيلة العميل ميعرفهاش.",
            "hook": "عمرك سألت نفسك الموضوع ده بيتعمل إزاي بجد؟",
            "caption": f"في {brand_name} مفيش حاجة مستخبية.\nدي التفاصيل الصغيرة اللي بتفرق في النتيجة اللي بتوصلك.",
            "hashtags": ["#تريند_مصر", "#ورا_الكواليس", "#القاهرة"],
            "format": "reel",
            "category": "تريند مصري",
            "relevance": 95,
            "ttl_hours": 48,
        },
        {
            "title": "تريند «غلطة كل الناس بتقع فيها»",
            "summary": "بوستات التوعية السريعة اللي بتبدأ بغلطة شائعة في المجال بتحقق أعلى نسبة حفظ ومشاركة (Saves & Shares).",
            "angle": "اختار أكتر سؤال أو غلطة عملاءك بيعملوها قبل ما يشترو واديهم الحل في 3 نقط.",
            "hook": "لو بتعمل الغلطة دي… بتضيع فلوسك على الفاضي!",
            "caption": "قبل ما تاخد قرارك، ركّز في الـ 3 نقط دول عشان تختار صح من أول مرة.\nاحفظ البوست عشان ترجعله.",
            "hashtags": ["#نصيحة_سريعة", "#مصر", "#اختار_صح"],
            "format": "post",
            "category": "توعية ومحتوى",
            "relevance": 90,
            "ttl_hours": 60,
        },
        {
            "title": "تريند الشفافية: «السعر والتفاصيل على المكشوف»",
            "summary": "موجة تفاعل عالية في مصر ضد «التفاصيل في الخاص»، والبراندات اللي بتقول كل حاجة بوضوح بتكسب ثقة فورية.",
            "angle": "اعرض تفاصيل خدمتك أو منتجك بوضوح من غير لف ودوران وخلي الـ CTA مباشر.",
            "hook": "من غير «تم الرد في الخاص»… كل التفاصيل هنا!",
            "caption": "عشان وقتك يهمنا، كتبنالك كل التفاصيل والخطوات واضحة قدامك.\nابعتلنا رسالة لو عايز تبدأ النهارده.",
            "hashtags": ["#شفافية", "#عروض_مصر", "#ثقة"],
            "format": "post",
            "category": "موجة سوشيال",
            "relevance": 88,
            "ttl_hours": 36,
        },
        {
            "title": "ستوري تحدي 10 ثواني (تصويت سريع)",
            "summary": "التصويت القصير في الستوري بيدفع خوارزمية إنستجرام وفيسبوك تعرض بوستك الجاي لناس أكتر.",
            "angle": "اسأل متابعينك يختاروا بين فكرتين أو عرضين للأسبوع الجاي.",
            "hook": "تختار أنهي عرض للأسبوع الجاي؟ أ ولا ب؟",
            "caption": "صوتك هيحدد عرض الويكند الجاي!",
            "hashtags": ["#تصويت", "#ستوري", "#الويكند"],
            "format": "story",
            "category": "تفاعل يومي",
            "relevance": 84,
            "ttl_hours": 24,
        },
    ]


def _prompt(brand: Brand, today: str) -> str:
    brief = brand.brief or {}
    market = brief.get("market", "EG")
    market_label = MARKETS.get(market, MARKETS["EG"])["label"]
    dialect = brief.get("dialect", "egyptian")
    ctx = brand_context(brand, 3500)
    return f"""You are the Trend Radar Agent inside Seet.
Today is {today}. Market: {market_label}.
Brand: {brand.name or brief.get('name') or 'Brand'} — Idea: {brief.get('idea', '')}
{ctx}

Identify 4 timely, realistic social-media trend & format opportunities right now in {market_label} that fit THIS specific brand (do not invent fake news or fake public holidays; focus on real social formats, seasonal consumer moods, and viral content angles in {market_label}).
Write every Arabic field in {dialect_rule(dialect)} ({DIALECTS.get(dialect, DIALECTS['msa'])}).

Reply with ONLY a JSON array of 4 objects:
[{{"title":"short trend title in Arabic","summary":"1-2 sentences why it is trending now","angle":"how THIS brand can ride it authentically","hook":"Arabic headline hook, max 7 words","caption":"2-3 short lines in dialect","hashtags":["#..."],"format":"post|reel|story","category":"short Arabic category tag","relevance":85,"ttl_hours":48}}]
Rules: relevance between 70 and 99; ttl_hours between 24 and 96; never invent discounts or prices not provided by the owner."""


def scan_trends(db: Session, brand: Brand) -> list[Trend]:
    brief = brand.brief or {}
    market = brief.get("market", "EG")
    today = timing.now_local(timing.brand_tz(brief)).date().isoformat()
    data = complete_json(
        db,
        _prompt(brand, today),
        company_id=brand.company_id,
        brand_id=brand.id,
        feature="trends",
        tier="fast",
        mock=lambda: _mock_trends(market, brand.name or "براندك"),
        max_tokens=2200,
    )
    items = data if isinstance(data, list) else (data.get("trends") if isinstance(data, dict) else None) or []
    now = datetime.now(timezone.utc)
    created: list[Trend] = []
    for raw in items[:6]:
        if not isinstance(raw, dict) or not str(raw.get("title") or "").strip():
            continue
        try:
            ttl = max(12, min(168, int(raw.get("ttl_hours") or 48)))
        except (TypeError, ValueError):
            ttl = 48
        try:
            rel = max(50, min(100, int(raw.get("relevance") or 85)))
        except (TypeError, ValueError):
            rel = 85
        fmt = raw.get("format") if raw.get("format") in POST_FORMATS else "post"
        tags = [str(h) for h in (raw.get("hashtags") or [])[:5] if str(h).strip()]
        t = Trend(
            company_id=brand.company_id,
            brand_id=brand.id,
            market=market,
            title=str(raw["title"]).strip()[:240],
            summary=str(raw.get("summary") or "").strip()[:800],
            angle=str(raw.get("angle") or "").strip()[:800],
            hook=str(raw.get("hook") or raw["title"]).strip()[:240],
            caption=str(raw.get("caption") or "").strip()[:1800],
            hashtags=tags,
            format=fmt,
            category=str(raw.get("category") or "تريند").strip()[:80],
            relevance=rel,
            expires_at=now + timedelta(hours=ttl),
            status="active",
        )
        created.append(t)
    if not created:
        raise AIError("invalid_json", "وكيل التريند ما رجّعش أفكار صالحة، جرب تاني")
    db.add_all(created)
    db.commit()
    return created


def convert_to_post(db: Session, brand: Brand, trend: Trend) -> Post:
    """Turns a spotted trend into an editable draft Post scheduled for today/tomorrow."""
    brief = brand.brief or {}
    tz = timing.brand_tz(brief)
    local_now = timing.now_local(tz)
    best = timing.best_times(brief)["default"]
    month_key = f"{local_now.year:04d}-{local_now.month:02d}"
    layout = "photo_overlay" if trend.format != "post" else "bold"
    post = Post(
        company_id=brand.company_id,
        brand_id=brand.id,
        month=month_key,
        day=local_now.day,
        time=best,
        format=trend.format if trend.format in POST_FORMATS else "post",
        pillar="تريند سريع",
        occasion=trend.category,
        headline=trend.hook or trend.title,
        caption=trend.caption or trend.angle,
        hashtags=trend.hashtags or ["#تريند"],
        cta="شاركنا رأيك",
        design={
            "subheadline": trend.angle[:110],
            "badge": "تريند اليوم",
            "layout": layout,
            "visual_prompt": f"modern dynamic commercial scene matching {brand.name}, clean space for Arabic text",
            "photo_query": "modern lifestyle business",
            "trend_id": trend.id,
        },
    )
    db.add(post)
    db.flush()
    trend.status = "used"
    trend.post_id = post.id
    db.commit()
    return post


def list_trends(db: Session, brand_id: str) -> list[Trend]:
    return list(
        db.scalars(
            select(Trend)
            .where(Trend.brand_id == brand_id, Trend.status != "dismissed")
            .order_by(Trend.created_at.desc())
            .limit(30)
        ).all()
    )
