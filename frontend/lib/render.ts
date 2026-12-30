// Draws logos and post designs on canvas with real Arabic web fonts (correct shaping, no AI text artifacts).
import { type as drawType } from "./designs/kit";
import { ICONS } from "./catalog";
import { TEMPLATES } from "./templates";
import type { Dna, Post } from "./types";

const fontReady: Record<string, Promise<unknown>> = {};
export function ensureFont(fam: string, sample: string) {
  if (!fontReady[fam]) {
    fontReady[fam] = Promise.all([
      document.fonts.load(`700 40px "${fam}"`, sample || "نص عربي Abc"),
      document.fonts.load(`400 40px "${fam}"`, sample || "نص عربي Abc"),
    ]).catch(() => null);
  }
  return fontReady[fam];
}

const isHex = (h: string) => /^#[0-9a-f]{6}$/i.test(h || "");
export function palette(dna: Dna) {
  const pick = (role: string, f: string) => {
    const p = (dna.palette || []).find((x) => x.role === role);
    return p && isHex(p.hex) ? p.hex : f;
  };
  return {
    primary: pick("primary", "#C8742B"), secondary: pick("secondary", "#2E4B3C"), accent: pick("accent", "#F2C14E"),
    dark: pick("dark", "#1E1A17"), light: pick("light", "#F6EFE6"),
  };
}
export const nameOf = (dna: Dna) => dna.names?.[dna.chosen || 0] || { ar: "براند", en: "Brand", meaning: "" };

export function lum(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function onColor(bg: string, dark: string, light: string) {
  const l = lum(bg) + .05;
  const ratio = (color: string) => Math.max(l / (lum(color) + .05), (lum(color) + .05) / l);
  const best = ratio(dark) >= ratio(light) ? dark : light;
  return ratio(best) >= 4.5 ? best : ratio("#000000") > ratio("#ffffff") ? "#000000" : "#ffffff";
}

export function drawIcon(ctx: CanvasRenderingContext2D, key: string, cx: number, cy: number, size: number, color: string, lw = 7) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 100, size / 100);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(ICONS[key] || ICONS.spark));
  ctx.restore();
}
export const setFont = (ctx: CanvasRenderingContext2D, w: number, s: number, fam: string) => {
  ctx.font = `${w} ${s}px "${fam}", "IBM Plex Sans Arabic", sans-serif`;
};
function fit(ctx: CanvasRenderingContext2D, text: string, w: number, size: number, fam: string, maxW: number, min = 24) {
  let s = size;
  setFont(ctx, w, s, fam);
  while (ctx.measureText(text).width > maxW && s > min) setFont(ctx, w, (s -= 2), fam);
}
export function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const out: string[] = [];
  String(text || "").split("\n").forEach((par) => {
    let line = "";
    par.split(/\s+/).filter(Boolean).forEach((w) => {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width > maxW && line) {
        out.push(line);
        line = w;
      } else line = t;
    });
    if (line) out.push(line);
  });
  return out;
}
export function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}
function spacing(ctx: CanvasRenderingContext2D, v: string) {
  if ("letterSpacing" in ctx) (ctx as any).letterSpacing = v;
}

