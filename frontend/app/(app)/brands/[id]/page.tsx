"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import BriefForm from "@/components/BriefForm";
import { useBrand } from "@/components/BrandFrame";
import { CheckIcon, CopyIcon, SparkIcon } from "@/components/UiIcons";
import { api, waitJob } from "@/lib/api";
import {
  bestWcag,
  buildBrochureHtml,
  buildEmailSignatureHtml,
  buildGuidelinesText,
  buildLandingPageHtml,
  buildLogoSvg,
  computeBrandScore,
  downloadText,
  drawBusinessCard,
  hexToCmyk,
  hexToHsl,
  hexToRgb,
  tintRamp,
} from "@/lib/brandKit";
import { FONTS_AR, ICON_LABELS, ICONS } from "@/lib/catalog";
import { downloadCanvas, drawLogo, nameOf, palette } from "@/lib/render";
import type { Brand, Brief, Dna, Job } from "@/lib/types";

const LOGO_LABELS = ["نسخة فاتحة", "نسخة داكنة", "نسخة شفافة (SVG)"];

function Logo({ dna, variant }: { dna: Dna; variant: 0 | 1 | 2 }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (ref.current) drawLogo(ref.current, dna, variant); }, [dna, variant]);
  const baseName = `${nameOf(dna).en || "logo"}-${variant + 1}`;
  return (
    <div className="card">
      <canvas ref={ref} width={800} height={520} aria-label={`شعار ${nameOf(dna).ar}، ${LOGO_LABELS[variant]}`} />
      <div className="row" style={{ gap: 6, justifyContent: "space-between" }}>
        <span className="small muted">{LOGO_LABELS[variant]}</span>
        <div className="row" style={{ gap: 6 }}>
          <button
            className="btn sm outline-brand"
            type="button"
            onClick={() => downloadText(buildLogoSvg(dna, variant), `${baseName}.svg`, "image/svg+xml;charset=utf-8")}
          >
            SVG فكتور
          </button>
          <button
            className="btn sm"
            type="button"
            onClick={() => ref.current && downloadCanvas(ref.current, `${baseName}.png`)}
          >
            PNG
          </button>
        </div>
      </div>
    </div>
  );
}

function BusinessCardCanvas({
  dna,
  side,
  info,
}: {
  dna: Dna;
  side: 0 | 1;
  info: { owner: string; role: string; phone: string; email: string; website: string };
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawBusinessCard(ref.current, dna, side, info);
  }, [dna, side, info]);
  return (
    <div className="card">
      <canvas ref={ref} width={1050} height={600} aria-label={side === 0 ? "وجه بطاقة العمل الأمامي" : "وجه بطاقة العمل الخلفي"} style={{ borderRadius: 12, width: "100%", height: "auto" }} />
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="small muted">{side === 0 ? "الوجه الأمامي · 1050×600" : "الوجه الخلفي · بيانات التواصل"}</span>
        <button
          className="btn sm"
          type="button"
          onClick={() => ref.current && downloadCanvas(ref.current, `${nameOf(dna).en || "brand"}-card-${side === 0 ? "front" : "back"}.png`)}
        >
          تحميل PNG
        </button>
      </div>
    </div>
  );
}

