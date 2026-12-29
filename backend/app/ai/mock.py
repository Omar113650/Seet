"""Deterministic sample outputs used when no AI provider key is configured (local dev, tests, demos)."""


def _brand_label(name: str = "") -> str:
    return (name or "").strip() or "براندك"


def _market_locs(market: str) -> list[str]:
    if market == "SA":
        return ["الرياض", "جدة"]
    if market == "AE":
        return ["دبي", "أبوظبي"]
    return ["القاهرة الجديدة", "مدينة نصر", "المعادي"]


def _budget_from_answers(answers: dict | None) -> tuple[float, str]:
    raw = " ".join(str(v) for v in (answers or {}).values())
    if any(k in raw for k in ("أكتر من 10", "أكثر من 10", "10,000", "10000", "15000", "20000")):
        return 12000.0, "توزيع مقترح بناءً على ميزانية أعلى من 10,000 شهرياً: اختبار إعلاني أسبوعي مع توسيع الإعلانات الرابحة."
    if any(k in raw for k in ("3,000", "5,000", "3000", "5000", "10,000")):
        return 5000.0, "ابدأ باختبار إعلانين رسايل بميزانية يومية ثابتة وارفع الصرف على الأعلى تحويل."
    if any(k in raw for k in ("أقل من 3", "1000", "2000")):
        return 2000.0, "ميزانية اختبار مركّزة على أقوى عرض ومنطقة جغرافية واحدة لجمع أول رسايل حقيقية."
    return 0.0, "ابدأ بالمحتوى العضوي والريلز، وأضف ميزانية اختبار صغيرة عند تحديد رقم شهري."


def brand_dna(brief: dict) -> dict:
    name = (brief.get("name") or "").strip() or "نورا"
    dialect = brief.get("dialect", "egyptian")
    vertical = brief.get("vertical", "")
    is_cars = vertical == "cars"
    return {
        "names": [
            {"ar": name, "en": "Noura" if name == "نورا" else "Brand", "meaning": "اسم قصير وسهل يتقال ويتفتكر"},
            {"ar": "حَبّة" if not is_cars else "ثقة أوتو", "en": "Habba" if not is_cars else "Thiqa Auto", "meaning": "اسم مرح ومرتبط بالمنتج"},
            {"ar": "مِحماس" if not is_cars else "مسار", "en": "Mihmas" if not is_cars else "Masar", "meaning": "اسم تراثي بلمسة حديثة"},
        ],
        "tagline_ar": "ثقة في كل اختيار" if is_cars else "جودة تحسّها من أول تجربة",
        "tagline_en": "Quality you feel first",
        "positioning": "براند قريب من العملاء بجودة ثابتة وسعر واضح وتجربة سريعة",
        "audience": "شباب وأسر من 22 لـ 40 سنة بيدوروا على تجربة مضمونة وقريبة",
        "personality": ["دافي", "شبابي", "عملي", "أصيل"],
        "tone": "ودود وخفيف وواضح من غير مبالغة" if dialect != "msa" else "مباشر وراقٍ ومختصر",
        "voice_do": ["كلّم العميل كأنه صاحبك", "اذكر تفاصيل المنتج الحقيقية", "استخدم جمل قصيرة وواضحة"],
        "voice_dont": ["ما تستخدمش مصطلحات معقدة", "ما تبالغش في الوعود", "ما تكترش الإيموجي"],
        "palette": [
            {"role": "primary", "name": "كراميل", "hex": "#C8742B"},
            {"role": "secondary", "name": "أخضر نخيل", "hex": "#2E4B3C"},
            {"role": "accent", "name": "ذهبي", "hex": "#F2C14E"},
            {"role": "dark", "name": "بن محمّص", "hex": "#1E1A17"},
            {"role": "light", "name": "حليب", "hex": "#F6EFE6"},
        ],
        "font_ar": "Reem Kufi", "font_en": "DM Sans", "icon": "hex" if is_cars else "cup",
        "pillars": [
            {"name": "لحظات يومية", "share": 40}, {"name": "المنتج", "share": 30},
            {"name": "القصة", "share": 20}, {"name": "عروض", "share": 10},
        ],
    }


