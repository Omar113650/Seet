// Drawing kit shared by the design packs: type that fits itself, product cut-outs with real shadows, print textures.
import { lum, onColor, nameOf, rgba, setFont, wrap, type PostLike } from "../render";
import type { Dna, PostDesign } from "../types";

export type Ctx = CanvasRenderingContext2D;
export type Pal = { primary: string; secondary: string; accent: string; dark: string; light: string };
export type Cut = { img: HTMLCanvasElement; w: number; h: number; label: string; color: string };
export type Art = {
  ctx: Ctx; W: number; H: number; tall: boolean; T: number; B: number; M: number;
  p: Pal; dna: Dna; post: PostLike; d: PostDesign; cuts: Cut[]; cut: Cut; logo: HTMLImageElement | null; mark: HTMLImageElement | null; F: string;
};
export type Design = { label: string; use: string; cuts: number; draw: (a: Art) => void };
export const UI = "IBM Plex Sans Arabic";

export const ink = (bg: string, p: Pal) => onColor(bg, p.dark, p.light);

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return [c, c.getContext("2d")!];
}

/** Trims the transparent border and finds the product's own colour, so a design can be built around it. */
export function toCut(img: HTMLImageElement, label = ""): Cut | null {
  const [c, x] = canvas(img.width, img.height);
  x.drawImage(img, 0, 0);
  const px = x.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0, clear = 0;
  const bins: Record<string, [number, number, number, number]> = {};
  for (let y = 0; y < c.height; y += 2) for (let i = 0; i < c.width; i += 2) {
    const o = (y * c.width + i) * 4;
    if (px[o + 3] < 40) { clear++; continue; }
    if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y;
    const [r, g, b] = [px[o], px[o + 1], px[o + 2]], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (px[o + 3] < 250 || mx < 26 || mn > 250) continue;
    const k = `${r >> 5},${g >> 5},${b >> 5}`, weight = (0.25 + ((mx - mn) / (mx + 1)) * 4) * (0.15 + mx / 255); // paint is brighter and more saturated than glass and tyres
    const e = (bins[k] ||= [0, 0, 0, 0]); e[0] += r * weight; e[1] += g * weight; e[2] += b * weight; e[3] += weight;
  }
  if (x1 <= x0 || clear < 50) return null; // no transparency: this is a normal photo, not a cut-out
  const best = Object.values(bins).sort((a, b) => b[3] - a[3])[0] || [120, 120, 120, 1];
  const hex = "#" + best.slice(0, 3).map((v) => Math.round(v / best[3]).toString(16).padStart(2, "0")).join("");
  const w = x1 - x0 + 2, h = y1 - y0 + 2, [t, tx] = canvas(w, h);
  tx.drawImage(c, x0, y0, w, h, 0, 0, w, h);
  return { img: t, w, h, label, color: hex };
}

export function silhouette(cut: Cut, color: string) {
  const [c, x] = canvas(cut.w, cut.h);
  x.drawImage(cut.img, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}

const feet = new WeakMap<HTMLCanvasElement, number[][]>();
/** The line the product stands on, left to right, as shares of its box: the lower convex hull of its outline. */
function footing(cut: Cut): number[][] {
  const hit = feet.get(cut.img); if (hit) return hit;
  const n = 60, m = 90, [c, x] = canvas(n, m); x.drawImage(cut.img, 0, 0, n, m);
  const px = x.getImageData(0, 0, n, m).data, hull: number[][] = [];
  for (let i = 0; i < n; i++) {
    let y = m - 1; while (y >= 0 && px[(y * n + i) * 4 + 3] < 128) y--;
    if (y < m * 0.55) continue;
    const q = [i / (n - 1), (y + 1) / m];
    while (hull.length > 1) { const [a, b] = hull.slice(-2); if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) < 0) break; hull.pop(); }
    hull.push(q);
  }
  // the bumpers hang above the floor: keep only from the first wheel to the last
  const low = hull.filter((q, i) => q[1] > 0.8 || (i > 0 && i < hull.length - 1)), out = low.length > 1 ? low : [[0.05, 1], [0.95, 1]];
  feet.set(cut.img, out); return out;
}

