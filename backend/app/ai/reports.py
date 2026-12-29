"""Monthly Report & Analytics Agent: compares actual published output and engagement against
the brand's 90-day strategy KPIs, and feeds actionable updates back into the strategy."""

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import AdCampaign, Brand, MonthlyReport, Post
from .catalog import DIALECTS
from .llm import AIError, complete_json
from .prompts import dialect_rule


def _collect_stats(db: Session, brand: Brand, month: str) -> dict:
    posts = list(db.scalars(select(Post).where(Post.brand_id == brand.id, Post.month == month)).all())
    campaigns = list(db.scalars(select(AdCampaign).where(AdCampaign.brand_id == brand.id)).all())
    likes = comments = shares = reach = 0
    by_pillar: dict[str, int] = {}
    by_format: dict[str, int] = {"post": 0, "reel": 0, "story": 0}
    for p in posts:
        by_format[p.format] = by_format.get(p.format, 0) + 1
        if p.pillar:
            by_pillar[p.pillar] = by_pillar.get(p.pillar, 0) + 1
        for plat_m in (p.metrics or {}).values():
            if plat_m.get("simulated"):  # demo numbers never reach a client report
                continue
            if not isinstance(plat_m, dict):
                continue
            likes += int(plat_m.get("likes") or 0)
            comments += int(plat_m.get("comments") or 0)
            shares += int(plat_m.get("shares") or 0)
            reach += int(plat_m.get("reach") or 0)

    return {
        "month": month,
        "total_posts": len(posts),
        "approved": sum(1 for p in posts if p.approved),
        "scheduled": sum(1 for p in posts if p.status == "scheduled"),
        "published": sum(1 for p in posts if p.status == "published"),
        "failed": sum(1 for p in posts if p.status == "failed"),
        "quality_checked": sum(1 for p in posts if p.quality_review),
        "by_format": by_format,
        "by_pillar": by_pillar,
        "engagement": {"likes": likes, "comments": comments, "shares": shares, "reach": reach},
        "ad_campaigns": len(campaigns),
        "ad_budget_planned": sum(float(c.budget or 0) for c in campaigns),
    }