def _dialect_headlines(dialect: str, name: str) -> list[tuple[str, str, str]]:
    if dialect == "saudi":
        return [
            (f"بدايتك الصح مع {name}", "تفاصيل واضحة وجودة تستاهل وقتك.\nتواصل معنا على الخاص لأي استفسار.", "تواصل معنا"),
            ("من الكواليس للعميل", "نختار كل تفصيلة بعناية عشان توصلك بأفضل صورة.\nشوف أحدث التشكيلات عندنا.", "اكتشف الجديد"),
            ("جديدنا وصل اليوم", "منتج جديد يضيف فرق واضح لتجربتك اليومية.\nمتاح للطلب السريع الآن.", "اطلب الآن"),
            ("وش تختار اليوم؟", "اكتب لنا اختيارك في التعليقات ونساعدك تختار الأنسب لك.", "شاركنا رأيك"),
        ]
    if dialect == "msa":
        return [
            (f"تجربة متكاملة مع {name}", "جودة ثابتة واهتمام بأدق التفاصيل في كل طلب.\nتواصل معنا اليوم.", "تواصل معنا"),
            ("قصة الجودة لدينا", "نلتزم بمعايير دقيقة لتقديم قيمة حقيقية تدوم معك.", "اعرف المزيد"),
            ("إصدار جديد متاح الآن", "تعرّف على أحدث إضافاتنا المصمّمة لتلبية احتياجاتك.", "اطلب الآن"),
            ("أيهما تفضّل اليوم؟", "شاركنا اختيارك في التعليقات وسيسعد فريقنا بمساعدتك.", "اكتب رأيك"),
        ]
    return [
        (f"صباحك أحلى مع {name}", "جودة مظبوطة وطلب بيوصلك بسرعة ومن غير تعقيد.\nابعثلنا رسالة أو زورنا النهارده.", "زورونا النهارده"),
        ("من ورا الكواليس", "بنهتم بكل تفصيلة صغيرة عشان تجربتك تطلع أحلى من المتوقع.\nشوف الفرق بنفسك.", "شوف التفاصيل"),
        ("جديدنا وصل خلاص", "حاجة جديدة ومختلفة جهزنالها عشان تليق بذوقك.\nمتاحة دلوقتي للطلب الفوري.", "اطلب دلوقتي"),
        ("تختار إيه النهارده؟", "قولنا في الكومنتات اختيارك المفضّل وهنقولك أقوى عرض عليه.", "اكتبلنا في كومنت"),
    ]


def _default_tags(market: str, vertical: str) -> list[str]:
    m_tag = "#السعودية" if market == "SA" else ("#الإمارات" if market == "AE" else "#مصر")
    v_tags = {
        "restaurants": ["#قهوة_مختصة", "#كافيهات"],
        "cars": ["#سيارات", "#ضمان"],
        "clinics": ["#عناية", "#جمال"],
        "real_estate": ["#عقارات", "#استثمار"],
        "ecommerce": ["#تسوق_اونلاين", "#عروض"],
    }.get(vertical, ["#براند", "#جودة"])
    return [*v_tags, m_tag]


