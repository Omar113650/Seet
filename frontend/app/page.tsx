"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import BrancherzArt from "@/components/BrancherzArt";
import { GrowCtaFooter } from "@/components/PublicFooter";
import PublicNav from "@/components/PublicNav";
import Reveal from "@/components/Reveal";
import ServiceCardArt from "@/components/ServiceCardArt";
import { ArrowLeftIcon, CheckIcon } from "@/components/UiIcons";
import { getToken } from "@/lib/api";
import { CURRENCY, PLANS, type Market } from "@/lib/plans";
import { HOW_STEPS } from "@/lib/siteData";

const IMPACT_STATS = [
  { val: "دقيقتين", lbl: "لتوليد الهوية والخطوات الأولى" },
  { val: "10 + 1", lbl: "وكيل تسويق متخصص ومنسّق" },
  { val: "17+ أصل", lbl: "جاهز للطباعة والسوشيال" },
  { val: "100%", lbl: "موافقتك قبل أي نشر أو إعلان" },
];

const SHOWCASE_ROWS: {
  id: string;
  num: string;
  eyebrow: string;
  title: string;
  desc: string;
  pills: string[];
  cta: string;
  href: string;
  reverse?: boolean;
}[] = [
  {
    id: "strategy",
    num: "01",
    eyebrow: "الفهم والتخطيط",
    title: "دراسة مشروع وخطة 90 يوم من أرقامك إنت",
    desc: "نقرأ موقعك ونسألك أسئلة الوكالات، ونطلعلك خطة 3 شهور فيها SWOT وشخصية العميل وأهداف واقعية مع ملف PDF جاهز.",
    pills: ["تحليل SWOT", "شخصية العميل", "PDF جاهز"],
    cta: "ابدأ دراسة مشروعك",
    href: "/register",
  },
  {
    id: "identity",
    num: "02",
    eyebrow: "الشعار والهوية",
    title: "لوجو وهوية بصرية بخطوط عربية سليمة مش مقطّعة",
    desc: "3 شعارات عالية الدقة ولوحة ألوان معتمدة ونبرة كلام موحّدة تحفظ شخصية براندك في كل بوست وريل.",
    pills: ["3 شعارات PNG", "ألوان HEX", "خطوط عربية أصلية"],
    cta: "صمّم هويتك",
    href: "/register",
    reverse: true,
  },
  {
    id: "reels",
    num: "03",
    eyebrow: "المحتوى والريلز",
    title: "محتوى الشهر وريلز بصوت مصري وسعودي جاهز للنشر",
    desc: "كالندر 30 يوم بـ 6 قوالب احترافية، وفيديوهات 9:16 بمونتاج وتعليق صوتي عربي أو شاشة تلقين لو هتصوّر بنفسك.",
    pills: ["30 يوم محتوى", "MP4 · 9:16", "شاشة تلقين"],
    cta: "شوف الاستوديو",
    href: "/services",
  },
  {
    id: "trends",
    num: "04",
    eyebrow: "التريند والنشر والقياس",
    title: "رادار تريند + حارس جودة + إعلانات موقوفة بموافقتك",
    desc: "نرصد تريندات مصر والخليج يومياً، ونراجع اللهجة والحقوق قبل اعتمادك، وننشر ونقيس النتايج في تقرير شهري يطوّر خطتك.",
    pills: ["رادار تريند", "حارس جودة", "حملات PAUSED"],
    cta: "استكشف كل الوكلاء",
    href: "/services",
    reverse: true,
  },
];

const AUDIENCES = [
  {
    tag: "أصحاب المشاريع · SMBs",
    title: "الشركات الناشئة والمشاريع الصغيرة",
    desc: "تسويق بمستوى وكالة من الدراسة للريلز والنشر — وإنت تراجع وتوافق بس.",
    points: ["وفر أكتر من 70% من تكلفة الوكالة", "ملكية تجارية كاملة لكل الأصول"],
    cta: "ابدأ مجاناً",
    href: "/register",
    accent: "mulberry" as const,
  },
  {
    tag: "فريلانسرز ووكالات · 5+ براندات",
    title: "الفريلانسرز والوكالات الصغيرة",
    desc: "مساحة معزولة لكل عميل بتكلفتها وتقريرها، تسلّم شغل أسرع وتمسك عملاء أكتر.",
    points: ["رادار تريند وحارس جودة لكل براند", "تتبع هامش الربح وتكلفة الـ AI"],
    cta: "باقة المحترف",
    href: "/#pricing",
    accent: "mint" as const,
  },
];

