// Brand Kit generator: true SVG vector logos, HEX/RGB/CMYK/WCAG specs, Brand Score,
// printable double-sided Business Card PNGs, and standalone RTL HTML/CSS Landing Page export.
import { ICONS } from "./catalog";
import { nameOf, palette } from "./render";
import type { Brand, Dna } from "./types";

const esc = (s: string) =>
  String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const isHex = (h: string) => /^#[0-9a-f]{6}$/i.test(h || "");

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = isHex(hex) ? hex : "#000000";
  return {
    r: parseInt(h.slice(1, 3), 16),
    g: parseInt(h.slice(3, 5), 16),
    b: parseInt(h.slice(5, 7), 16),
  };
}

export function hexToCmyk(hex: string): { c: number; m: number; y: number; k: number } {
  const { r, g, b } = hexToRgb(hex);
  const rr = r / 255, gg = g / 255, bb = b / 255;
  const k = 1 - Math.max(rr, gg, bb);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  const c = Math.round(((1 - rr - k) / (1 - k)) * 100);
  const m = Math.round(((1 - gg - k) / (1 - k)) * 100);
  const y = Math.round(((1 - bb - k) / (1 - k)) * 100);
  return { c, m, y, k: Math.round(k * 100) };
}

export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const { r, g, b } = hexToRgb(hex);
  const rr = r / 255, gg = g / 255, bb = b / 255;
  const max = Math.max(rr, gg, bb), min = Math.min(rr, gg, bb);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rr) h = (gg - bb) / d + (gg < bb ? 6 : 0);
    else if (max === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

/** Generates a 5-step opacity tint ramp for any brand swatch. */
export function tintRamp(hex: string): string[] {
  const { r, g, b } = hexToRgb(hex);
  return [1, 0.78, 0.56, 0.34, 0.16].map((a) => `rgba(${r}, ${g}, ${b}, ${a})`);
}

/** Generates a copyable HTML table Email Signature (Gmail / Outlook safe). */
export function buildEmailSignatureHtml(
  dna: Dna,
  info: { owner: string; role: string; phone: string; email: string; website: string },
): string {
  const p = palette(dna);
  const n = nameOf(dna);
  return `<table dir="rtl" cellpadding="0" cellspacing="0" style="font-family:Arial,Helvetica,sans-serif;border-collapse:collapse;color:${p.dark};">
  <tr>
    <td style="padding-left:14px;border-left:4px solid ${p.primary};vertical-align:top;">
      <div style="font-size:17px;font-weight:700;color:${p.primary};line-height:1.3;">${esc(info.owner || n.ar)}</div>
      <div style="font-size:13px;color:#555;margin:2px 0 6px;">${esc(info.role || n.ar)} · ${esc(n.ar)}</div>
      <div style="font-size:12px;color:#333;direction:ltr;text-align:right;line-height:1.6;">
        ${info.phone ? `<div>${esc(info.phone)}</div>` : ""}
        ${info.email ? `<div><a href="mailto:${esc(info.email)}" style="color:${p.primary};text-decoration:none;">${esc(info.email)}</a></div>` : ""}
        ${info.website ? `<div><a href="https://${esc(info.website.replace(/^https?:\/\//, ""))}" style="color:${p.secondary};text-decoration:none;">${esc(info.website)}</a></div>` : ""}
      </div>
    </td>
  </tr>
</table>`;
}

/** Plain-text Brand Guidelines summary for quick sharing with designers/clients. */
export function buildGuidelinesText(brand: Brand): string {
  const d = brand.dna!;
  const n = nameOf(d);
  const colors = (d.palette || [])
    .map((c) => {
      const rgb = hexToRgb(c.hex);
      const cmyk = hexToCmyk(c.hex);
      return `- ${c.name || c.role}: ${c.hex.toUpperCase()} | RGB(${rgb.r},${rgb.g},${rgb.b}) | CMYK(${cmyk.c}/${cmyk.m}/${cmyk.y}/${cmyk.k})`;
    })
    .join("\n");
  return [
    `دليل هوية البراند — ${n.ar} (${n.en})`,
    d.tagline_ar ? `الشعار اللفظي: ${d.tagline_ar}` : "",
    d.positioning ? `التموضع: ${d.positioning}` : "",
    d.audience ? `الجمهور: ${d.audience}` : "",
    `\nالخطوط:\n- عربي (عناوين): ${d.font_ar}\n- إنجليزي: ${d.font_en}\n- نصوص: IBM Plex Sans Arabic`,
    `\nالألوان (قاعدة 60-30-10):\n${colors}`,
    `\nالنبرة:\n${d.tone}`,
    `اعمل:\n${d.voice_do.map((x) => `✓ ${x}`).join("\n")}`,
    `ما تعملش:\n${d.voice_dont.map((x) => `✗ ${x}`).join("\n")}`,
  ].filter(Boolean).join("\n");
}

function relLum(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const f = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relLum(hexA), l2 = relLum(hexB);
  const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export function bestWcag(hex: string): { ratio: number; grade: "AAA" | "AA" | "AA-L"; onBg: "أبيض" | "أسود" } {
  const onWhite = contrastRatio(hex, "#FFFFFF");
  const onBlack = contrastRatio(hex, "#070707");
  const ratio = Math.max(onWhite, onBlack);
  const onBg = onWhite >= onBlack ? "أبيض" : "أسود";
  const grade = ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : "AA-L";
  return { ratio, grade, onBg };
}

export function computeBrandScore(brand: Brand): { score: number; items: { label: string; ok: boolean; pts: number }[] } {
  const d = brand.dna;
  const p = d ? palette(d) : null;
  const contrastOk = p ? bestWcag(p.primary).ratio >= 3.5 : false;
  const items = [
    { label: "دراسة المشروع مكتملة", ok: Object.keys(brand.discovery?.answers || {}).length >= 3, pts: 20 },
    { label: "استراتيجية 90 يوم جاهزة", ok: Boolean(brand.strategy), pts: 20 },
    { label: "اسم وشعار وهوية بصرية", ok: Boolean(d?.names?.length && d?.icon && d?.tagline_ar), pts: 20 },
    { label: "دليل النبرة والشخصية (اعمل/ما تعملش)", ok: Boolean((d?.voice_do?.length || 0) >= 2 && (d?.voice_dont?.length || 0) >= 2), pts: 20 },
    { label: "لوحة ألوان متوافقة مع القراءة (WCAG)", ok: Boolean(d && (d.palette?.length || 0) >= 4 && contrastOk), pts: 20 },
  ];
  return { score: items.reduce((sum, x) => sum + (x.ok ? x.pts : 0), 0), items };
}

/** True scalable SVG Vector Logo in 3 styles (0=light, 1=dark, 2=transparent). */
export function buildLogoSvg(dna: Dna, variant: 0 | 1 | 2): string {
  const p = palette(dna);
  const n = nameOf(dna);
  const path = ICONS[dna.icon] || ICONS.spark;
  const arFont = esc(dna.font_ar || "Cairo");
  const enFont = esc(dna.font_en || "Montserrat");
  const fgOnPrimary = relLum(p.primary) > 0.45 ? p.dark : p.light;
  const head = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520">`;

  if (variant === 0) {
    return `${head}
  <rect width="800" height="520" fill="${p.light}" rx="24"/>
  <rect x="325" y="52" width="150" height="150" rx="36" fill="${p.primary}"/>
  <g transform="translate(348,75) scale(1.04)">
    <path d="${path}" fill="none" stroke="${fgOnPrimary}" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <text x="400" y="318" text-anchor="middle" direction="rtl" fill="${p.dark}" font-family="${arFont}, Cairo, sans-serif" font-size="96" font-weight="700">${esc(n.ar)}</text>
  <text x="400" y="395" text-anchor="middle" fill="${p.primary}" font-family="${enFont}, Montserrat, sans-serif" font-size="28" font-weight="600" letter-spacing="8">${esc((n.en || "").toUpperCase())}</text>
  ${dna.tagline_ar ? `<text x="400" y="452" text-anchor="middle" direction="rtl" fill="${p.secondary}" font-family="${arFont}, IBM Plex Sans Arabic, sans-serif" font-size="26">${esc(dna.tagline_ar)}</text>` : ""}
</svg>`;
  }

  if (variant === 1) {
    return `${head}
  <rect width="800" height="520" fill="${p.dark}" rx="24"/>
  <g transform="translate(565,175) scale(1.7)">
    <path d="${path}" fill="none" stroke="${p.accent}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <text x="520" y="232" text-anchor="end" direction="rtl" fill="${p.light}" font-family="${arFont}, Cairo, sans-serif" font-size="88" font-weight="700">${esc(n.ar)}</text>
  ${dna.tagline_ar ? `<text x="520" y="302" text-anchor="end" direction="rtl" fill="${p.accent}" font-family="${arFont}, IBM Plex Sans Arabic, sans-serif" font-size="30">${esc(dna.tagline_ar)}</text>` : ""}
  <text x="520" y="362" text-anchor="end" fill="${p.light}" opacity="0.72" font-family="${enFont}, Montserrat, sans-serif" font-size="24" letter-spacing="3">${esc(dna.tagline_en || n.en || "")}</text>
</svg>`;
  }

  // variant === 2: transparent lockup (vector-ready for print/web overlays)
  return `${head}
  <rect x="64" y="160" width="168" height="168" rx="40" fill="${p.primary}"/>
  <g transform="translate(88,184) scale(1.2)">
    <path d="${path}" fill="none" stroke="${fgOnPrimary}" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <text x="272" y="242" text-anchor="start" direction="rtl" fill="${p.primary}" font-family="${arFont}, Cairo, sans-serif" font-size="86" font-weight="700">${esc(n.ar)}</text>
  <text x="272" y="308" text-anchor="start" fill="${p.dark}" font-family="${enFont}, Montserrat, sans-serif" font-size="26" font-weight="600" letter-spacing="6">${esc((n.en || "").toUpperCase())}</text>
</svg>`;
}

export function downloadText(content: string, filename: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

/** Draws front (0) or back (1) of a print-ready 1050x600 business card PNG. */
export async function drawBusinessCard(
  cv: HTMLCanvasElement,
  dna: Dna,
  side: 0 | 1,
  info: { owner: string; role: string; phone: string; email: string; website: string },
) {
  const W = 1050, H = 600;
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const p = palette(dna);
  const n = nameOf(dna);
  const path = ICONS[dna.icon] || ICONS.spark;
  const fgOnPrimary = relLum(p.primary) > 0.45 ? p.dark : p.light;
  await Promise.all([
    document.fonts.load(`700 40px "${dna.font_ar}"`, n.ar || "صيت").catch(() => null),
    document.fonts.load(`500 28px "IBM Plex Sans Arabic"`, "بيانات التواصل").catch(() => null),
  ]);

  if (side === 0) {
    ctx.fillStyle = p.dark;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = p.primary;
    ctx.fillRect(0, 0, 26, H);
    ctx.fillStyle = p.accent;
    ctx.fillRect(26, H - 14, W - 26, 14);
    ctx.save();
    ctx.translate(W / 2 - 64, 110);
    ctx.scale(1.28, 1.28);
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(new Path2D(path));
    ctx.restore();
    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = p.light;
    ctx.font = `700 84px "${dna.font_ar}", "Cairo", sans-serif`;
    ctx.fillText(n.ar, W / 2, 340);
    if (dna.tagline_ar) {
      ctx.fillStyle = p.accent;
      ctx.font = `500 30px "IBM Plex Sans Arabic", sans-serif`;
      ctx.fillText(dna.tagline_ar, W / 2, 420);
    }
    ctx.direction = "ltr";
    ctx.fillStyle = p.light;
    ctx.globalAlpha = 0.65;
    ctx.font = `600 20px "${dna.font_en}", "Montserrat", sans-serif`;
    ctx.fillText((n.en || "").toUpperCase(), W / 2, 492);
    ctx.globalAlpha = 1;
    return;
  }

  // Back side: clean contact layout
  ctx.fillStyle = p.light;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = p.primary;
  ctx.fillRect(W - 220, 0, 220, H);
  ctx.save();
  ctx.translate(W - 154, H / 2 - 44);
  ctx.scale(0.88, 0.88);
  ctx.strokeStyle = fgOnPrimary;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(path));
  ctx.restore();

  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillStyle = p.dark;
  ctx.font = `800 44px "${dna.font_ar}", "Cairo", sans-serif`;
  ctx.fillText(info.owner || n.ar, W - 275, 160);
  ctx.fillStyle = p.primary;
  ctx.font = `600 26px "IBM Plex Sans Arabic", sans-serif`;
  ctx.fillText(info.role || "المؤسس والمدير العام", W - 275, 218);
  ctx.fillStyle = p.accent;
  ctx.fillRect(W - 385, 258, 110, 5);

  ctx.direction = "ltr";
  ctx.textAlign = "right";
  ctx.fillStyle = p.dark;
  ctx.font = `500 25px "IBM Plex Sans Arabic", "Montserrat", sans-serif`;
  const rows = [info.phone, info.email, info.website].filter(Boolean);
  rows.forEach((line, i) => ctx.fillText(line, W - 275, 326 + i * 54));
}

/** Generates a complete, standalone, responsive Arabic RTL HTML/CSS landing page ready to host anywhere. */
export function buildLandingPageHtml(brand: Brand): string {
  const d = brand.dna!;
  const p = palette(d);
  const n = nameOf(d);
  const st = brand.strategy;
  const usps = st?.positioning?.usp?.length ? st.positioning.usp : d.voice_do.slice(0, 3);
  const offer = st?.offers?.[0];
  const fgOnPrimary = relLum(p.primary) > 0.45 ? p.dark : p.light;
  const fgOnAccent = relLum(p.accent) > 0.45 ? p.dark : p.light;
  const arFont = d.font_ar || "Cairo";
  const fontUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(arFont)}:wght@500;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;700&display=swap`;
  const iconPath = ICONS[d.icon] || ICONS.spark;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(n.ar)} — ${esc(d.tagline_ar || "الموقع الرسمي")}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="${fontUrl}" rel="stylesheet" />
  <style>
    :root { --primary:${p.primary}; --secondary:${p.secondary}; --accent:${p.accent}; --dark:${p.dark}; --light:${p.light}; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:"IBM Plex Sans Arabic", sans-serif; background:var(--dark); color:var(--light); line-height:1.75; }
    .wrap { max-width:1120px; margin:0 auto; padding:0 24px; }
    header { display:flex; align-items:center; justify-content:space-between; padding:22px 0; border-bottom:1px solid rgba(255,255,255,.1); }
    .brand { display:flex; align-items:center; gap:12px; font-family:"${esc(arFont)}", sans-serif; font-weight:800; font-size:24px; }
    .brand-mark { width:44px; height:44px; border-radius:12px; background:var(--primary); display:grid; place-items:center; }
    .btn { display:inline-flex; align-items:center; justify-content:center; padding:12px 26px; border-radius:999px; background:var(--accent); color:${fgOnAccent}; text-decoration:none; font-weight:700; transition:transform .2s; }
    .btn:hover { transform:translateY(-2px); }
    .hero { padding:84px 0 72px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:20px; }
    .badge { padding:6px 16px; border-radius:999px; background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.18); font-size:13px; color:var(--accent); font-weight:700; }
    h1 { font-family:"${esc(arFont)}", sans-serif; font-size:clamp(34px,5vw,58px); line-height:1.2; max-width:820px; }
    .lead { max-width:650px; font-size:18px; opacity:.86; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:18px; padding:44px 0; }
    .card { padding:26px; border-radius:20px; background:rgba(255,255,255,.05); border:1px solid rgba(255,255,255,.12); }
    .card h3 { font-family:"${esc(arFont)}", sans-serif; color:var(--accent); margin-bottom:8px; font-size:20px; }
    .offer { margin:24px 0 64px; padding:40px; border-radius:26px; background:var(--primary); color:${fgOnPrimary}; text-align:center; display:flex; flex-direction:column; gap:14px; align-items:center; }
    .offer h2 { font-family:"${esc(arFont)}", sans-serif; font-size:32px; }
    footer { padding:28px 0; border-top:1px solid rgba(255,255,255,.1); text-align:center; font-size:13px; opacity:.7; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="brand">
        <span class="brand-mark">
          <svg width="24" height="24" viewBox="0 0 100 100" fill="none" stroke="${fgOnPrimary}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPath}"/></svg>
        </span>
        <span>${esc(n.ar)}</span>
      </div>
      <a class="btn" href="#contact">اطلب الآن</a>
    </header>
    <section class="hero">
      <span class="badge">${esc(n.en || n.ar)} · الصفحة الرسمية</span>
      <h1>${esc(d.tagline_ar || n.ar)}</h1>
      <p class="lead">${esc(d.positioning || brand.brief?.idea || "")}</p>
      <a class="btn" href="#contact">تواصل معنا الآن</a>
    </section>
    <section class="grid">
      ${usps.map((u, i) => `<article class="card"><h3>0${i + 1} · ميزة أساسية</h3><p>${esc(u)}</p></article>`).join("\n      ")}
    </section>
    <section class="offer" id="contact">
      <h2>${esc(offer?.title || "ابدأ تجربتك النهارده")}</h2>
      <p style="max-width:600px">${esc(offer?.description || d.audience || "فريقنا جاهز للرد على استفساراتك وتأكيد طلبك بأسرع وقت.")}</p>
      <a class="btn" href="https://wa.me/201000000000" target="_blank" rel="noreferrer">تواصل على واتساب</a>
    </section>
    <footer>© ${new Date().getFullYear()} ${esc(n.ar)}. جميع الحقوق محفوظة.</footer>
  </div>
</body>
</html>`;
}

/** Generates a printable A4 Brand Brochure / One-Pager (save as PDF via browser print dialog). */
export function buildBrochureHtml(brand: Brand): string {
  const d = brand.dna!;
  const p = palette(d);
  const n = nameOf(d);
  const st = brand.strategy;
  const usps = st?.positioning?.usp?.length ? st.positioning.usp : d.voice_do.slice(0, 3);
  const offer = st?.offers?.[0];
  const fgOnPrimary = relLum(p.primary) > 0.45 ? p.dark : p.light;
  const arFont = d.font_ar || "Cairo";
  const fontUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(arFont)}:wght@600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;700&display=swap`;
  const iconPath = ICONS[d.icon] || ICONS.spark;
  const swRows = (d.palette || []).map((c) => {
    const rgb = hexToRgb(c.hex);
    const cmyk = hexToCmyk(c.hex);
    return `<div class="sw"><span class="dot" style="background:${c.hex}"></span><div><b>${esc(c.name || c.role)}</b><div dir="ltr" class="mono">${esc(c.hex.toUpperCase())} · RGB(${rgb.r},${rgb.g},${rgb.b}) · CMYK(${cmyk.c}/${cmyk.m}/${cmyk.y}/${cmyk.k})</div></div></div>`;
  }).join("");

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>بروشور ${esc(n.ar)}</title>
  <link href="${fontUrl}" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:"IBM Plex Sans Arabic", sans-serif; color:${p.dark}; background:#fff; line-height:1.7; padding:24px; max-width:860px; margin:0 auto; }
    .hero { background:${p.primary}; color:${fgOnPrimary}; border-radius:20px; padding:34px; display:flex; align-items:center; justify-content:space-between; gap:20px; }
    .hero h1 { font-family:"${esc(arFont)}", sans-serif; font-size:40px; line-height:1.2; }
    .hero p { opacity:.9; font-size:17px; margin-top:8px; }
    .logo-box { width:84px; height:84px; border-radius:20px; background:rgba(255,255,255,.16); display:grid; place-items:center; flex:none; }
    section { margin-top:22px; padding:20px; border:1px solid #e5e2e8; border-radius:16px; break-inside:avoid; }
    h2 { font-family:"${esc(arFont)}", sans-serif; font-size:21px; color:${p.primary}; margin-bottom:10px; }
    .grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
    ul { padding-inline-start:20px; }
    .sw { display:flex; align-items:center; gap:10px; padding:8px 0; border-bottom:1px solid #f0edf3; }
    .dot { width:28px; height:28px; border-radius:8px; border:1px solid rgba(0,0,0,.1); flex:none; }
    .mono { font-family:monospace; font-size:11.5px; color:#555; }
    .print-bar { margin-bottom:14px; display:flex; justify-content:flex-end; }
    .print-bar button { padding:8px 18px; border-radius:999px; border:0; background:${p.primary}; color:${fgOnPrimary}; font-weight:700; cursor:pointer; }
    @media print { .print-bar { display:none; } body { padding:0; } }
  </style>
</head>
<body>
  <div class="print-bar"><button onclick="window.print()">طباعة / حفظ PDF</button></div>
  <div class="hero">
    <div>
      <h1>${esc(n.ar)}</h1>
      <p>${esc(d.tagline_ar || brand.brief?.idea || "")}</p>
    </div>
    <div class="logo-box">
      <svg width="46" height="46" viewBox="0 0 100 100" fill="none" stroke="${fgOnPrimary}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPath}"/></svg>
    </div>
  </div>
  <section>
    <h2>التموضع والجمهور</h2>
    <p><b>التموضع:</b> ${esc(d.positioning || brand.brief?.idea || "")}</p>
    <p style="margin-top:6px"><b>الجمهور المستهدف:</b> ${esc(d.audience || "")}</p>
  </section>
  <div class="grid">
    <section>
      <h2>ليه تختارنا؟</h2>
      <ul>${usps.map((u) => `<li>${esc(u)}</li>`).join("")}</ul>
    </section>
    <section>
      <h2>العرض الحالي</h2>
      <p><b>${esc(offer?.title || "عرض البداية")}</b></p>
      <p style="margin-top:4px">${esc(offer?.description || "تواصل معنا اليوم للتفاصيل والأسعار.")}</p>
    </section>
  </div>
  <section>
    <h2>منظومة الألوان والخطوط</h2>
    <p style="margin-bottom:8px;font-size:13px">خط العناوين: <b>${esc(d.font_ar)}</b> · الخط الإنجليزي: <b>${esc(d.font_en)}</b> · خط النصوص: <b>IBM Plex Sans Arabic</b></p>
    ${swRows}
  </section>
</body>
</html>`;
}