def calendar(
    days_in_month: int,
    occasions: list[dict],
    count: int = 12,
    dialect: str = "egyptian",
    brand_name: str = "",
    market: str = "EG",
    vertical: str = "",
) -> list[dict]:
    name = _brand_label(brand_name)
    formats = ["post", "reel", "post", "story", "post", "post", "reel", "post", "story", "post", "post", "reel"]
    pillars = ["لحظات يومية", "القصة", "المنتج", "لحظات يومية", "عروض", "القصة", "لحظات يومية", "المنتج", "عروض", "القصة", "عروض", "لحظات يومية"]
    copy_bank = _dialect_headlines(dialect, name)
    tags = _default_tags(market, vertical)
    step = max(1, days_in_month // count)
    posts = []
    for i in range(count):
        headline, caption, cta = copy_bank[i % len(copy_bank)]
        posts.append({
            "day": min(days_in_month, 1 + i * step),
            "time": ["09:00", "13:00", "19:30"][i % 3],
            "format": formats[i % len(formats)],
            "pillar": pillars[i % len(pillars)],
            "occasion": "",
            "headline": headline,
            "caption": caption,
            "hashtags": tags,
            "cta": cta,
            **_design(i, vertical),
        })
    for occ in occasions:
        free = [p for p in posts if not p["occasion"]]
        if not free:
            break
        nearest = min(free, key=lambda p: abs(p["day"] - occ["day"]))
        nearest.update(day=occ["day"], occasion=occ["title"], headline=occ["title"], pillar="عروض")
    return sorted(posts, key=lambda p: p["day"])


def rewrite_post(post: dict) -> dict:
    return {
        **{k: post.get(k) for k in ("headline", "caption", "hashtags", "cta")},
        "caption": (post.get("caption") or "").strip() + "\nجرّبها النهارده واحجز طلبك من أقرب فرع أو برسالة مباشرة.",
    }


def ads_plan(platforms: list[str], market: str = "EG", idea: str = "", brand_name: str = "") -> dict:
    name = _brand_label(brand_name)
    locs = _market_locs(market)
    share = round(100 / max(1, len(platforms)))
    snippet = (idea or "").strip()[:90] or f"جودة عالية وسرعة في التوصيل من {name}"
    interests = ["القهوة", "الكافيهات", "العمل عن بُعد"] if any(w in snippet for w in ("كافيه", "قهوة", "مخبوز")) else ["التسوق", "العروض", "الخدمات المحلية"]
    return {
        "audience": {"age": "20-38", "gender": "الكل", "locations": locs, "interests": interests},
        "split": [{"platform": p, "pct": share, "why": f"الأعلى وصولاً وتحويلاً في {locs[0]}"} for p in platforms],
        "ads": [
            {"platform": platforms[0], "headline": f"عرض الأسبوع من {name}", "primary_text": f"{snippet} — ابعتلنا رسالة واتساب دلوقتي واعرف العرض.", "cta": "ابعت رسالة"},
            {"platform": platforms[0], "headline": f"ليه العملاء بيختاروا {name}؟", "primary_text": f"سرعة في التنفيذ وتفاصيل واضحة من أول لحظة. تواصل معنا الآن في {locs[0]}.", "cta": "اطلب الآن"},
            {"platform": platforms[0], "headline": "جرّب الفرق بنفسك اليوم", "primary_text": f"جاهزين نستقبل طلبك اليوم في {locs[0]} — احجز مكانك أو اطلب أونلاين.", "cta": "تواصل معنا"},
        ],
        "kpis": ["تكلفة الرسالة", "نسبة النقر (CTR)", "عدد المحادثات المكتملة"],
        "tips": ["ابدأ بميزانية اختبار أسبوعية", "جدّد تصميم الإعلان كل 7–10 أيام", "رد على الرسايل خلال أول 15 دقيقة"],
    }


def _design(i: int, vertical: str = "") -> dict:
    from .templates import pack

    layouts = pack(vertical)["templates"]
    layout = layouts[i % len(layouts)]
    vq = {
        "restaurants": "specialty coffee and fresh croissant on warm wooden cafe table, soft morning daylight",
        "cars": "modern showroom car interior and exterior, soft daylight, clean background",
        "clinics": "clean modern medical beauty clinic interior, soft lighting",
        "real_estate": "modern luxury apartment living room, natural daylight",
    }.get(vertical, "modern bright brand workspace, clean minimal composition, soft daylight")
    return {
        "subheadline": "جودة مظبوطة وسرعة في كل طلب",
        "badge": "خصم 20%" if layout in ("ticket", "price") else "",
        "layout": layout,
        "visual_prompt": vq,
    }


def posts_for_dates(dates: list[str], dialect: str = "egyptian", brand_name: str = "", market: str = "EG", vertical: str = "") -> list[dict]:
    name = _brand_label(brand_name)
    copy_bank = _dialect_headlines(dialect, name)
    tags = _default_tags(market, vertical)
    return [
        {
            "date": d,
            "time": "21:00",
            "format": "post",
            "pillar": "المنتج",
            "occasion": "",
            "headline": copy_bank[i % len(copy_bank)][0],
            "caption": copy_bank[i % len(copy_bank)][1],
            "hashtags": tags,
            "cta": copy_bank[i % len(copy_bank)][2],
            **_design(i, vertical),
        }
        for i, d in enumerate(dates)
    ]


def agent_plan(command: str, today: str, connected: list[str], best_time: str) -> dict:
    cmd = (command or "").lower()
    if any(k in cmd for k in ("حالة", "وريني", "مجدول", "منشور", "ملخص", "وصلنا")):
        return {"intent": "status", "reply": "هعرضلك حالة كل البوستات دلوقتي."}
    if any(k in cmd for k in ("تريند", "رادار", "موج")):
        return {"intent": "trends", "reply": "هشغّل رادار التريند وأرصدلك المناسب لبراندك."}
    if any(k in cmd for k in ("جودة", "حارس", "راجع")):
        return {"intent": "quality_review", "reply": "حارس الجودة هيراجع آخر المسودات دلوقتي."}
    if any(k in cmd for k in ("تقرير", "تحليل", "أداء الشهر")):
        return {"intent": "monthly_report", "reply": "هجهّزلك التقرير الشهري بالأرقام الحالية."}
    return {
        "intent": "create_and_schedule",
        "count": 7,
        "start_date": today,
        "every_days": 1,
        "time": best_time,
        "platforms": connected,
        "topic": "",
        "reply": "هجهّز 7 بوستات، بوست كل يوم.",
    }


def followups() -> list[dict]:
    return [
        {"question": "إيه أكتر 3 منتجات بتكسب منها؟", "why": "عشان نركز المحتوى والإعلانات على اللي بيجيب فلوس"},
        {"question": "بتقدم توصيل أو تقسيط أو ضمان؟", "why": "دي أقوى أسباب للشراء ولازم تبان في كل بوست"},
        {"question": "مين بيرد على الرسايل وفي خلال قد إيه؟", "why": "سرعة الرد بتفرق في تحويل الرسالة لبيعة"},
        {"question": "عندك تقييمات أو آراء عملاء نقدر نستخدمها؟", "why": "الدليل الاجتماعي بيقلل تردد العميل"},
    ]


def strategy(brief: dict | None = None, answers: dict | None = None) -> dict:
    kpi = lambda n, t: {"name": n, "target": t}  # noqa: E731
    monthly_total, budget_note = _budget_from_answers(answers)
    market = (brief or {}).get("market", "EG")
    locs = _market_locs(market)
    split = (
        [
            {"item": "إعلانات رسايل (Instagram + Facebook)", "pct": 60, "note": f"تركيز على {locs[0]}"},
            {"item": "إعادة استهداف المتفاعلين", "pct": 25, "note": "تحويل المهتمين لمبيعات"},
            {"item": "اختبار ريلز وعروض جديدة", "pct": 15, "note": "خفض تكلفة الرسالة"},
        ]
        if monthly_total > 0
        else [{"item": "محتوى عضوي وريلز", "pct": 100, "note": "ابدأ بدون صرف إعلاني حتى تحدد ميزانية"}]
    )
    return {
        "summary": "خطة 90 يوم عملية: نبني ثقة الأول بمحتوى بيوري المنتج الحقيقي وآراء العملاء، وبعدين نحوّل التفاعل لرسايل ومبيعات بعروض واضحة ومقاسة.",
        "diagnosis": {
            "strengths": ["منتج واضح", "سرعة في التجاوب والخدمة"],
            "weaknesses": ["حضور ضعيف ومنتظم محتاج تطوير على السوشيال"],
            "opportunities": ["مواسم قريبة", "منافسين محتواهم عام وغير مخصص"],
            "threats": ["منافسة الأسعار وتكرار العروض"],
        },
        "positioning": {
            "statement": "للعميل اللي عايز جودة مضمونة وتجربة سريعة، إحنا الاختيار الأوضح في السعر والأقرب في التعامل.",
            "usp": ["أسعار وتفاصيل واضحة", "رد سريع على الرسايل", "جودة ثابتة"],
            "proof_points": ["آراء عملاء حقيقية", "صور وفيديوهات للمنتج", "خطوات طلب سهلة"],
        },
        "personas": [{
            "name": "العميل العملي",
            "age": "24-38",
            "description": "بيقارن الجودة والسرعة قبل ما يقرر ويحب التفاصيل الواضحة.",
            "pains": ["تأخر الرد أو غموض السعر"],
            "motivations": ["تجربة موثوقة وسريعة"],
            "objections": ["السعر والتوصيل"],
            "where": ["انستجرام", "فيسبوك"],
            "message": "كل التفاصيل قدامك وجودة تضمنها من أول مرة",
        }],
        "channels": [
            {"platform": "Instagram", "role": "الوعي والثقة", "priority": "high", "posts_per_week": 3, "formats": ["Reels", "Carousel"], "why": "جمهورك الأساسي هناك"},
            {"platform": "Facebook", "role": "الرسايل والمبيعات", "priority": "medium", "posts_per_week": 3, "formats": ["Post"], "why": "الرسايل والوصول المحلي أسهل"},
        ],
        "content_pillars": [
            {"name": "المنتج", "share": 35, "goal": "بيع", "examples": ["أقوى ميزة في المنتج"]},
            {"name": "الثقة", "share": 25, "goal": "ثقة", "examples": ["رأي عميل وكواليس"]},
            {"name": "تعليمي", "share": 25, "goal": "قيمة", "examples": ["نصيحة سريعة"]},
            {"name": "عروض", "share": 15, "goal": "تحويل", "examples": ["عرض الأسبوع"]},
        ],
        "offers": [{"title": "عرض البداية", "description": "عرض واضح لأول 25 عميل جديد لتنشيط الرسايل", "when": "الشهر الأول"}],
        "budget": {"monthly_total": monthly_total, "split": split, "note": budget_note},
        "roadmap": [
            {
                "phase": "الشهر الأول · التأسيس",
                "goal": "تجهيز الهوية وبناء مكتبة محتوى ثابتة",
                "actions": ["تثبيت 3 بوستات تعريفية", "نشر 12 بوست + ريلز قصيرة", "إطلاق عرض البداية"],
                "kpis": [kpi("بوستات منشورة", "12 بوست")],
            },
            {
                "phase": "الشهر التاني · النمو",
                "goal": "توسيع الوصول وتجربة إعلانات الرسايل",
                "actions": ["رفع نسبة الريلز", "استغلال رادار التريند أسبوعياً", "تشغيل حملة اختبار موقوفة بموافقتك"],
                "kpis": [kpi("الرسايل", "40 رسالة")],
            },
            {
                "phase": "الشهر التالت · التوسّع",
                "goal": "تعظيم العائد وتكرار الأنجح",
                "actions": ["تحديث الاستراتيجية من التقرير", "إعادة استهداف المتفاعلين", "تثبيت يومين تصوير شهرياً"],
                "kpis": [kpi("التفاعل الشهري", "+35%")],
            },
        ],
        "quick_wins": ["ظبط البايو", "ثبّت 3 بوستات", "فعّل الرد السريع على الرسايل", "صوّر المنتج بإضاءة طبيعية", "اطلب 5 تقييمات من عملاءك"],
        "kpis": [{"name": "الرسايل", "target": "30 في الشهر (هدف مبدئي)", "why": "أقرب حاجة للبيع"}],
        "risks": [{"risk": "قلة المحتوى المصوّر", "mitigation": "جلسة تصوير قصيرة بالموبايل كل أسبوعين"}],
        "competitors": [{"name": "منافس مباشر", "their_strength": "متابعين أكتر", "our_angle": "شفافية السعر وسرعة التجاوب"}],
    }


def _topic_visual_query(topic: str, vertical: str) -> str:
    t = (topic or "").lower()
    if any(w in t for w in ("قهوة", "كافيه", "كرواسون", "مشروب", "مخبوز")) or vertical == "restaurants":
        return "specialty coffee croissant cafe table"
    if any(w in t for w in ("عربية", "سيار", "موتور")) or vertical == "cars":
        return "modern car showroom inspection"
    if any(w in t for w in ("عيادة", "بشرة", "أسنان", "تجميل")) or vertical == "clinics":
        return "modern beauty clinic care"
    if any(w in t for w in ("شقة", "عقار", "فيلا")) or vertical == "real_estate":
        return "modern apartment living room"
    return "modern lifestyle product daylight"


def reel_script(topic: str = "", brand_name: str = "", vertical: str = "", dialect: str = "egyptian") -> dict:
    name = _brand_label(brand_name)
    subject = (topic or "").strip() or f"أقوى تجربة من {name}"
    pq = _topic_visual_query(subject, vertical)
    is_cars = vertical == "cars" or any(w in subject for w in ("عربية", "سيار"))
    if is_cars:
        return {
            "scenes": [
                {"text": "بتدور على عربية مضمونة؟", "sub": "", "voice": "بتدور على عربية مستعملة وخايف من العيوب؟", "photo_query": pq, "visual_prompt": pq},
                {"text": "فحص شامل وموثق", "sub": "تقرير مكتوب لكل عربية", "voice": "كل عربية عندنا بتعدي فحص كامل وبتاخد تقريرها مكتوب", "photo_query": "car inspection mechanic", "visual_prompt": "mechanic inspecting a car"},
                {"text": "ضمان وشفافية", "sub": "", "voice": "ومعاها ضمان واضح وتفاصيل سعر معلنة من الأول", "photo_query": "happy customer car keys", "visual_prompt": "customer receiving car keys"},
            ],
            "outro_voice": "كلمنا على الواتساب النهارده",
            "title": subject[:60],
            "caption": f"{subject}\nفحص كامل وضمان مكتوب. كلمنا على الواتساب.",
            "hashtags": ["#سيارات", "#ضمان"],
            "cta": "كلمنا واتساب",
        }
    return {
        "scenes": [
            {"text": subject[:48], "sub": f"من {name}", "voice": f"لو بتدور على {subject}، الفيديو ده ليك." if dialect != "saudi" else f"إذا تبحث عن {subject}، المقطع هذا لك.", "photo_query": pq, "visual_prompt": pq},
            {"text": "جودة تبان من الأول", "sub": "تفاصيل مظبوطة يومياً", "voice": "بنهتم بكل تفصيلة صغيرة عشان يوصلك أحلى جودة في أسرع وقت.", "photo_query": pq, "visual_prompt": f"{pq} close up"},
            {"text": "جرّبها النهارده", "sub": f"متاح دلوقتي في {name}", "voice": "ابعثلنا رسالة أو زورنا النهارده واستمتع بالتجربة.", "photo_query": pq, "visual_prompt": f"{pq} lifestyle"},
        ],
        "outro_voice": "كلمنا على الواتساب النهارده",
        "title": subject[:60],
        "caption": f"{subject}\nجودة ثابتة وتفاصيل تفرق مع {name}. ابعتلنا رسالة دلوقتي.",
        "hashtags": _default_tags("EG", vertical),
        "cta": "كلمنا واتساب",
    }


def talk_script(topic: str = "", brand_name: str = "", vertical: str = "", dialect: str = "egyptian") -> dict:
    name = _brand_label(brand_name)
    subject = (topic or "").strip() or f"ليه العملاء بيختاروا {name}؟"
    pq = _topic_visual_query(subject, vertical)
    is_cars = vertical == "cars" or any(w in subject for w in ("عربية", "سيار"))
    if is_cars:
        return {
            "title": subject[:60],
            "hook": "قبل ما تشتري عربية مستعملة، اسمع الكلام ده.",
            "lines": ["أول حاجة: اطلب تقرير فحص مكتوب.", "تاني حاجة: اسأل عن الضمان بالتفصيل.", "تالت حاجة: جرب العربية بنفسك."],
            "cta": "ولو عايز عربية مفحوصة ومضمونة، كلمنا على الواتساب.",
            "broll": ["car inspection", "car keys handover"],
            "caption": "3 حاجات مهمة قبل الشرا.",
            "hashtags": ["#سيارات", "#ضمان"],
        }
    return {
        "title": subject[:60],
        "hook": f"دي أسرع طريقة تختار بيها {subject} صح!" if dialect != "saudi" else f"هذه أسرع طريقة تختار فيها {subject} صح!",
        "lines": [
            f"أول حاجة: ركّز على الجودة الطازجة والتفاصيل الحقيقية مش الشكل بس.",
            f"تاني حاجة: اسأل دايماً عن وقت التجهيز والتوصيل قبل ما تطلب.",
            f"تالت حاجة: في {name} بنجمعلك الجودة والسرعة والسعر الواضح في مكان واحد.",
        ],
        "cta": f"لو عايز تجرب {subject} النهارده، ابعتلنا رسالة على الواتساب.",
        "broll": [pq, f"{pq} close up"],
        "caption": f"{subject} — نصايح سريعة من {name}.",
        "hashtags": _default_tags("EG", vertical),
    }