/** Puts the product on the floor: baseY is where it touches. Contact shadow + soft shadow made from its own outline. */
export function place(ctx: Ctx, cut: Cut, cx: number, baseY: number, w: number, o: { shadow?: number; flip?: boolean; src?: CanvasImageSource; tint?: string } = {}) {
  const h = (w * cut.h) / cut.w, x = cx - w / 2, y = baseY - h, s = o.shadow ?? 0.5;
  if (s > 0) {
    const f = footing(cut).map(([u, v]) => [x + (o.flip ? 1 - u : u) * w, y + v * h]), c = o.tint || "#000000";
    const slab = (lift: number, drop: number, blur: number, alpha: number) => { ctx.save(); ctx.globalAlpha = alpha; ctx.filter = `blur(${w * blur}px)`; poly(ctx, [...f.map(([a, b]) => [a, b - h * lift]), ...[...f].reverse().map(([a, b]) => [a, b + h * drop])], c); ctx.restore(); };
    slab(0.12, 0.055, 0.026, s * 0.6); slab(0.07, 0.008, 0.007, s);
  }
  ctx.save(); ctx.imageSmoothingQuality = "high";
  if (o.flip) { ctx.translate(2 * cx, 0); ctx.scale(-1, 1); }
  ctx.drawImage(o.src || cut.img, x, y, w, h); ctx.restore();
  return { x, y, w, h };
}
/** Width that fits a box, so tall products (a front view) and long ones (a pickup) both sit right. */
export const fitW = (cut: Cut, w: number, h: number) => Math.min(w, (h * cut.w) / cut.h);

type TypeOpt = { size: number; lines?: number; h?: number; fam?: string; weight?: number; color?: string; align?: CanvasTextAlign; lead?: number; min?: number; dry?: boolean; stroke?: number };
/** Sets text as large as the box allows and never leaves one short word alone. (x, y) is the top at the aligned edge. Returns the height used. */
export function type(ctx: Ctx, text: string | undefined | null, x: number, y: number, w: number, o: TypeOpt): number {
  if (!text) return 0;
  text = text.trim();
  const { lines: max = 2, h = 1e9, fam = UI, weight = 700, color = "#000", align = "right", min = 22 } = o;
  let size = o.size, L: string[] = [];
  const lead = Math.max(o.lead ?? 1.26, 1.2); // Arabic tails and dots collide below this
  for (; ; size -= Math.max(1, size * 0.025)) {
    setFont(ctx, weight, size, fam); L = wrap(ctx, text, w);
    if (size <= min || (L.length <= max && L.length * size * lead <= h && L.every((l) => ctx.measureText(l).width <= w))) break;
  }
  if (L.length > 1 && !text.includes("\n")) for (let tw = w; tw > w * 0.45; tw -= w * 0.03) {
    const t = wrap(ctx, text, tw); if (t.length !== L.length) break; L = t;
  }
  // Never discard a caption line, even on a manually entered long paragraph.
  size = Math.min(size, h / Math.max(1, L.length * lead));
  setFont(ctx, weight, size, fam);
  if (!o.dry) {
    ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillStyle = ctx.strokeStyle = color;
    L.forEach((l, i) => { const ly = y + size * lead * (i + 0.5); if (o.stroke) { ctx.lineWidth = o.stroke; ctx.lineJoin = "round"; ctx.strokeText(l, x, ly); } else ctx.fillText(l, x, ly, w); });
  }
  return L.length * size * lead;
}
/** One word or line stretched to an exact width. Returns its size. */
export function span(ctx: Ctx, text: string, w: number, fam: string, weight = 800, max = 900) {
  setFont(ctx, weight, 100, fam);
  const s = Math.min(max, (100 * w) / Math.max(1, ctx.measureText(text).width));
  setFont(ctx, weight, s, fam); return s;
}
/** Real ink box of a line at the current font, so giant type can be placed by its edges. */
export function inkBox(ctx: Ctx, text: string) {
  ctx.textBaseline = "alphabetic"; const m = ctx.measureText(text);
  return { up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent, w: m.width };
}