const TRUSTED_SECTORS = [
  "معارض السيارات",
  "مطاعم وكافيهات",
  "عيادات وتجميل",
  "عقارات ومطورين",
  "متاجر إلكترونية",
  "صناع المحتوى",
  "حاضنات الأعمال",
  "وكالات التسويق",
];

const FAQ: [string, string][] = [
  ["محتاج أعرف تسويق عشان أستخدم Seet؟", "لأ. جاوب أسئلة بسيطة عن مشروعك وفريق الوكلاء بيبني الخطة والهوية والمحتوى — وإنت توافق بس."],
  ["بيكتب بالمصري والسعودي وبخط عربي سليم؟", "أيوه. مصري أو سعودي أو فصحى مبسطة، وكل التصميمات والريلز بخطوط عربية أصلية مش مقطّعة."],
  ["هينشر أو يصرف إعلانات من غير موافقتي؟", "مستحيل. مفيش نشر غير بعد اعتمادك، وأي حملة إعلانية بتتعمل موقوفة (PAUSED) لحد ما تشغّلها بنفسك."],
];

export default function Landing() {
  const [authed, setAuthed] = useState(false);
  const [market, setMarket] = useState<Market>("EG");

  useEffect(() => {
    setAuthed(!!getToken());
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz === "Asia/Riyadh") setMarket("SA");
      else if (tz === "Asia/Dubai") setMarket("AE");
    } catch {}
  }, []);

  const start = authed ? "/brands" : "/register";

  return (
    <div className="pub-shell">
      <PublicNav />

      {/* 1. Brancherz Minimal Luxury Hero × Seet Core Promise */}
      <section className="wrap brz-hero">
        <div className="brz-hero-deco-sq" aria-hidden="true" />
        <div className="brz-hero-deco-orb" aria-hidden="true" />

        <div className="brz-hero-copy">
          <div className="brz-hala-stack anim-1">
            <span className="brz-hala-ar">
              هلا<span className="dot1">.</span><span className="dot2">.</span>
            </span>
            <span className="brz-hala-en" dir="ltr">
              Hala<span>!</span>
            </span>
          </div>

          <h1 className="brz-hero-kicker anim-2">
            خلّي الناس تتكلم عن مشروعك.
          </h1>

          <p className="brz-hero-p1 anim-2">
            <b>صيت</b> (<bdi><b>Seet</b></bdi>) فريق تسويقك بالعربي: دراسة مشروع، هوية، محتوى شهري، ريلز، ونشر — وإنت توافق قبل أي حاجة ما تنزل.
          </p>

          <div className="brz-hero-btns anim-3">
            <Link className="btn primary lg" href={start}>
              {authed ? "ادخل لوحة التحكم" : "ابدأ الآن مجاناً"}
            </Link>
            <Link className="btn white lg" href="#kit">
              <span>شوف بنعمل إيه</span>
              <ArrowLeftIcon size={16} />
            </Link>
          </div>

          <div className="brz-trust-strip anim-4">
            <span><CheckIcon size={14} /> بدون بطاقة ائتمان</span>
            <span><CheckIcon size={14} /> خطوط عربية سليمة</span>
            <span><CheckIcon size={14} /> موافقتك قبل النشر</span>
          </div>
        </div>

        <div className="brz-hero-visual anim-art">
          <BrancherzArt
            name="hero-falcon"
            alt="Seet - فريق التسويق بالذكاء الاصطناعي"
            className="brz-hero-art"
          />
        </div>
      </section>

      {/* 2. Compact 4-Stat Impact Strip */}
      <Reveal>
        <section className="wrap seet-stats" aria-label="أرقام صيت">
          {IMPACT_STATS.map((s) => (
            <div key={s.val} className="seet-stat-card">
              <span className="seet-stat-val">{s.val}</span>
              <span className="seet-stat-lbl">{s.lbl}</span>
            </div>
          ))}
        </section>
      </Reveal>

      {/* 3. Sticky Stacking Cards Showcase (smooth scroll overlap like seet-peach!) */}
      <section className="wrap pub-section stack-section" id="kit" style={{ borderTop: 0 }}>
        <Reveal>
          <div className="zig-head">
            <p className="eyebrow">بنعمل إيه</p>
            <h2>رحلة براندك كاملة، بشكل أبسط مما تتخيل</h2>
          </div>
        </Reveal>

        <div className="stack-deck">
          {SHOWCASE_ROWS.map((row, idx) => (
            <article
              key={row.id}
              className={`stack-card stack-tone-${idx + 1}`}
              style={{ top: `${92 + idx * 22}px`, zIndex: idx + 1 }}
            >
              <div className="stack-copy">
                <div className="row" style={{ gap: 10 }}>
                  <span className="stack-num" dir="ltr">{row.num}</span>
                  <span className="stack-kicker">{row.eyebrow}</span>
                </div>
                <h3>{row.title}</h3>
                <p>{row.desc}</p>
                <div className="stack-pills">
                  {row.pills.map((p) => (
                    <span key={p} className="stack-pill">{p}</span>
                  ))}
                </div>
                <div style={{ marginTop: 6 }}>
                  <Link className="stack-cta" href={row.href}>
                    <span>{row.cta}</span>
                    <ArrowLeftIcon size={15} />
                  </Link>
                </div>
              </div>

              <div className="stack-visual">
                <div className="stack-frame">
                  <ServiceCardArt id={row.id} alt={row.title} />
                </div>
              </div>
            </article>
          ))}
        </div>

        <Reveal>
          <div className="coord-banner" style={{ marginTop: 18 }}>
            <div style={{ maxWidth: 640 }}>
              <span className="tag gold">المنسّق · 10 وكلاء بأمر واحد</span>
              <h3 style={{ marginTop: 8, fontSize: 20 }}>
                اكتب بالعربي: «جهّزلي أسبوع وانشر كل يوم» أو «ارصد تريندات النهارده»
              </h3>
            </div>
            <div className="row" style={{ gap: 10 }}>
              <Link className="btn primary" href={start}>جرّب المنسّق</Link>
              <Link className="btn sm" href="/services">الـ 9 خدمات ←</Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 4. Signature Wavy Road Timeline ("طريقتنا") */}
      <section className="wrap pub-section" id="how">
        <Reveal>
          <div className="how-band">
            <div className="pub-sec-head how-head">
              <div>
                <p className="eyebrow">طريقتنا</p>
                <h2>4 خطوات وتبدأ تنشر</h2>
                <p className="muted" style={{ marginTop: 6 }}>نسمعك… نفهم مشروعك… نجهّز… نقيس ونحسّن.</p>
              </div>
              <Link className="btn primary sm" href={start}>ابدأ الآن</Link>
            </div>

            <div className="how-road">
              <svg
                className="how-road-svg"
                viewBox="0 0 1120 120"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="seet-road-grad" x1="100%" y1="0%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#C109D9" />
                    <stop offset="60%" stopColor="#E45AF5" />
                    <stop offset="100%" stopColor="#BC6ECC" />
                  </linearGradient>
                  <filter id="seet-road-glow" x="-10%" y="-40%" width="120%" height="180%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                {/* Continuing dashed trail toward Step 4 and beyond */}
                <path
                  className="how-road-dashed"
                  d="M 420 50 C 310 18, 225 96, 140 72 C 95 60, 62 42, 24 56"
                  fill="none"
                  stroke="#BC6ECC"
                  strokeOpacity="0.48"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="7 10"
                />
                {/* Soft glow under the active solid road */}
                <path
                  d="M 1096 62 C 1052 38, 1020 44, 980 56 C 890 84, 790 88, 700 62 C 610 34, 510 18, 420 50"
                  fill="none"
                  stroke="#C109D9"
                  strokeOpacity="0.32"
                  strokeWidth="7"
                  strokeLinecap="round"
                  filter="url(#seet-road-glow)"
                />
                {/* Solid wavy road from right (1) through (2) to (3) */}
                <path
                  className="how-road-solid"
                  d="M 1096 62 C 1052 38, 1020 44, 980 56 C 890 84, 790 88, 700 62 C 610 34, 510 18, 420 50"
                  fill="none"
                  stroke="url(#seet-road-grad)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </svg>

              <div className="how-timeline">
                {HOW_STEPS.map((st, idx) => {
                  const arDigits = ["١", "٢", "٣", "٤"];
                  return (
                    <div
                      key={st.num}
                      className={`how-step ${st.highlight ? "hi" : ""}`}
                      style={{ transitionDelay: `${idx * 70}ms` }}
                    >
                      <div className="how-marker">
                        <span className="how-marker-shadow" aria-hidden="true" />
                        <span className="how-num">{arDigits[idx] || st.num}</span>
                      </div>
                      <h3>{st.title}</h3>
                      <p>{st.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 5. Compact Audience Split + Sectors Strip */}
      <section className="wrap pub-section" id="who">
        <Reveal>
          <div className="pub-sec-head">
            <div>
              <p className="eyebrow">صيت معمولة لمين؟</p>
              <h2>لمشروعك أو لكل عملائك</h2>
            </div>
            <Link className="btn outline-brand sm" href="/about">عن صيت ←</Link>
          </div>
        </Reveal>

        <div className="who-grid">
          {AUDIENCES.map((p, idx) => (
            <Reveal key={p.title} delay={idx * 70}>
              <article className={`who-card ${p.accent}`} style={{ height: "100%" }}>
                <span className={`tag ${p.accent === "mint" ? "ok" : "gold"}`} style={{ alignSelf: "flex-start" }}>{p.tag}</span>
                <h3>{p.title}</h3>
                <p className="muted" style={{ fontSize: 15 }}>{p.desc}</p>
                <ul className="who-points">
                  {p.points.map((pt) => (
                    <li key={pt}><CheckIcon size={15} /><span>{pt}</span></li>
                  ))}
                </ul>
                <div className="spacer" />
                <div>
                  <Link className={`btn sm ${p.accent === "mulberry" ? "primary" : "outline-brand"}`} href={p.href}>
                    <span>{p.cta}</span>
                    <ArrowLeftIcon size={14} />
                  </Link>
                </div>
              </article>
            </Reveal>
          ))}
        </div>

        <div className="sectors-inline" aria-label="القطاعات">
          {TRUSTED_SECTORS.map((s) => (
            <span key={s} className="tag">{s}</span>
          ))}
        </div>
      </section>

      {/* 6. Clean Pricing + Short FAQ */}
      <section className="wrap pub-section" id="pricing">
        <Reveal>
          <div className="pub-sec-head">
            <div>
              <p className="eyebrow">الباقات</p>
              <h2>شغل وكالة، بأقل من سعر فريلانسر</h2>
            </div>
            <div className="row" role="group" aria-label="السوق">
              {(["EG", "SA", "AE"] as Market[]).map((m) => (
                <button key={m} type="button" className="chip" aria-pressed={market === m} onClick={() => setMarket(m)}>
                  {m === "EG" ? "مصر" : m === "SA" ? "السعودية" : "الإمارات"}
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        <div className="lp-plans">
          {PLANS.map((p, idx) => (
            <Reveal key={p.id} delay={idx * 55}>
              <div className={`lp-plan ${p.featured ? "featured" : ""}`} style={{ height: "100%" }}>
                {p.featured && <span className="lp-badge">الأكثر اختياراً</span>}
                <b className="lp-plan-name">{p.name}</b>
                <p className="lp-price">
                  {p.price[market] === 0 ? (
                    <span style={{ fontFamily: "var(--f-head)", fontSize: 30, color: "var(--fg)", fontWeight: 800 }}>مجاناً</span>
                  ) : (
                    <>
                      {p.price[market].toLocaleString("en-US")} <span>{CURRENCY[market]} / شهر</span>
                    </>
                  )}
                </p>
                <p className="small muted">{p.audience}</p>
                <ul className="lp-feat">
                  {p.features.slice(0, 4).map((f) => (
                    <li key={f}><CheckIcon size={14} /><span>{f}</span></li>
                  ))}
                </ul>
                {p.extraNote && <p className="small" style={{ color: "var(--brand-text)", fontWeight: 600 }}>{p.extraNote[market]}</p>}
                <Link className={`btn ${p.featured ? "primary" : p.id === "b2b" ? "outline-brand" : "white"}`} href={p.id === "b2b" ? "/contact" : start}>
                  {p.price[market] === 0 ? "جرّب مجاناً" : p.id === "b2b" ? "تواصل معنا" : "ابدأ الآن"}
                </Link>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={60}>
          <div style={{ marginTop: 24 }}>
            <h3 style={{ marginBottom: 12, fontSize: 20 }}>أسئلة سريعة</h3>
            <div className="lp-faq">
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* 7. Conversion Footer */}
      <GrowCtaFooter />
    </div>
  );
}
