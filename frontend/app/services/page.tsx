"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import PublicFooter from "@/components/PublicFooter";
import PublicNav from "@/components/PublicNav";
import ServiceCardArt from "@/components/ServiceCardArt";
import { ArrowLeftIcon, ArrowRightIcon, SparkIcon } from "@/components/UiIcons";
import { SERVICE_CARDS } from "@/lib/siteData";

export default function ServicesPage() {
  const railRef = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const [pct, setPct] = useState(15);

  function onScroll() {
    const el = railRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) return;
    const ratio = Math.min(1, Math.max(0, Math.abs(el.scrollLeft) / max));
    setPct(Math.max(15, Math.round(ratio * 100)));
  }

  function nudge(dir: number) {
    railRef.current?.scrollBy({ left: dir * 340, behavior: "smooth" });
  }

  return (
    <div className="pub-shell">
      <PublicNav />
      <main className="wrap" style={{ paddingBlock: "48px 72px", gap: 32 }}>
        <div className="anim-1" style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          <p className="eyebrow">منظومة وكلاء <bdi>Seet</bdi></p>
          <h1 className="brz-sec-title">خدماتنا</h1>
          <p className="muted" style={{ maxWidth: 560 }}>
            مرر بالماوس أو اضغط على أي كارت عشان تقلبه وتكتشف مخرجات كل وكيل داخل <bdi>Seet</bdi>.
          </p>
        </div>

        {/* Horizontal White Flip-Cards Carousel with 9 unique expressive artworks */}
        <div ref={railRef} className="brz-srv-carousel anim-2" onScroll={onScroll}>
          {SERVICE_CARDS.map((s) => (
            <div
              key={s.id}
              className={`brz-flip-card ${flipped[s.id] ? "flipped" : ""}`}
              onClick={() => setFlipped((prev) => ({ ...prev, [s.id]: !prev[s.id] }))}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setFlipped((prev) => ({ ...prev, [s.id]: !prev[s.id] }));
                }
              }}
              aria-label={`${s.title} - اضغط لعرض التفاصيل`}
            >
              <div className="brz-flip-inner">
                <div className="brz-flip-face brz-flip-front">
                  <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                    <h3>{s.title}</h3>
                    <span className="small" dir="ltr" style={{ color: "#635766", fontFamily: "var(--f-latin)", fontWeight: 600 }}>
                      {s.en}
                    </span>
                  </div>
                  <ServiceCardArt id={s.id} alt={s.title} />
                  <span className="small" style={{ color: "#635766", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 5 }}>
                    {s.isNew && <SparkIcon size={13} />}
                    <span>{s.isNew ? "وكيل جديد · اقلب الكارت" : "اقلب الكارت للتفاصيل"}</span>
                  </span>
                </div>

                <div className="brz-flip-face brz-flip-back">
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <span className="tag gold">{s.phase}</span>
                    <span className="small muted" dir="ltr" style={{ fontFamily: "var(--f-latin)", fontWeight: 700 }}>{s.num}</span>
                  </div>
                  <h3 style={{ fontSize: 21 }}>{s.title}</h3>
                  <p className="small" style={{ color: "rgba(241,241,241,0.88)" }}>{s.details}</p>
                  <ul>
                    {s.deliverables.map((d) => <li key={d}>{d}</li>)}
                  </ul>
                  <div className="spacer" />
                  <Link className="btn primary sm" href="/register" onClick={(e) => e.stopPropagation()}>
                    <span>جرّب الوكيل ده</span>
                    <ArrowLeftIcon size={14} />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Scroll Progress Bar */}
        <div className="anim-3" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
          <div className="row" style={{ gap: 12 }}>
            <button type="button" className="btn sm" onClick={() => nudge(1)} aria-label="السابق"><ArrowRightIcon size={15} /></button>
            <span className="small muted" dir="ltr" style={{ fontFamily: "var(--f-latin)", letterSpacing: 2, fontWeight: 600 }}>
              SCROLL TO EXPLORE · {pct}%
            </span>
            <button type="button" className="btn sm" onClick={() => nudge(-1)} aria-label="التالي"><ArrowLeftIcon size={15} /></button>
          </div>
          <div className="bar" style={{ width: 240, height: 5 }}>
            <i style={{ width: `${pct}%`, background: "var(--brand-grad)" }} />
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