export async function drawLogo(cv: HTMLCanvasElement, dna: Dna, variant: number) {
  const W = 800, H = 520;
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  const p = palette(dna), n = nameOf(dna);
  await ensureFont(dna.font_ar, n.ar);
  await ensureFont(dna.font_en, n.en);
  ctx.direction = "rtl";
  ctx.textBaseline = "middle";
  spacing(ctx, "0px");
  if (variant === 0) {
    ctx.fillStyle = p.light; ctx.fillRect(0, 0, W, H);
    rrect(ctx, W / 2 - 75, 50, 150, 150, 36); ctx.fillStyle = p.primary; ctx.fill();
    drawIcon(ctx, dna.icon, W / 2, 125, 104, onColor(p.primary, p.dark, p.light));
    ctx.textAlign = "center"; ctx.fillStyle = p.dark;
    fit(ctx, n.ar, 700, 112, dna.font_ar, W - 120); ctx.fillText(n.ar, W / 2, 316);
    ctx.direction = "ltr"; spacing(ctx, "10px"); setFont(ctx, 600, 32, dna.font_en); ctx.fillStyle = p.primary;
    ctx.fillText((n.en || "").toUpperCase(), W / 2 + 5, 430); spacing(ctx, "0px");
  } else if (variant === 1) {
    ctx.fillStyle = p.dark; ctx.fillRect(0, 0, W, H);
    drawIcon(ctx, dna.icon, W - 150, H / 2, 170, p.accent, 6);
    ctx.textAlign = "right"; ctx.fillStyle = p.light;
    fit(ctx, n.ar, 700, 104, dna.font_ar, W - 320); ctx.fillText(n.ar, W - 270, 205);
    ctx.fillStyle = p.accent; fit(ctx, dna.tagline_ar || "", 400, 36, dna.font_ar, W - 320); ctx.fillText(dna.tagline_ar || "", W - 270, 300);
    ctx.direction = "ltr"; ctx.globalAlpha = 0.7; ctx.fillStyle = p.light; setFont(ctx, 400, 26, dna.font_en);
    ctx.fillText(dna.tagline_en || n.en || "", W - 270, 362); ctx.globalAlpha = 1;
  } else {
    ctx.fillStyle = p.primary; ctx.fillRect(0, 0, W, H);
    const fg = onColor(p.primary, p.dark, p.light);
    ctx.textAlign = "center"; ctx.fillStyle = fg;
    fit(ctx, n.ar, 700, 150, dna.font_ar, W - 100); ctx.fillText(n.ar, W / 2, 220);
    ctx.fillStyle = p.accent === p.primary ? fg : p.accent; rrect(ctx, W / 2 - 50, 318, 100, 8, 4); ctx.fill();
    ctx.direction = "ltr"; spacing(ctx, "12px"); ctx.fillStyle = fg; setFont(ctx, 600, 34, dna.font_en);
    ctx.fillText((n.en || "").toUpperCase(), W / 2 + 6, 392); spacing(ctx, "0px");
  }
}

export type PostLike = Pick<Post, "format" | "headline" | "cta" | "occasion"> & { design?: Post["design"]; bg_url?: string | null };

const imgCache: Record<string, Promise<HTMLImageElement | null>> = {};
export function loadImage(url: string): Promise<HTMLImageElement | null> {
  if (!imgCache[url]) {
    imgCache[url] = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous"; // keeps the canvas exportable
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }
  return imgCache[url];
}

export function rgba(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const iw = img.width * s, ih = img.height * s;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  ctx.restore();
}