/** The client's own logo when there is one, otherwise the brand name set in the brand font. tint = one flat colour. */
export function logo(a: Art, x: number, y: number, h: number, align: "right" | "left" | "center", tint?: string | null) {
  const { ctx } = a;
  if (a.logo) h = Math.min(h, 480 * a.logo.height / a.logo.width);
  if (!a.logo) {
    const n = nameOf(a.dna).ar; setFont(ctx, 800, h * 0.8, a.F); ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillStyle = tint || a.p.dark;
    ctx.fillText(n, x, y + h / 2, 480); return Math.min(480, ctx.measureText(n).width);
  }
  const w = (h * a.logo.width) / a.logo.height, lx = align === "right" ? x - w : align === "center" ? x - w / 2 : x;
  if (!tint) { ctx.drawImage(a.logo, lx, y, w, h); return w; }
  const [c, t] = canvas(w * 2, h * 2);
  t.drawImage(a.logo, 0, 0, c.width, c.height); t.globalCompositeOperation = "source-in"; t.fillStyle = tint; t.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(c, lx, y, w, h); return w;
}

/** The symbol for tight spots like an avatar: the client's mark, or the first letter of the name. */
export function mark(a: Art, cx: number, cy: number, s: number, color: string) {
  const { ctx } = a;
  if (!a.mark) { setFont(ctx, 800, s * 0.9, a.F); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = color; ctx.fillText([...nameOf(a.dna).ar][0] || "", cx, cy); return; }
  const k = s / Math.max(a.mark.width, a.mark.height), w = a.mark.width * k, h = a.mark.height * k, [c, t] = canvas(w * 3, h * 3);
  t.drawImage(a.mark, 0, 0, c.width, c.height); t.globalCompositeOperation = "source-in"; t.fillStyle = color; t.fillRect(0, 0, c.width, c.height); ctx.drawImage(c, cx - w / 2, cy - h / 2, w, h);
}

/** Call to action as type and an arrow. Never a fake button on a printed picture. */
export function go(ctx: Ctx, text: string, x: number, y: number, size: number, color: string, align: "right" | "left" = "right") {
  if (!text) return;
  setFont(ctx, 700, size, UI);
  const tw = ctx.measureText(text).width, ar = size * 1.15, gap = size * 0.5, right = align === "right" ? x : x + tw + gap + ar, ax = right - tw - gap;
  ctx.fillStyle = ctx.strokeStyle = color; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(text, right, y);
  ctx.lineWidth = Math.max(3, size * 0.09); ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(ax, y); ctx.lineTo(ax - ar, y);
  ctx.moveTo(ax - ar + size * 0.33, y - size * 0.31); ctx.lineTo(ax - ar, y); ctx.lineTo(ax - ar + size * 0.33, y + size * 0.31); ctx.stroke();
}
export const fill = (ctx: Ctx, c: string | CanvasGradient, x: number, y: number, w: number, h: number) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
export function poly(ctx: Ctx, pts: number[][], c: string | CanvasGradient) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); }
export function line(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, c: string, w = 2, dash: number[] = []) {
  ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
}
export function clip(ctx: Ctx, path: () => void, draw: () => void) { ctx.save(); ctx.beginPath(); path(); ctx.clip(); draw(); ctx.restore(); }
export function turn(ctx: Ctx, cx: number, cy: number, deg: number, draw: () => void) { ctx.save(); ctx.translate(cx, cy); ctx.rotate((deg * Math.PI) / 180); draw(); ctx.restore(); }
export const vgrad = (ctx: Ctx, y0: number, y1: number, stops: [number, string][]) => { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach(([t, c]) => g.addColorStop(t, c)); return g; };
export function mix(a: string, b: string, t: number) {
  const f = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  return "#" + [1, 3, 5].map((i) => Math.round(f(a, i) + (f(b, i) - f(a, i)) * t).toString(16).padStart(2, "0")).join("");
}
export const facts = (d: PostDesign) => (d.facts || []).filter((f) => f?.value);