export default function IdentityPage() {
  const { brand, setBrand } = useBrand();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [editBrief, setEditBrief] = useState(false);
  const [copiedHex, setCopiedHex] = useState("");
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [copiedSig, setCopiedSig] = useState(false);
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [typeSample, setTypeSample] = useState("جودة تبان من أول نظرة، وتجربة تستاهل تحكي عنها.");
  const [mockupMode, setMockupMode] = useState<"packaging" | "social" | "card" | "landing">("packaging");
  const [cardInfo, setCardInfo] = useState({
    owner: brand.name || "",
    role: "المؤسس والمدير العام",
    phone: "+20 100 000 0000",
    email: "hello@brand.com",
    website: "www.brand.com",
  });
  const d = brand.dna;

  useEffect(() => {
    if (brand.name && !cardInfo.owner) setCardInfo((prev) => ({ ...prev, owner: brand.name }));
  }, [brand.name, cardInfo.owner]);

  const brandScore = useMemo(() => computeBrandScore(brand), [brand]);
  const landingHtml = useMemo(() => (d ? buildLandingPageHtml(brand) : ""), [brand, d]);

  async function patch(body: Partial<Dna>) {
    try { setBrand(await api<Brand>(`/api/brands/${brand.id}/dna`, { method: "PATCH", body })); }
    catch (e: any) { setError(e.message); }
  }

  async function regenerate(brief?: Brief) {
    setBusy(true); setError("");
    try {
      if (brief) await api(`/api/brands/${brand.id}/brief`, { method: "PUT", body: brief });
      setStatus("الـ AI بيبني هوية البراند…");
      await waitJob(await api<Job>(`/api/brands/${brand.id}/generate-dna`, { method: "POST" }));
      setBrand(await api<Brand>(`/api/brands/${brand.id}`));
      setEditBrief(false);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); setStatus(""); }
  }

  async function copy(val: string, key: string) {
    try {
      await navigator.clipboard.writeText(val);
      if (key === "html") { setCopiedHtml(true); setTimeout(() => setCopiedHtml(false), 1800); }
      else if (key === "sig") { setCopiedSig(true); setTimeout(() => setCopiedSig(false), 1800); }
      else if (key === "guide") { setCopiedGuide(true); setTimeout(() => setCopiedGuide(false), 1800); }
      else { setCopiedHex(key); setTimeout(() => setCopiedHex(""), 1400); }
    } catch { setError("انسخ الكود يدوياً"); }
  }

  const controls = (
    <div className="row">
      <button className="btn sm" type="button" onClick={() => setEditBrief(!editBrief)}>{editBrief ? "إلغاء" : "عدّل وصف المشروع"}</button>
      <button className="btn sm" type="button" disabled={busy} onClick={() => regenerate()}>ولّد هوية جديدة</button>
      <button className="btn sm outline-brand" type="button" onClick={() => window.print()}>حفظ دليل الهوية PDF</button>
      {d && (
        <>
          <button
            className="btn sm outline-brand"
            type="button"
            onClick={() => copy(buildGuidelinesText(brand), "guide")}
          >
            <CopyIcon size={14} />
            <span>{copiedGuide ? "اتنسخ الدليل ✓" : "نسخ دليل الهوية"}</span>
          </button>
          <button
            className="btn sm outline-brand"
            type="button"
            onClick={() => downloadText(buildBrochureHtml(brand), `${nameOf(d).en || "brand"}-brochure.html`, "text/html;charset=utf-8")}
          >
            بروشور للطباعة (A4)
          </button>
        </>
      )}
      {status && <span className="status">{status}</span>}
      {error && <span className="status err">{error}</span>}
    </div>
  );

  if (!d || editBrief) {
    return (
      <>
        {d && controls}
        {!d && !brand.strategy && (
          <p className="note">أحسن نتيجة: <Link href={`/brands/${brand.id}/discovery`}>جاوب على أسئلة الدراسة</Link> الأول، والهوية هتتبني على الاستراتيجية. أو ولّدها على طول من الوصف.</p>
        )}
        {!d && brand.strategy && <p className="muted">لسه مفيش هوية للبراند ده. هتتبني على أساس الاستراتيجية.</p>}
        <BriefForm initial={{ ...brand.brief, vertical: brand.brief.vertical || "other" }} submitLabel="ولّد هوية البراند" busy={busy} onSubmit={regenerate} />
        {!d && (status || error) && <p className={`status ${error ? "err" : ""}`}>{error || status}</p>}
      </>
    );
  }

  const p = palette(d), n = nameOf(d);
  const total = d.pillars.reduce((a, x) => a + x.share, 0) || 1;
  const pillColors = [p.primary, p.accent, p.secondary, p.light];

  return (
    <>
      {controls}

      {/* Brand Score + Summary */}
      <section className="panel bkit-score-card">
        <div className="bkit-score-head">
          <div>
            <p className="eyebrow">مؤشر قوة البراند · Brand Score</p>
            <h2>{n.ar} <span className="muted" style={{ fontWeight: 400 }}>{n.en}</span></h2>
            <p className="muted">{d.tagline_ar}{d.tagline_en ? ` · ${d.tagline_en}` : ""}</p>
          </div>
          <div className="bkit-score-badge">
            <b dir="ltr">{brandScore.score}/100</b>
            <span className="small muted">{brandScore.score >= 80 ? "جاهز للإطلاق" : brandScore.score >= 60 ? "شبه مكتمل" : "استكمل المراحل"}</span>
          </div>
        </div>
        <div className="bkit-score-items">
          {brandScore.items.map((it) => (
            <div key={it.label} className={`bkit-score-pill ${it.ok ? "ok" : ""}`}>
              {it.ok ? <CheckIcon size={13} /> : <SparkIcon size={13} />}
              <span>{it.label}</span>
            </div>
          ))}
        </div>
        <div className="names">{d.names.map((x, i) => (
          <button key={i} type="button" className="namecard" aria-pressed={(d.chosen || 0) === i} onClick={() => patch({ chosen: i })}>
            <span className="ar">{x.ar}</span><span className="small muted">{x.en}</span><span className="small">{x.meaning}</span>
          </button>
        ))}</div>
      </section>

      {/* Logos: PNG + True SVG Vector */}
      <section className="panel">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h3>الشعار الفكتور والـ PNG</h3>
          <span className="small muted">ملفات أصلية قابلة للتكبير لأي مقاس بدون فقدان الجودة · خط {d.font_ar}</span>
        </div>
        <div className="grid3">{([0, 1, 2] as const).map((v) => <Logo key={v} dna={d} variant={v} />)}</div>
        <div className="grid2">
          <label className="f" htmlFor="icon">الأيقونة
            <select id="icon" value={d.icon} onChange={(e) => patch({ icon: e.target.value })}>
              {Object.keys(ICONS).map((k) => <option key={k} value={k}>{ICON_LABELS[k]}</option>)}
            </select>
          </label>
          <label className="f" htmlFor="font">الخط العربي
            <select id="font" value={d.font_ar} onChange={(e) => patch({ font_ar: e.target.value })}>
              {FONTS_AR.map((f) => <option key={f}>{f}</option>)}
            </select>
          </label>
        </div>
      </section>

      {/* Colors (HEX + RGB + HSL + CMYK + WCAG + Tint Ramp) & Fonts Tester */}
      <div className="grid2">
        <section className="panel">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h3>منظومة الألوان (HEX · RGB · HSL · CMYK)</h3>
            <span className="tag gold" dir="ltr">60-30-10 Rule</span>
          </div>
          <div className="bkit-swatches">
            {d.palette.map((x, i) => {
              const rgb = hexToRgb(x.hex);
              const hsl = hexToHsl(x.hex);
              const cmyk = hexToCmyk(x.hex);
              const wcag = bestWcag(x.hex);
              return (
                <div key={x.role + i} className="bkit-sw-row">
                  <label className="bkit-sw-dot" style={{ background: x.hex }} title={`غيّر لون ${x.name}`}>
                    <input
                      type="color"
                      value={x.hex}
                      aria-label={`غيّر اللون ${x.name}`}
                      onChange={(e) => patch({ palette: d.palette.map((c, j) => (j === i ? { ...c, hex: e.target.value } : c)) })}
                    />
                  </label>
                  <div className="bkit-sw-info">
                    <div className="row" style={{ gap: 8, justifyContent: "space-between" }}>
                      <b>{x.name || x.role}</b>
                      <span className={`tag ${wcag.grade === "AAA" ? "ok" : "gold"}`} dir="ltr">
                        WCAG {wcag.grade} · {wcag.ratio}:1
                      </span>
                    </div>
                    <div className="bkit-codes" dir="ltr">
                      <button type="button" className="bkit-code-btn" onClick={() => copy(x.hex, x.hex + i)}>
                        {copiedHex === x.hex + i ? "Copied ✓" : x.hex.toUpperCase()}
                      </button>
                      <span>RGB {rgb.r},{rgb.g},{rgb.b}</span>
                      <span>HSL {hsl.h}°,{hsl.s}%,{hsl.l}%</span>
                      <span>CMYK {cmyk.c}/{cmyk.m}/{cmyk.y}/{cmyk.k}</span>
                    </div>
                    <div className="bkit-ramp" aria-hidden="true">
                      {tintRamp(x.hex).map((bg, idx) => <span key={idx} style={{ background: bg }} />)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        <section className="panel">
          <h3>الخطوط ومختبر الكتابة الحي</h3>
          <p style={{ fontFamily: `'${d.font_ar}', serif`, fontSize: 32, lineHeight: 1.4 }}>{typeSample || n.ar}</p>
          <p style={{ fontFamily: `'${d.font_en}', serif`, fontSize: 22 }} dir="ltr">{n.en} — {d.tagline_en}</p>
          <label className="f">جرّب أي جملة بخط براندك ({d.font_ar})
            <input type="text" value={typeSample} onChange={(e) => setTypeSample(e.target.value)} placeholder="اكتب جملة للتجربة..." />
          </label>
          <p className="small muted">العناوين: {d.font_ar} · الإنجليزي: {d.font_en} · النص: IBM Plex Sans Arabic</p>
        </section>
      </div>

      {/* 4-Mode Brand Mockup Gallery */}
      <section className="panel">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <p className="eyebrow">معرض الموك أبس · Gallery Mockups</p>
            <h3>شوف براندك مطبّق على أرض الواقع</h3>
          </div>
          <div className="row" style={{ gap: 6 }} role="group" aria-label="اختر نوع الموك أب">
            {([
              ["packaging", "تغليف وعبوة"],
              ["social", "بوست إنستجرام"],
              ["card", "بطاقة عمل"],
              ["landing", "صفحة هبوط"],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="chip"
                aria-pressed={mockupMode === key}
                onClick={() => setMockupMode(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mkp-stage" style={{ ["--mkp-p" as any]: p.primary, ["--mkp-s" as any]: p.secondary, ["--mkp-a" as any]: p.accent, ["--mkp-d" as any]: p.dark, ["--mkp-l" as any]: p.light }}>
          {mockupMode === "packaging" && (
            <div className="mkp-box">
              <span className="mkp-box-badge" dir="ltr">ORIGINAL · EDITION</span>
              <div className="mkp-box-icon">
                <svg width="46" height="46" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d={ICONS[d.icon] || ICONS.spark} />
                </svg>
              </div>
              <b style={{ fontFamily: `'${d.font_ar}', sans-serif` }}>{n.ar}</b>
              <span>{d.tagline_ar}</span>
            </div>
          )}
          {mockupMode === "social" && (
            <div className="mkp-ig">
              <div className="mkp-ig-head">
                <span className="mkp-ig-av">{n.ar.slice(0, 1)}</span>
                <div><b>{n.ar}</b><small dir="ltr">@{(n.en || "brand").toLowerCase().replace(/\s+/g, "")}</small></div>
              </div>
              <div className="mkp-ig-art">
                <b style={{ fontFamily: `'${d.font_ar}', sans-serif` }}>{d.tagline_ar || n.ar}</b>
                <span>{d.positioning}</span>
              </div>
              <div className="mkp-ig-foot">
                <b>{n.ar}</b> {d.tagline_ar}
              </div>
            </div>
          )}
          {mockupMode === "card" && (
            <div className="mkp-cards">
              <div className="mkp-biz front">
                <svg width="34" height="34" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d={ICONS[d.icon] || ICONS.spark} />
                </svg>
                <b style={{ fontFamily: `'${d.font_ar}', sans-serif` }}>{n.ar}</b>
                <small>{d.tagline_ar}</small>
              </div>
              <div className="mkp-biz back">
                <b style={{ fontFamily: `'${d.font_ar}', sans-serif` }}>{cardInfo.owner || n.ar}</b>
                <small>{cardInfo.role}</small>
                <div dir="ltr" className="mkp-biz-meta">
                  <span>{cardInfo.phone}</span>
                  <span>{cardInfo.email}</span>
                  <span>{cardInfo.website}</span>
                </div>
              </div>
            </div>
          )}
          {mockupMode === "landing" && (
            <div className="mkp-web">
              <div className="mkp-web-bar"><i /><i /><i /><span dir="ltr">https://{cardInfo.website.replace(/^https?:\/\//, "") || "brand.com"}</span></div>
              <div className="mkp-web-hero">
                <span className="mkp-web-pill">{n.en || n.ar}</span>
                <b style={{ fontFamily: `'${d.font_ar}', sans-serif` }}>{d.tagline_ar || n.ar}</b>
                <p>{d.positioning}</p>
                <span className="mkp-web-cta">ابدأ تجربتك الآن</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Double-Sided Business Card Generator */}
      <section className="panel">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <p className="eyebrow">أصول الطباعة · Print Kit</p>
            <h3>بطاقة عمل مزدوجة الوجهين (جاهزة للمطبعة)</h3>
          </div>
        </div>
        <div className="grid3">
          <label className="f">الاسم على الكارت<input type="text" value={cardInfo.owner} onChange={(e) => setCardInfo({ ...cardInfo, owner: e.target.value })} /></label>
          <label className="f">المسمى الوظيفي<input type="text" value={cardInfo.role} onChange={(e) => setCardInfo({ ...cardInfo, role: e.target.value })} /></label>
          <label className="f">رقم الموبايل<input type="text" dir="ltr" value={cardInfo.phone} onChange={(e) => setCardInfo({ ...cardInfo, phone: e.target.value })} /></label>
          <label className="f">البريد الإلكتروني<input type="text" dir="ltr" value={cardInfo.email} onChange={(e) => setCardInfo({ ...cardInfo, email: e.target.value })} /></label>
          <label className="f">الموقع الإلكتروني<input type="text" dir="ltr" value={cardInfo.website} onChange={(e) => setCardInfo({ ...cardInfo, website: e.target.value })} /></label>
        </div>
        <div className="grid2">
          <BusinessCardCanvas dna={d} side={0} info={cardInfo} />
          <BusinessCardCanvas dna={d} side={1} info={cardInfo} />
        </div>
        <div className="bkit-sw-row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          <div>
            <b>توقيع الإيميل الاحترافي (HTML — Gmail / Outlook)</b>
            <p className="small muted">انسخ الكود والزقه مباشرة في إعدادات توقيع الإيميل بتاعك.</p>
          </div>
          <button
            className="btn sm outline-brand"
            type="button"
            onClick={() => copy(buildEmailSignatureHtml(d, cardInfo), "sig")}
          >
            <CopyIcon size={14} />
            <span>{copiedSig ? "اتنسخ التوقيع ✓" : "نسخ كود التوقيع HTML"}</span>
          </button>
        </div>
      </section>

      {/* Landing Page HTML/CSS Export */}
      <section className="panel">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <p className="eyebrow">صفحة الهبوط التعريفية · HTML / CSS</p>
            <h3>كود صفحة هبوط كاملة متجاوبة جاهزة للرفع</h3>
            <p className="small muted">مبنية بألوان براندك وخطوطه العربية وقيمته المضافة مع زر واتساب مباشر.</p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm" type="button" onClick={() => setShowPreview(!showPreview)}>
              {showPreview ? "إخفاء المعاينة" : "معاينة حية"}
            </button>
            <button className="btn sm outline-brand" type="button" onClick={() => copy(landingHtml, "html")}>
              <CopyIcon size={14} />
              <span>{copiedHtml ? "اتنسخ الكود ✓" : "نسخ الكود"}</span>
            </button>
            <button
              className="btn sm primary"
              type="button"
              onClick={() => downloadText(landingHtml, `${nameOf(d).en || "brand"}-landing.html`, "text/html;charset=utf-8")}
            >
              تحميل HTML
            </button>
          </div>
        </div>
        {showPreview && (
          <iframe
            title={`معاينة صفحة هبوط ${n.ar}`}
            srcDoc={landingHtml}
            sandbox=""
            className="bkit-lp-frame"
          />
        )}
      </section>

      {/* Voice & Pillars */}
      <div className="grid2">
        <section className="panel"><h3>الشخصية والنبرة</h3>
          <div className="row">{d.personality.map((x) => <span key={x} className="tag gold">{x}</span>)}</div>
          <p>{d.tone}</p>
          <div className="grid2">
            <div><p className="small muted">اعمل</p><ul className="clean">{d.voice_do.map((x) => <li key={x}>{x}</li>)}</ul></div>
            <div><p className="small muted">ما تعملش</p><ul className="clean">{d.voice_dont.map((x) => <li key={x}>{x}</li>)}</ul></div>
          </div>
        </section>
        <section className="panel"><h3>الجمهور ومحاور المحتوى</h3>
          <p><span className="muted small">التموضع: </span>{d.positioning}</p>
          <p><span className="muted small">الجمهور: </span>{d.audience}</p>
          <div className="bar" aria-hidden>{d.pillars.map((x, i) => <i key={x.name} style={{ width: `${(x.share / total) * 100}%`, background: pillColors[i % 4] }} />)}</div>
          <ul className="clean small">{d.pillars.map((x) => <li key={x.name}>{x.name}: {Math.round((x.share / total) * 100)}٪</li>)}</ul>
        </section>
      </div>
      <div className="row"><Link className="btn primary" href={`/brands/${brand.id}/content`}>كمّل لخطة المحتوى</Link></div>
    </>
  );
}