/** Headline + subheadline + CTA as one block. Returns the block height; draws when `draw` is true. */
function textBlock(ctx: CanvasRenderingContext2D, o: {
  x: number; y: number; w: number; align: CanvasTextAlign; head: string; sub?: string; cta?: string;
  headFam: string; headMax: number; headLines?: number; fg: string; subFg: string; ctaBg?: string; ctaFg?: string;
  ctaOutline?: boolean; draw: boolean;
}) {
  let size = o.headMax, lines: string[] = [];
  for (;;) {
    setFont(ctx, 700, size, o.headFam);
    lines = wrap(ctx, o.head, o.w);
    if (lines.length <= (o.headLines || 3) || size <= 48) break;
    size -= 4;
  }
  const lh = size * 1.22;
  const subSize = Math.round(Math.max(30, size * 0.38));
  setFont(ctx, 500, subSize, "IBM Plex Sans Arabic");
  const subLines = o.sub ? wrap(ctx, o.sub, o.w).slice(0, 2) : [];
  const subLh = subSize * 1.45;
  const ctaH = o.cta ? 84 : 0;
  const gap1 = subLines.length ? size * 0.28 : 0, gap2 = o.cta ? size * 0.42 : 0;
  const total = lines.length * lh + gap1 + subLines.length * subLh + gap2 + ctaH;
  if (!o.draw) return total;
  ctx.textAlign = o.align;
  ctx.textBaseline = "middle";
  let y = o.y + lh / 2;
  const ax = o.align === "center" ? o.x + o.w / 2 : o.align === "right" ? o.x + o.w : o.x;
  setFont(ctx, 700, size, o.headFam);
  ctx.fillStyle = o.fg;
  lines.forEach((l) => { ctx.fillText(l, ax, y); y += lh; });
  y += gap1 - lh / 2 + subLh / 2;
  setFont(ctx, 500, subSize, "IBM Plex Sans Arabic");
  ctx.fillStyle = o.subFg;
  subLines.forEach((l) => { ctx.fillText(l, ax, y); y += subLh; });
  if (o.cta) {
    y += gap2 - subLh / 2;
    setFont(ctx, 700, 38, "IBM Plex Sans Arabic");
    const tw = ctx.measureText(o.cta).width + 88;
    const bx = o.align === "center" ? ax - tw / 2 : o.align === "right" ? ax - tw : ax;
    rrect(ctx, bx, y, tw, ctaH, ctaH / 2);
    if (o.ctaOutline) { ctx.strokeStyle = o.ctaBg || o.fg; ctx.lineWidth = 4; ctx.stroke(); }
    else { ctx.fillStyle = o.ctaBg || o.fg; ctx.fill(); }
    ctx.fillStyle = o.ctaFg || o.fg;
    ctx.textAlign = "center";
    ctx.fillText(o.cta, bx + tw / 2, y + ctaH / 2 + 2);
  }
  return total;
}

// Associate a preloaded transparent logo with the rendering context only during this artwork.
const brandLogos = new WeakMap<CanvasRenderingContext2D, HTMLImageElement>();
function useLogo(ctx: CanvasRenderingContext2D, logo: HTMLImageElement | null) {
  if (logo) brandLogos.set(ctx, logo);
  else brandLogos.delete(ctx);
}

export function brandMark(ctx: CanvasRenderingContext2D, dna: Dna, x: number, y: number, color: string, align: "right" | "center" = "right", size = 44) {
  const logo = brandLogos.get(ctx);
  if (logo) {
    const scale = Math.min(400 / logo.width, size * 1.85 / logo.height);
    const w = logo.width * scale, h = logo.height * scale;
    const ink = document.createElement("canvas");
    ink.width = Math.ceil(w * 2); ink.height = Math.ceil(h * 2);
    const brush = ink.getContext("2d")!;
    brush.drawImage(logo, 0, 0, ink.width, ink.height);
    brush.globalCompositeOperation = "source-in";
    brush.fillStyle = color; brush.fillRect(0, 0, ink.width, ink.height);
    ctx.drawImage(ink, x - (align === "right" ? w : w / 2), y - h / 2, w, h);
    return;
  }
  const n = nameOf(dna);
  setFont(ctx, 700, size, dna.font_ar);
  ctx.textBaseline = "middle";
  const tw = Math.min(430, ctx.measureText(n.ar).width);
  const icon = size * 1.15, gap = 14;
  const total = tw + gap + icon;
  const right = align === "right" ? x : x + total / 2;
  drawIcon(ctx, dna.icon, right - icon / 2, y, icon, color, 8);
  ctx.fillStyle = color;
  ctx.textAlign = "right";
  ctx.fillText(n.ar, right - icon - gap, y + 2, tw);
}

function badge(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, bg: string, fg: string, size = 40) {
  setFont(ctx, 800, size, "IBM Plex Sans Arabic");
  const tw = ctx.measureText(text).width + size * 1.4, h = size * 1.9;
  rrect(ctx, x, y, tw, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + tw / 2, y + h / 2 + 2);
}