/** Paper grain. Seeded, so the same design always prints the same. */
export function grain(ctx: Ctx, W: number, H: number, amount = 0.06) {
  const [c, x] = canvas(256, 256), im = x.createImageData(256, 256); let s = 7;
  for (let i = 0; i < im.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = s % 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  x.putImageData(im, 0, 0);
  ctx.save(); ctx.globalAlpha = amount; ctx.globalCompositeOperation = "overlay"; ctx.fillStyle = ctx.createPattern(c, "repeat")!; ctx.fillRect(0, 0, W, H); ctx.restore();
}

function tones(cut: Cut, w: number, stretch = false) {
  const h = Math.round((w * cut.h) / cut.w), [c, x] = canvas(w, h); x.imageSmoothingQuality = "high"; x.drawImage(cut.img, 0, 0, w, h);
  const px = x.getImageData(0, 0, c.width, c.height).data, g = new Float32Array(c.width * c.height), al = new Float32Array(g.length);
  for (let i = 0; i < g.length; i++) { al[i] = px[i * 4 + 3] / 255; g[i] = (0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]) / 255; }
  const on = Array.from(g.filter((_, i) => al[i] > 0.9 && i % 7 === 0)).sort((a, b) => a - b), lo = on[Math.floor(on.length * 0.04)] ?? 0, hi = on[Math.floor(on.length * 0.93)] ?? 1;
  if (stretch) for (let i = 0; i < g.length; i++) g[i] = Math.pow(Math.min(1, Math.max(0, (g[i] - lo) / Math.max(0.05, hi - lo))), 0.62);
  return { g, al, w: c.width, h: c.height };
}
/** The product as a printed halftone: dots grow with darkness, on a rotated screen. */
export function halftone(cut: Cut, w: number, cell: number, color: string, deg = 32) {
  const t = tones(cut, w, true), [c, x] = canvas(t.w, t.h), r = (deg * Math.PI) / 180, cos = Math.cos(r), sin = Math.sin(r), R = Math.hypot(t.w, t.h);
  x.fillStyle = color; x.beginPath();
  for (let u = -R; u < R; u += cell) for (let v = -R; v < R; v += cell) {
    const px = Math.round(u * cos - v * sin), py = Math.round(u * sin + v * cos);
    if (px < 0 || py < 0 || px >= t.w || py >= t.h) continue;
    const i = py * t.w + px; if (t.al[i] < 0.5) continue;
    const k = Math.sqrt(Math.min(1, Math.max(0, 1.06 - t.g[i]))) * cell * 0.72; if (k < 0.5) continue;
    x.moveTo(px + k, py); x.arc(px, py, k, 0, 7);
  }
  x.fill(); return c;
}
/** A technical line drawing of the product, taken from its real edges. */
export function lineart(cut: Cut, w: number, color: string, gain = 3.4) {
  const t = tones(cut, w), [c, x] = canvas(t.w, t.h), im = x.createImageData(t.w, t.h), [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const G = (i: number) => t.g[i] * t.al[i] * 0.8 + t.al[i] * 0.5;
  for (let y = 1; y < t.h - 1; y++) for (let i = 1; i < t.w - 1; i++) {
    const o = y * t.w + i, W = t.w;
    const gx = G(o - W + 1) + 2 * G(o + 1) + G(o + W + 1) - G(o - W - 1) - 2 * G(o - 1) - G(o + W - 1);
    const gy = G(o + W - 1) + 2 * G(o + W) + G(o + W + 1) - G(o - W - 1) - 2 * G(o - W) - G(o - W + 1);
    const e = Math.min(1, Math.max(0, Math.hypot(gx, gy) * gain * 0.42 - 0.16));
    im.data[o * 4] = r; im.data[o * 4 + 1] = g; im.data[o * 4 + 2] = b; im.data[o * 4 + 3] = e * 255;
  }
  x.putImageData(im, 0, 0); return c;
}
export function barcode(ctx: Ctx, x: number, y: number, w: number, h: number, c: string) {
  let s = 11, cx = x; ctx.fillStyle = c;
  while (cx < x + w - 8) { s = (s * 16807) % 2147483647; const b = 2 + (s % 4) * 2; ctx.fillRect(cx, y, Math.min(b, x + w - cx), h); cx += b + 3 + (s % 3) * 2; }
}
/** A strip of masking tape. */
export function tape(ctx: Ctx, cx: number, cy: number, w: number, deg: number, c = "rgba(240,226,180,.82)") {
  turn(ctx, cx, cy, deg, () => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-w / 2, -21); ctx.lineTo(w / 2, -21); for (let i = 0; i < 6; i++) ctx.lineTo(w / 2 + (i % 2 ? 0 : 5), -21 + i * 8.4); ctx.lineTo(-w / 2, 21); for (let i = 0; i < 6; i++) ctx.lineTo(-w / 2 - (i % 2 ? 0 : 5), 21 - i * 8.4); ctx.closePath(); ctx.fill(); });
}
export { lum, rgba, setFont };