def _mock_report(brand: Brand, month: str, stats: dict) -> dict:
    st = brand.strategy or {}
    kpis = st.get("kpis") or [{"name": "الانتظام في النشر", "target": "12 بوست شهرياً"}, {"name": "رسايل واستفسارات", "target": "30 رسالة"}]
    kpi_progress = []
    for k in kpis[:4]:
        name = k.get("name", "مؤشر")
        target = k.get("target", "")
        if "نشر" in name or "بوست" in name:
            actual = f"{stats['published']} منشور فعلياً من {stats['total_posts']}"
        elif "رسا" in name or "رسالة" in name or "واتساب" in name:
            actual = (
                f"غير متزامن بعد (ربط Meta Direct) · التفاعل الحالي: {stats['engagement']['likes']} إعجاب"
                if stats["engagement"]["likes"]
                else "يتم التجميع بعد ربط Meta الحقيقي"
            )
        else:
            actual = (
                f"{stats['engagement']['likes']} إعجاب · {stats['engagement']['comments']} تعليق"
                if stats["engagement"]["likes"]
                else "يتم التجميع بعد ربط Meta الحقيقي"
            )
        if stats["total_posts"] == 0:
            status = "no_data"
        elif "نشر" in name or "بوست" in name:
            status = "on_track" if stats["published"] >= max(1, stats["total_posts"] // 2) else "needs_attention"
        elif "رسا" in name or "رسالة" in name or "واتساب" in name:
            status = "no_data"
        else:
            status = "on_track" if stats["engagement"]["reach"] > 0 else "no_data"
        kpi_progress.append({"name": name, "target": target, "actual": actual, "status": status})

    return {
        "summary": (
            f"تقرير شهر {month} لبراند {brand.name}: تم تجهيز {stats['total_posts']} قطعة محتوى "
            f"(منها {stats['published']} منشور و{stats['scheduled']} مجدول و{stats['by_format'].get('reel', 0)} ريلز). "
            "التركيز الشهر الجاي هيكون على زيادة الريلز القصيرة وتفعيل رادار التريند لرفع الوصول العضوي."
        ),
        "kpi_progress": kpi_progress,
        "wins": [
            f"تجهيز {stats['total_posts']} بوست وريل متوافقين مع هوية {brand.name}.",
            f"اعتماد {stats['approved']} بوست جاهز للجدولة والنشر.",
            "الحفاظ على نبرة وهوية بصرية موحدة في كل القوالب.",
        ],
        "gaps": [
            "زيادة نسبة الريلز القصيرة (15–30 ثانية) لأنها الأعلى في الوصول العضوي." if stats["by_format"].get("reel", 0) < 4 else "مراجعة أوقات النشر المسائية لرفع التفاعل الأولي.",
            "ربط حساب Meta الحقيقي وتحديث الأرقام أسبوعياً لقياس الرسايل والوصول بدقة." if not stats["engagement"]["reach"] else "تحويل البوستات الأعلى تفاعلاً لإعلانات ممولة بميزانية اختبار.",
        ],
        "recommendations": [
            "ثبّت يومين في الأسبوع للريلز (لقطات حقيقية أو شاشة التلقين).",
            "استخدم رادار التريند مرتين أسبوعياً لإضافة بوستات سريعة ترفع الظهور.",
            "فعّل حارس الجودة قبل اعتماد أي بوست عليه عرض أو رقم.",
        ],
        "strategy_updates": {
            "summary_note": f"تحديث بعد تقرير {month}: تركيز أعلى على الريلز السريعة ومحتوى التريند والثقة.",
            "new_quick_wins": [
                "تحويل أفضل بوستين من الشهر اللي فات لريلز 15 ثانية",
                "تخصيص 2 بوست أسبوعياً من رادار التريند",
            ],
        },
    }


def _prompt(brand: Brand, month: str, stats: dict) -> str:
    brief = brand.brief or {}
    dialect = brief.get("dialect", "egyptian")
    kpis = (brand.strategy or {}).get("kpis") or []
    return f"""You are the Analytics & Monthly Report Agent inside Seet.
Write an honest, data-grounded monthly marketing report for {brand.name} for {month}.
NEVER invent engagement numbers: if engagement metrics are 0, clearly say that real Meta metrics haven't been synced yet.
Write all Arabic copy in {dialect_rule(dialect)} ({DIALECTS.get(dialect, DIALECTS['msa'])}).

Actual stats for {month}: {stats}
Strategy KPIs: {kpis}

Reply with ONLY one JSON object:
{{"summary":"3-4 sentence executive summary in Arabic",
"kpi_progress":[{{"name":"KPI name","target":"strategy target","actual":"real value from stats","status":"on_track|needs_attention|no_data"}}],
"wins":["3 concrete wins"],
"gaps":["2-3 honest gaps"],
"recommendations":["3-4 specific next-month actions"],
"strategy_updates":{{"summary_note":"1-2 sentences to append to the strategy","new_quick_wins":["2-3 fresh quick wins for next month"]}}}}"""


def generate_report(db: Session, brand: Brand, month: str) -> MonthlyReport:
    stats = _collect_stats(db, brand, month)
    data = complete_json(
        db,
        _prompt(brand, month, stats),
        company_id=brand.company_id,
        brand_id=brand.id,
        feature="report",
        tier="quality",
        mock=lambda: _mock_report(brand, month, stats),
        max_tokens=2400,
    )
    if not isinstance(data, dict):
        raise AIError("invalid_json", "شكل التقرير الشهري مش صحيح")
    raw_kpis = data.get("kpi_progress") if isinstance(data.get("kpi_progress"), list) else []
    clean_kpis = []
    for k in raw_kpis[:8]:
        if not isinstance(k, dict) or not str(k.get("name") or "").strip():
            continue
        st_val = str(k.get("status") or "no_data")
        if st_val not in ("on_track", "needs_attention", "no_data"):
            st_val = "no_data"
        clean_kpis.append({
            "name": str(k.get("name")).strip()[:140],
            "target": str(k.get("target") or "").strip()[:140],
            "actual": str(k.get("actual") or "").strip()[:180],
            "status": st_val,
        })
    report = MonthlyReport(
        company_id=brand.company_id,
        brand_id=brand.id,
        month=month,
        summary=str(data.get("summary") or "").strip(),
        stats=stats,
        kpi_progress=clean_kpis,
        wins=[str(x).strip() for x in (data.get("wins") or [])[:6] if str(x).strip()],
        gaps=[str(x).strip() for x in (data.get("gaps") or [])[:6] if str(x).strip()],
        recommendations=[str(x).strip() for x in (data.get("recommendations") or [])[:6] if str(x).strip()],
        strategy_updates=data.get("strategy_updates") if isinstance(data.get("strategy_updates"), dict) else {},
        applied_to_strategy=False,
    )
    db.add(report)
    db.commit()
    return report


def apply_to_strategy(db: Session, brand: Brand, report: MonthlyReport) -> dict:
    """Closes the feedback loop: feeds monthly report learnings directly back into brand.strategy."""
    if not brand.strategy:
        raise AIError("no_strategy", "اعمل الاستراتيجية الأول عشان التقرير يحدّثها")
    st = dict(brand.strategy)
    upd = report.strategy_updates or {}
    note = str(upd.get("summary_note") or "").strip()
    new_wins = [str(x).strip() for x in (upd.get("new_quick_wins") or []) if str(x).strip()]
    if new_wins:
        existing = list(st.get("quick_wins") or [])
        st["quick_wins"] = list(dict.fromkeys([*new_wins, *existing]))[:7]
    st["last_report_update"] = {
        "month": report.month,
        "note": note or report.summary[:240],
        "applied_at": datetime.now(timezone.utc).isoformat(),
    }
    brand.strategy = st
    report.applied_to_strategy = True
    db.commit()
    return st