/** Draws a finished post design. Text is real Arabic type over an optional background photo. */
const turns = new WeakMap<HTMLCanvasElement, number>();
export async function drawPost(cv: HTMLCanvasElement, dna: Dna, post: PostLike) {
  const W = 1080, H = post.format === "post" ? 1080 : 1920, tall = H > W;
  const p = palette(dna);
  const d = post.design || {};
  const turn = (turns.get(cv) || 0) + 1;
  turns.set(cv, turn);
  await ensureFont(dna.font_ar, post.headline + nameOf(dna).ar);
  await ensureFont("IBM Plex Sans Arabic", "نص عربي");
  const background = post.bg_url ? await loadImage(post.bg_url) : null;
  // The keyless backend returns 16px swatches for testing, never export one as a photograph.
  const img = background && background.naturalWidth > 16 ? background : null;
  const full = post.format !== "reel" && d.mode === "ai" && d.ai_design_url ? await loadImage(d.ai_design_url) : null;
  const hasCutLayout = d.layout?.startsWith("car_") || d.layout?.startsWith("product_");
  const product = !full && post.format !== "reel" && hasCutLayout ? await import("./designs") : null;
  const art = product && product.DESIGNS[d.layout!] ? await product.loadArt(dna, post) : null;
  const logo = dna.logo_url ? await loadImage(dna.logo_url) : null;
  if (turns.get(cv) !== turn) return; // a newer draw on this canvas started while the pictures were loading
  cv.width = W;
  cv.height = art && !tall ? product!.RATIOS[d.ratio || "1:1"] : H;
  const ctx = cv.getContext("2d")!;
  ctx.direction = "rtl";
  useLogo(ctx, logo);
  if (art) { product!.paint(ctx, d.layout!, cv.height, art); return; }
  if (full && full.naturalWidth <= 16) {
    TEMPLATES.dispatch.draw({ ctx, W, H, tall, dna, p, post, d, img: null });
    return;
  }
  if (full) { drawCover(ctx, full, 0, 0, W, H); return; } // a complete design made by the image model
  const template = TEMPLATES[d.layout || ""];
  if (template || hasCutLayout) {
    // An artwork awaiting photography should still have a deliberate hierarchy.
    const chosen = template && (img || !template.needsPhoto) ? template : TEMPLATES[img ? "folio" : "dispatch"];
    chosen.draw({ ctx, W, H, tall, dna, p, post, d, img });
    return;
  }
  let layout: string = d.layout || "bold";
  if ((layout === "photo_overlay" || layout === "photo_split") && !img) layout = "bold";
  const M = 80, badgeText = d.badge || "", sub = d.subheadline || "";

  if (layout === "photo_overlay") {
    drawCover(ctx, img!, 0, 0, W, H);
    let g = ctx.createLinearGradient(0, H * 0.3, 0, H);
    g.addColorStop(0, rgba(p.dark, 0));
    g.addColorStop(0.55, rgba(p.dark, 0.72));
    g.addColorStop(1, rgba(p.dark, 0.94));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    g = ctx.createLinearGradient(0, 0, 0, 240);
    g.addColorStop(0, rgba(p.dark, 0.55)); g.addColorStop(1, rgba(p.dark, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 240);
    brandMark(ctx, dna, W - M, M + 10, p.light);
    if (badgeText) badge(ctx, badgeText, M, M - 24, p.accent, onColor(p.accent, p.dark, p.light));
    else if (post.occasion) badge(ctx, post.occasion, M, M - 24, rgba(p.light, 0.92), p.dark, 34);
    const block = { x: M, w: W - 2 * M, align: "right" as CanvasTextAlign, head: post.headline, sub, cta: post.cta, headFam: dna.font_ar,
      headMax: tall ? 120 : 96, fg: p.light, subFg: rgba(p.light, 0.86), ctaBg: p.accent, ctaFg: onColor(p.accent, p.dark, p.light) };
    const h = textBlock(ctx, { ...block, y: 0, draw: false });
    ctx.fillStyle = p.accent; ctx.fillRect(W - M - 90, H - M - h - 34, 90, 8);
    textBlock(ctx, { ...block, y: H - M - h, draw: true });
  } else if (layout === "photo_split") {
    const ph = Math.round(H * (tall ? 0.58 : 0.56));
    drawCover(ctx, img!, 0, 0, W, ph);
    ctx.fillStyle = p.primary; ctx.fillRect(0, ph, W, H - ph);
    ctx.fillStyle = p.accent; ctx.fillRect(0, ph, W, 10);
    const fg = onColor(p.primary, p.dark, p.light);
    rrect(ctx, W - M - 330, M - 24, 330, 84, 42); ctx.fillStyle = rgba(p.dark, 0.55); ctx.fill();
    brandMark(ctx, dna, W - M - 28, M + 18, p.light, "right", 38);
    if (badgeText) badge(ctx, badgeText, M, M - 24, p.accent, onColor(p.accent, p.dark, p.light));
    const block = { x: M, w: W - 2 * M, align: "right" as CanvasTextAlign, head: post.headline, sub, cta: post.cta, headFam: dna.font_ar,
      headMax: tall ? 104 : 80, headLines: 2, fg, subFg: rgba(fg === p.light ? p.light : p.dark, 0.82), ctaBg: p.dark, ctaFg: p.light };
    const h = textBlock(ctx, { ...block, y: 0, draw: false });
    textBlock(ctx, { ...block, y: ph + (H - ph - h) / 2 + 6, draw: true });
  } else if (layout === "offer") {
    ctx.fillStyle = p.dark; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = p.primary;
    ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W, H * 0.3); ctx.lineTo(W * 0.56, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.74); ctx.lineTo(W * 0.36, H); ctx.closePath(); ctx.fill();
    const r = tall ? 205 : 165, cx = W / 2, cy = tall ? 430 : 285;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = p.accent; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, r - 16, 0, Math.PI * 2); ctx.strokeStyle = rgba(onColor(p.accent, p.dark, p.light), 0.35); ctx.lineWidth = 4; ctx.stroke();
    const bt = badgeText || "عرض خاص";
    ctx.fillStyle = onColor(p.accent, p.dark, p.light); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    fit(ctx, bt, 800, tall ? 96 : 78, dna.font_ar, r * 1.55, 36); ctx.fillText(bt, cx, cy + 4);
    const block = { x: M, w: W - 2 * M, align: "center" as CanvasTextAlign, head: post.headline, sub, cta: post.cta, headFam: dna.font_ar,
      headMax: tall ? 94 : 72, headLines: 2, fg: p.light, subFg: rgba(p.light, 0.84), ctaBg: p.accent, ctaFg: onColor(p.accent, p.dark, p.light) };
    const h = textBlock(ctx, { ...block, y: 0, draw: false });
    const availTop = cy + r + (tall ? 80 : 48);
    const availBottom = H - (tall ? 150 : 120);
    const top = Math.max(availTop, availTop + Math.max(0, (availBottom - availTop - h) / 2));
    textBlock(ctx, { ...block, y: top, draw: true });
    brandMark(ctx, dna, W / 2, H - 72, p.light, "center", 36);
  } else if (layout === "minimal") {
    ctx.fillStyle = p.light; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = p.primary; ctx.lineWidth = 3; rrect(ctx, 44, 44, W - 88, H - 88, 8); ctx.stroke();
    drawIcon(ctx, dna.icon, W / 2, tall ? 260 : 190, 90, p.primary, 6);
    if (badgeText) { setFont(ctx, 700, 30, "IBM Plex Sans Arabic"); ctx.fillStyle = p.primary; ctx.textAlign = "center"; ctx.fillText(badgeText, W / 2, tall ? 360 : 268); }
    const block = { x: M + 40, w: W - 2 * M - 80, align: "center" as CanvasTextAlign, head: post.headline, sub, cta: post.cta, headFam: dna.font_ar,
      headMax: tall ? 110 : 86, fg: p.dark, subFg: rgba(p.dark, 0.66), ctaBg: p.primary, ctaFg: p.primary, ctaOutline: true };
    const h = textBlock(ctx, { ...block, y: 0, draw: false });
    textBlock(ctx, { ...block, y: (H - h) / 2 + 20, draw: true });
    brandMark(ctx, dna, W / 2, H - 110, p.dark, "center", 34);
  } else if (layout === "quote") {
    ctx.fillStyle = p.light; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = rgba(p.primary, 0.08); ctx.fillRect(0, 0, W, H * 0.5);
    setFont(ctx, 700, 420, "Amiri"); ctx.fillStyle = p.accent; ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
    ctx.fillText("”", W - M + 20, tall ? 560 : 400);
    const block = { x: M, w: W - 2 * M, align: "right" as CanvasTextAlign, head: post.headline, sub: sub || "من عملائنا", headFam: dna.font_ar,
      headMax: tall ? 96 : 76, headLines: 4, fg: p.dark, subFg: p.primary };
    const h = textBlock(ctx, { ...block, y: 0, draw: false });
    textBlock(ctx, { ...block, y: (H - h) / 2 + (tall ? 80 : 50), draw: true });
    for (let i = 0; i < 5; i++) drawIcon(ctx, "spark", W - M - 22 - i * 52, H - M - 150, 40, p.accent, 9);
    brandMark(ctx, dna, W - M, H - M - 40, p.dark, "right", 36);
  } else {
    // bold
    ctx.fillStyle = p.primary; ctx.fillRect(0, 0, W, H);
    const fg = onColor(p.primary, p.dark, p.light);
    ctx.globalAlpha = 0.12; drawIcon(ctx, dna.icon, W * 0.2, H - W * 0.2, W * 0.62, fg, 5); ctx.globalAlpha = 1;
    ctx.fillStyle = p.accent === p.primary ? fg : p.accent;
    ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W, 150); ctx.lineTo(W - 150, 0); ctx.closePath(); ctx.fill();
    brandMark(ctx, dna, W - M, M + 10, fg);
    if (badgeText || post.occasion) badge(ctx, badgeText || post.occasion, M, M - 24, fg, p.primary, 36);
    const block = { x: M, w: W - 2 * M, align: "right" as CanvasTextAlign, head: post.headline, sub, cta: post.cta, headFam: dna.font_ar,
      headMax: tall ? 140 : 112, fg, subFg: rgba(fg === p.light ? p.light : p.dark, 0.85), ctaBg: fg, ctaFg: p.primary };
    const h = textBlock(ctx, { ...block, y: 0, draw: false });
    const y = (H - h) / 2 + 10;
    ctx.fillStyle = p.accent === p.primary ? fg : p.accent; ctx.fillRect(W - M - 120, y - 36, 120, 10);
    textBlock(ctx, { ...block, y, draw: true });
  }
}

