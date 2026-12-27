"""The Seet multi-agent roster: 1 Coordinator + 10 Specialist Agents across 3 phases."""

COORDINATOR = {
    "id": "coordinator",
    "name": "المنسّق",
    "en": "Coordinator",
    "role": "يفهم طلبك بالعربي، ويوزّع الشغل على الوكلاء، ويحترم ميزانية كل عميل.",
    "badge": "قلب المنصة",
}

SPECIALISTS = [
    # Phase 1: Understanding (الفهم)
    {"id": "discovery", "phase": "understanding", "phase_label": "الفهم", "name": "الدراسة", "en": "Discovery Agent",
     "desc": "27 سؤال زي الوكالات، وقراءة موقع العميل، و4 أسئلة متابعة مخصوصة لمجاله.", "route": "discovery", "is_new": False},
    {"id": "strategy", "phase": "understanding", "phase_label": "الفهم", "name": "الاستراتيجية", "en": "Strategy Agent",
     "desc": "خطة 3 شهور (90 يوم) بـ SWOT وأهداف محسوبة من أرقام العميل نفسه ومعاها PDF.", "route": "strategy", "is_new": False},
    {"id": "identity", "phase": "understanding", "phase_label": "الفهم", "name": "الهوية", "en": "Brand DNA Agent",
     "desc": "أسماء ولوجوهات وألوان وخطوط ونبرة كلام، مرسومة بالكود بخط عربي سليم.", "route": "", "is_new": False},
    # Phase 2: Production (الإنتاج)
    {"id": "content", "phase": "production", "phase_label": "الإنتاج", "name": "المحتوى", "en": "Content Agent",
     "desc": "خطة الشهر والبوستات وتصميمها بـ 6 قوالب احترافية مع المناسبات المحلية.", "route": "content", "is_new": False},
    {"id": "reels", "phase": "production", "phase_label": "الإنتاج", "name": "الريلز", "en": "Reels Studio Agent",
     "desc": "سكريبت وصوت مصري أو سعودي ومونتاج جاهز لـ Reels أو شاشة تلقين للتصوير.", "route": "studio", "is_new": False},
    {"id": "trends", "phase": "production", "phase_label": "الإنتاج", "name": "التريند", "en": "Trend Radar Agent",
     "desc": "تريندات مصر والخليج مرتين يومياً، بتتحول لأفكار بوستات ليها ميعاد انتهاء.", "route": "trends", "is_new": True},
    # Phase 3: Execution & Measurement (التنفيذ والقياس)
    {"id": "quality", "phase": "execution", "phase_label": "التنفيذ والقياس", "name": "حارس الجودة", "en": "Quality Guard Agent",
     "desc": "يراجع اللهجة والادعاءات والأرقام والحقوق قبل موافقتك على أي بوست.", "route": "content", "is_new": True},
    {"id": "publish", "phase": "execution", "phase_label": "التنفيذ والقياس", "name": "النشر", "en": "Publishing Agent",
     "desc": "يجدول وينشر على فيسبوك وإنستجرام بتوقيت البراند من غير ما حاجة تتنشر بدون موافقتك.", "route": "publish", "is_new": False},
    {"id": "ads", "phase": "execution", "phase_label": "التنفيذ والقياس", "name": "الإعلانات", "en": "Paid Ads Agent",
     "desc": "تخطيط الجمهور والميزانية ونصوص الإعلانات، والحملات بتتعمل موقوفة (PAUSED) لحد موافقتك.", "route": "ads", "is_new": False},
    {"id": "analytics", "phase": "execution", "phase_label": "التنفيذ والقياس", "name": "التحليل", "en": "Monthly Report Agent",
     "desc": "تقرير شهري بالأرقام مقابل أهداف الاستراتيجية، ونتايجه بترجع تحدّث الاستراتيجية.", "route": "reports", "is_new": True},
]