export function canvasBlob(cv: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => cv.toBlob((b) => (b ? resolve(b) : reject(new Error("render failed"))), "image/png"));
}

export async function downloadCanvas(cv: HTMLCanvasElement, filename: string) {
  const url = URL.createObjectURL(await canvasBlob(cv));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Reels: one transparent text layer per scene + an opaque outro card (1080x1920). ----------
   ffmpeg moves the photo and fades these layers in, so the Arabic text is always drawn by the browser. */

export type ReelSceneLike = { text: string; sub?: string; bg_url?: string | null };
const RW = 1080, RH = 1920;

// Keep type clear of the action in the middle and of the platform controls.
function subtitle(ctx: CanvasRenderingContext2D, text: string) {
  const options = { size: 50, h: 300, lines: 5, lead: 1.4, align: "center" as const, color: "#FFFFFF" };
  const height = drawType(ctx, text, 0, 0, 824, { ...options, dry: true });
  const top = 1480 - height;
  ctx.fillStyle = "rgba(8,10,13,.78)";
  rrect(ctx, 84, top - 16, 880, height + 32, 18); ctx.fill();
  drawType(ctx, text, 524, top, 824, options);
}

export async function drawReelScene(cv: HTMLCanvasElement, dna: Dna, scene: ReelSceneLike, index: number, total: number, withPhoto = false,
  caption = "") {
  cv.width = RW; cv.height = RH;
  const ctx = cv.getContext("2d")!;
  const p = palette(dna);
  await ensureFont(dna.font_ar, scene.text + nameOf(dna).ar);
  await ensureFont("IBM Plex Sans Arabic", [scene.sub, caption, "نص"].join(" "));
  useLogo(ctx, dna.logo_url ? await loadImage(dna.logo_url) : null);
  ctx.clearRect(0, 0, RW, RH);
  ctx.direction = "rtl";
  if (withPhoto) { // preview only: the real video gets the moving photo from ffmpeg
    const img = scene.bg_url ? await loadImage(scene.bg_url) : null;
    if (img) {
      // Show the midpoint of the camera pan, matching _prep_photo in reels/render.py.
      const ratio = img.width / img.height;
      const padX = RW * 0.05, padY = RH * 0.05;
      const fill = () => drawCover(ctx, img, -padX, -padY, RW * 1.1, RH * 1.1);
      if (ratio >= 0.51 && ratio <= 0.62) {
        fill();
      } else {
        ctx.save();
        ctx.filter = "blur(36px) brightness(0.8)";
        fill();
        ctx.restore();
        const scale = 0.9 * Math.min(RW / img.width, RH / img.height);
        const w = img.width * scale, h = img.height * scale;
        ctx.drawImage(img, (RW - w) / 2, (RH - h) / 2, w, h);
      }
    } else { ctx.fillStyle = p.dark; ctx.fillRect(0, 0, RW, RH); }
  }
  const shade = ctx.createLinearGradient(0, 0, 0, RH);
  shade.addColorStop(0, "rgba(0,0,0,.7)");
  shade.addColorStop(.30, "rgba(0,0,0,.63)");
  shade.addColorStop(.48, "rgba(0,0,0,0)");
  shade.addColorStop(.68, "rgba(0,0,0,.08)");
  shade.addColorStop(1, "rgba(0,0,0,.64)");
  ctx.fillStyle = shade; ctx.fillRect(0, 0, RW, RH);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.8)"; ctx.shadowBlur = 14;
  brandMark(ctx, dna, 942, 262, "#FFFFFF", "right", 38);
  const hook = index === 0;
  const title = { size: hook ? 100 : 80, h: 270, lines: 3, weight: 800, fam: dna.font_ar, color: "#ffffff" };
  const y = 338;
  const h = drawType(ctx, scene.text, 942, y, 850, title);
  if (scene.sub && scene.sub !== caption) {
    drawType(ctx, scene.sub, 942, y + h + 18, 836, { size: 46, h: 130, lines: 2, color: "#ffffff", weight: 600 });
  }
  ctx.restore();
  ctx.fillStyle = rgba("#FFFFFF", .42); ctx.fillRect(94, 258, 160, 7);
  const progress = 160 * (index + 1) / Math.max(1, total);
  ctx.fillStyle = p.accent; ctx.fillRect(254 - progress, 258, progress, 7);
  if (caption && caption !== scene.text) subtitle(ctx, caption);
}

export async function drawReelOutro(cv: HTMLCanvasElement, dna: Dna, cta: string) {
  cv.width = RW; cv.height = RH;
  const ctx = cv.getContext("2d")!;
  const p = palette(dna), n = nameOf(dna);
  await Promise.all([ensureFont(dna.font_ar, n.ar + cta), ensureFont("IBM Plex Sans Arabic", cta)]);
  const logo = dna.logo_url ? await loadImage(dna.logo_url) : null;
  ctx.fillStyle = p.light; ctx.fillRect(0, 0, RW, RH);
  ctx.direction = "rtl";
  if (logo) {
    useLogo(ctx, logo);
    brandMark(ctx, dna, 540, 798, p.dark, "center", 124);
  } else {
    drawType(ctx, n.ar, 540, 710, 860, { size: 136, h: 200, fam: dna.font_ar, align: "center", color: p.dark });
  }
  drawType(ctx, dna.tagline_ar, 540, 964, 826, { size: 52, h: 142, weight: 500, align: "center", color: p.dark });
  if (cta) {
    ctx.fillStyle = p.primary; ctx.fillRect(482, 1156, 116, 8);
    drawType(ctx, cta, 540, 1230, 824, { size: 64, h: 198, fam: dna.font_ar, align: "center", color: p.dark });
  }
}
