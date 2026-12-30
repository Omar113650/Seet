// Designer templates. Each one is a real composition (grid, crop, type scale), drawn with the brand's own colours and font.
// Keys must match TEMPLATES in backend/app/ai/templates.py.
import { brandMark, onColor, rgba, setFont, wrap, type PostLike } from "./render";
import type { Dna, PostDesign } from "./types";

type Pal = { primary: string; secondary: string; accent: string; dark: string; light: string };
export type Scene = {
  ctx: CanvasRenderingContext2D; W: number; H: number; tall: boolean; dna: Dna; p: Pal; post: PostLike; d: PostDesign; img: HTMLImageElement | null;
};
const UI = "IBM Plex Sans Arabic";
type Ctx = CanvasRenderingContext2D;

/** Crop that fills the box. zoom > 1 goes closer; fx/fy choose which part of the photo stays in view. */
function crop(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number, zoom = 1, fx = 0.5, fy = 0.5) {
  const s = Math.max(w / img.width, h / img.height) * zoom;
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (img.width - sw) * fx, (img.height - sh) * fy, sw, sh, x, y, w, h);
}
function clipped(ctx: Ctx, path: () => void, draw: () => void) {
  ctx.save(); ctx.beginPath(); path(); ctx.clip(); draw(); ctx.restore();
}
/** Biggest size at which the text fits the box, by width, line count and height. */
function setType(ctx: Ctx, text: string, fam: string, w: number, h: number, max: number, maxLines: number, lead = 1.2, weight = 700) {
  let size = max, lines: string[] = [];
  for (; size > 20; size -= 2) {
    setFont(ctx, weight, size, fam);
    lines = wrap(ctx, text, w);
    if (lines.length <= maxLines && lines.length * size * lead <= h && lines.every((l) => ctx.measureText(l).width <= w)) break;
  }
  setFont(ctx, weight, size, fam);
  lines = balance(ctx, wrap(ctx, text, w), text, w);
  return { size, lines, width: w, height: lines.length * size * lead, lead };
}
/** Avoids a single short word alone on the last line. */
function balance(ctx: Ctx, lines: string[], text: string, w: number) {
  if (lines.length < 2 || text.includes("\n")) return lines;
  let best = lines;
  for (let tw = w; tw > w * 0.45; tw -= w * 0.04) {
    const t = wrap(ctx, text, tw);
    if (t.length !== lines.length) break;
    best = t;
  }
  return best;
}
function paint(ctx: Ctx, t: { size: number; lines: string[]; lead: number; width?: number }, fam: string, x: number, y: number, align: CanvasTextAlign, color: string | ((i: number) => string), weight = 700) {
  setFont(ctx, weight, t.size, fam);
  ctx.textAlign = align; ctx.textBaseline = "middle";
  t.lines.forEach((l, i) => {
    ctx.fillStyle = typeof color === "string" ? color : color(i);
    ctx.fillText(l, x, y + t.size * t.lead * (i + 0.5), t.width);
  });
}
function small(ctx: Ctx, text: string, x: number, y: number, w: number, size: number, color: string, align: CanvasTextAlign = "right", weight = 500, maxLines = 2) {
  if (!text) return 0;
  const t = setType(ctx, text, UI, w, size * 1.5 * maxLines, size, maxLines, 1.5, weight);
  paint(ctx, t, UI, x, y, align, color, weight);
  return t.height;
}
/** Call to action as plain type with an arrow, the way print work does it. No pill button drawn on an image. */
function action(ctx: Ctx, text: string, x: number, y: number, size: number, color: string, align: "right" | "left" = "right") {
  if (!text) return;
  setFont(ctx, 700, size, UI);
  const tw = Math.min(300, ctx.measureText(text).width), arrow = size * 1.1, gap = size * 0.45;
  const right = align === "right" ? x : x + tw + gap + arrow;
  ctx.fillStyle = color; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText(text, right, y, tw);
  const ax = right - tw - gap;
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, size * 0.09); ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(ax, y); ctx.lineTo(ax - arrow, y);
  ctx.moveTo(ax - arrow + size * 0.34, y - size * 0.32); ctx.lineTo(ax - arrow, y); ctx.lineTo(ax - arrow + size * 0.34, y + size * 0.32); ctx.stroke();
}
function shade(ctx: Ctx, W: number, y0: number, y1: number, color: string, a0: number, a1: number) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (let i = 0; i <= 8; i++) { const t = i / 8, e = t * t * (3 - 2 * t); g.addColorStop(t, rgba(color, a0 + (a1 - a0) * e)); }
  ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
}
const facts = (d: PostDesign) => (d.facts || []).filter((f) => f?.value && f?.label).slice(0, 3);

export const TEMPLATES: Record<string, { label: string; needsPhoto: boolean; draw: (s: Scene) => void }> = {
  folio: { label: "صورة وتوقيع", needsPhoto: true, draw: ({ ctx, W, H, tall, dna, p, post, d, img }) => {
    const M = 64, top = tall ? 240 : 62, base = H - (tall ? 290 : 70), x = W - M, w = W - M * 2;
    ctx.fillStyle = p.light; ctx.fillRect(0, 0, W, H);
    brandMark(ctx, dna, x, top + 18, p.dark, "right", 38);
    small(ctx, d.badge || post.occasion, M, top - 6, 375, 32, p.dark, "left", 600, 1);
    const head = setType(ctx, post.headline, dna.font_ar, w, tall ? 256 : 204, tall ? 116 : 96, 2, 1.24);
    paint(ctx, head, dna.font_ar, x, top + 84, "right", p.dark);
    const y = top + 120 + head.height;
    crop(ctx, img!, 0, y, W, base - y - 92);
    small(ctx, d.subheadline || "", x, base - 54, w * .57, 32, p.dark, "right", 500, 2);
    action(ctx, post.cta, M, base - 6, 34, p.dark, "left");
  } },
  dispatch: { label: "رسالة من البراند", needsPhoto: false, draw: ({ ctx, W, H, tall, dna, p, post, d }) => {
    const M = 84, top = tall ? 260 : 90, base = H - (tall ? 310 : 96), w = W - 2 * M, x = W - M;
    ctx.fillStyle = p.light; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = p.primary; ctx.fillRect(W - 24, 0, 24, H);
    brandMark(ctx, dna, x, top + 18, p.dark, "right", 42);
    small(ctx, d.badge || post.occasion, M, top - 10, 380, 36, p.dark, "left", 700, 1);
    const head = setType(ctx, post.headline, dna.font_ar, w, (base - top) * .52, tall ? 176 : 142, 3, 1.26);
    const y = (base + top - head.height - (d.subheadline ? 120 : 0)) / 2;
    paint(ctx, head, dna.font_ar, x, y, "right", p.dark);
    small(ctx, d.subheadline || "", x, y + head.height + 32, w, 44, rgba(p.dark, .8));
    ctx.fillStyle = p.primary; ctx.fillRect(M, base - 84, w, 4);
    action(ctx, post.cta, x, base - 8, 38, p.dark);
  } },

  // One big photo, one big line of type at the top. Food, places, people.
  poster: { label: "بوستر سينمائي", needsPhoto: true, draw: ({ ctx, W, H, tall, dna, p, post, d, img }) => {
    crop(ctx, img!, 0, 0, W, H, 1, 0.5, 0.6);
    const M = 72, top = tall ? 210 : M;
    const t = setType(ctx, post.headline, dna.font_ar, W - 2 * M, H * 0.34, tall ? 190 : 158, 2, 1.16);
    const words = top + t.height + (d.subheadline ? (tall ? 170 : 130) : 20); // the shade holds until the last line of type
    ctx.fillStyle = rgba(p.dark, 0.72); ctx.fillRect(0, 0, W, words * 0.8);
    shade(ctx, W, words * 0.8, Math.min(H * 0.8, words * 1.5), p.dark, 0.72, 0);
    shade(ctx, W, H * (tall ? 0.68 : 0.74), H * (tall ? 0.86 : 0.94), p.dark, 0, 0.84);
    const floor = H * (tall ? 0.86 : 0.94); ctx.fillStyle = rgba(p.dark, 0.84); ctx.fillRect(0, floor, W, H - floor);
    paint(ctx, t, dna.font_ar, W - M, top, "right", p.light);
    small(ctx, d.subheadline || "", W - M, top + t.height + 14, W * 0.7, tall ? 44 : 36, rgba(p.light, 0.9));
    const by = H - (tall ? 230 : M + 10);
    brandMark(ctx, dna, W - M, by, p.light, "right", 40);
    action(ctx, post.cta, M, by, 36, p.accent, "left");
  } },

  // Tall arch window with the photo, type beside it. Property, clinics, premium.
  arch: { label: "قوس معماري", needsPhoto: true, draw: ({ ctx, W, H, tall, dna, p, post, d, img }) => {
    ctx.fillStyle = p.light; ctx.fillRect(0, 0, W, H);
    const aw = tall ? W - 220 : 500, ax = tall ? 110 : 64, ay = tall ? 200 : 90, ah = tall ? H * 0.5 : H - ay;
    clipped(ctx, () => { const r = aw / 2; ctx.moveTo(ax, ay + ah); ctx.lineTo(ax, ay + r); ctx.arc(ax + r, ay + r, r, Math.PI, 0); ctx.lineTo(ax + aw, ay + ah); ctx.closePath(); },
      () => crop(ctx, img!, ax, ay, aw, ah));
    const M = 72, x = W - M, w = tall ? W - 2 * M : W - ax - aw - M - 44;
    if (tall) {
      const t = setType(ctx, post.headline, dna.font_ar, w, 330, 118, 2, 1.22);
      const y = ay + ah + 60;
      paint(ctx, t, dna.font_ar, x, y, "right", p.dark);
      const sh = small(ctx, d.subheadline || "", x, y + t.height + 12, w, 42, rgba(p.dark, 0.72));
      action(ctx, post.cta, x, y + t.height + sh + 74, 40, p.primary);
      brandMark(ctx, dna, x, 120, p.dark, "right", 44);
    } else {
      brandMark(ctx, dna, x, M + 26, p.dark, "right", 34);
      const t = setType(ctx, post.headline, dna.font_ar, w, 440, 100, 4, 1.24);
      const y = 250;
      ctx.fillStyle = p.primary; ctx.fillRect(x - 64, y - 34, 64, 6);
      paint(ctx, t, dna.font_ar, x, y, "right", p.dark);
      small(ctx, d.subheadline || "", x, y + t.height + 16, w, 32, rgba(p.dark, 0.72), "right", 500, 3);
      action(ctx, post.cta, x, H - M - 16, 34, p.primary);
    }
  } },

  // Magazine page: photo bleeds off one side, a quiet column of type on the other.
  editorial: { label: "صفحة مجلة", needsPhoto: true, draw: ({ ctx, W, H, tall, dna, p, post, d, img }) => {
    const M = 68;
    ctx.fillStyle = p.light; ctx.fillRect(0, 0, W, H);
    if (tall) {
      const ph = H * 0.56; crop(ctx, img!, 0, 0, W, ph);
      const t = setType(ctx, post.headline, dna.font_ar, W - 2 * M, 380, 140, 3, 1.2);
      paint(ctx, t, dna.font_ar, W - M, ph + 70, "right", p.dark);
      small(ctx, d.subheadline || "", W - M, ph + 90 + t.height, W - 2 * M, 44, rgba(p.dark, 0.72));
      brandMark(ctx, dna, W - M, H - 230, p.dark, "right", 42); action(ctx, post.cta, M, H - 230, 40, p.primary, "left");
      return;
    }
    const pw = 560; crop(ctx, img!, 0, 0, pw, H);
    const x = W - M, w = W - pw - M - 48;
    brandMark(ctx, dna, x, M + 18, p.dark, "right", 32);
    ctx.fillStyle = rgba(p.dark, 0.25); ctx.fillRect(pw + 48, M + 66, w, 2);
    if (d.badge || post.occasion) small(ctx, d.badge || post.occasion, x, M + 88, w, 28, p.primary, "right", 700, 1);
    const t = setType(ctx, post.headline, dna.font_ar, w, 420, 92, 4, 1.25);
    const sH = d.subheadline ? 150 : 0, y = H - M - 90 - sH - t.height;
    paint(ctx, t, dna.font_ar, x, y, "right", p.dark);
    small(ctx, d.subheadline || "", x, y + t.height + 14, w, 31, rgba(p.dark, 0.72), "right", 500, 3);
    ctx.fillStyle = rgba(p.dark, 0.25); ctx.fillRect(pw + 48, H - M - 62, w, 2);
    action(ctx, post.cta, x, H - M - 14, 32, p.primary);
  } },

  // Photo on top, a solid data panel under it. Cars, property, devices. Facts come from the business, never invented.
  spec: { label: "مواصفات وأرقام", needsPhoto: true, draw: ({ ctx, W, H, tall, dna, p, post, d, img }) => {
    const M = 68, fs = facts(d), panel = tall ? H * (fs.length ? 0.45 : 0.4) : fs.length ? 430 : 350, ph = H - panel;
    crop(ctx, img!, 0, 0, W, ph + 2, 1, 0.5, 0.55);
    shade(ctx, W, 0, 200, p.dark, 0.6, 0);
    brandMark(ctx, dna, W - M, tall ? 210 : M + 8, p.light, "right", 38);
    ctx.fillStyle = p.dark; ctx.fillRect(0, ph, W, panel);
    const fg = p.light;
    if (d.badge) {
      setFont(ctx, 800, 44, UI); const bw = ctx.measureText(d.badge).width + 56;
      ctx.fillStyle = p.accent; ctx.fillRect(M, ph - 43, bw, 86);
      ctx.fillStyle = onColor(p.accent, p.dark, p.light); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(d.badge, M + bw / 2, ph + 2);
    }
    const t = setType(ctx, post.headline, dna.font_ar, W - 2 * M, tall ? 260 : 110, tall ? 116 : 84, tall ? 2 : 1, 1.25);
    let y = ph + (d.badge ? 62 : 44);
    paint(ctx, t, dna.font_ar, W - M, y, "right", fg); y += t.height;
    y += small(ctx, d.subheadline || "", W - M, y, W - 2 * M, tall ? 42 : 32, rgba(fg, 0.78), "right", 500, tall ? 2 : 1) + 22;
    if (fs.length) {
      const cw = (W - 2 * M) / 3;
      ctx.fillStyle = rgba(fg, 0.28); ctx.fillRect(M, y, W - 2 * M, 2);
      fs.forEach((f, i) => {
        const x = W - M - i * cw;
        const v = setType(ctx, f.value, dna.font_ar, cw - 30, 70, tall ? 58 : 48, 1, 1.3);
        paint(ctx, v, dna.font_ar, x, y + 18, "right", p.accent);
        small(ctx, f.label, x, y + 18 + v.height, cw - 30, tall ? 32 : 26, rgba(fg, 0.75), "right", 500, 1);
      });
      y += 250;
    }
    if (tall) action(ctx, post.cta, W - M, Math.max(y + 40, H - 250), 42, p.accent);
    else if (!fs.length) action(ctx, post.cta, W - M, y + 26, 36, p.accent);
  } },

  // The product on a flat colour field, inside a big circle that runs off the edge.
  stage: { label: "المنتج على مسرح", needsPhoto: true, draw: ({ ctx, W, H, tall, dna, p, post, d, img }) => {
    ctx.fillStyle = p.primary; ctx.fillRect(0, 0, W, H);
    const fg = onColor(p.primary, p.dark, p.light), M = 72;
    const r = tall ? 560 : 400, cx = tall ? W * 0.42 : 330, cy = tall ? H - 560 : H - 290;
    ctx.beginPath(); ctx.arc(cx, cy, r + 34, 0, 7); ctx.strokeStyle = rgba(fg, 0.35); ctx.lineWidth = 3; ctx.stroke();
    clipped(ctx, () => ctx.arc(cx, cy, r, 0, 7), () => crop(ctx, img!, cx - r, cy - r, 2 * r, 2 * r));
    const top = tall ? 210 : M;
    const t = setType(ctx, post.headline, dna.font_ar, W - 2 * M, tall ? 380 : 250, tall ? 170 : 128, 2, 1.16);
    paint(ctx, t, dna.font_ar, W - M, top, "right", fg);
    if (tall) small(ctx, d.subheadline || "", W - M, top + t.height + 16, W * 0.75, 44, rgba(fg, 0.9));
    else small(ctx, d.subheadline || "", W - M, H - 330, 240, 32, rgba(fg, 0.95), "right", 500, 4);
    if (d.badge) {
      const bx = tall ? W - 190 : W - 236, by = tall ? cy - r + 30 : H - 440, br = tall ? 140 : 106;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.fillStyle = p.accent; ctx.fill();
      const b = setType(ctx, d.badge, dna.font_ar, br * 1.5, br * 1.4, 58, 2, 1.2);
      paint(ctx, b, dna.font_ar, bx, by - b.height / 2, "center", onColor(p.accent, p.dark, p.light));
    }
    brandMark(ctx, dna, W - M, tall ? 130 : H - M - 6, fg, "right", 38);
  } },

  // One wide shot plus two close-ups of the same photo. Texture, craft, detail.
  collage: { label: "كولاج تفاصيل", needsPhoto: true, draw: ({ ctx, W, H, tall, dna, p, post, d, img }) => {
    ctx.fillStyle = p.secondary; ctx.fillRect(0, 0, W, H);
    const fg = onColor(p.secondary, p.dark, p.light), g = 14, M = 60;
    const gh = tall ? H * 0.58 : 640, big = Math.round(W * 0.64);
    crop(ctx, img!, 0, 0, big, gh);
    crop(ctx, img!, big + g, 0, W - big - g, (gh - g) / 2, 2.1, 0.35, 0.35);
    crop(ctx, img!, big + g, (gh + g) / 2, W - big - g, (gh - g) / 2, 2.6, 0.62, 0.68);
    const t = setType(ctx, post.headline, dna.font_ar, W - 2 * M, tall ? 320 : 210, tall ? 130 : 92, 2, 1.18);
    const y = gh + (tall ? 60 : 38);
    paint(ctx, t, dna.font_ar, W - M, y, "right", fg);
    small(ctx, d.subheadline || "", W - M, y + t.height + 8, W - 2 * M, tall ? 42 : 32, rgba(fg, 0.85), "right", 500, tall ? 2 : 1);
    const by = H - (tall ? 220 : M);
    brandMark(ctx, dna, W - M, by, fg, "right", 36); action(ctx, post.cta, M, by, 34, p.accent, "left");
  } },

  // Price first: photo with a solid band that carries the number.
  price: { label: "السعر بطل", needsPhoto: true, draw: ({ ctx, W, H, tall, dna, p, post, d, img }) => {
    const band = tall ? 520 : 300, y0 = H - band - (tall ? 160 : 0), M = 60;
    crop(ctx, img!, 0, 0, W, tall ? H : y0 + 2, 1, 0.5, 0.5);
    shade(ctx, W, 0, 210, p.dark, 0.6, 0); brandMark(ctx, dna, W - M, tall ? 200 : M + 10, p.light, "right", 40);
    ctx.fillStyle = p.accent; ctx.fillRect(0, y0, W, band);
    const fg = onColor(p.accent, p.dark, p.light), split = d.badge ? 370 : 0;
    if (d.badge) {
      ctx.fillStyle = p.dark; ctx.fillRect(0, y0, split, band);
      const b = setType(ctx, d.badge, dna.font_ar, split - 60, band - 60, 120, 2, 1.12);
      paint(ctx, b, dna.font_ar, split / 2, y0 + (band - b.height) / 2, "center", p.accent);
    }
    const w = W - split - 2 * M, t = setType(ctx, post.headline, dna.font_ar, w, band * 0.56, tall ? 110 : 82, 2, 1.18);
    const sub = d.subheadline ? (tall ? 60 : 48) : 0, y = y0 + (band - t.height - sub) / 2;
    paint(ctx, t, dna.font_ar, W - M, y, "right", fg);
    small(ctx, d.subheadline || "", W - M, y + t.height + 4, w, tall ? 40 : 30, rgba(fg, 0.85), "right", 600, 1);
  } },

  // Coupon with torn edges. Offers without a photo.
  ticket: { label: "كوبون عرض", needsPhoto: false, draw: ({ ctx, W, H, tall, dna, p, post, d }) => {
    ctx.fillStyle = p.primary; ctx.fillRect(0, 0, W, H);
    const fg0 = onColor(p.primary, p.dark, p.light), M = 72, tw = W - 2 * M, th = tall ? 1050 : 690, ty = (H - th) / 2 + 20, cut = ty + th * 0.62;
    brandMark(ctx, dna, W / 2, tall ? 270 : 98, fg0, "center", 40);
    ctx.beginPath(); ctx.moveTo(M, ty); ctx.lineTo(M + tw, ty); ctx.lineTo(M + tw, cut - 34); ctx.arc(M + tw, cut, 34, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(M + tw, ty + th);
    const n = 24, z = tw / n; for (let i = 0; i < n; i++) { ctx.lineTo(M + tw - z * (i + 0.5), ty + th - 20); ctx.lineTo(M + tw - z * (i + 1), ty + th); }
    ctx.lineTo(M, cut + 34); ctx.arc(M, cut, 34, Math.PI / 2, -Math.PI / 2, true); ctx.closePath();
    ctx.fillStyle = p.light; ctx.fill();
    ctx.setLineDash([4, 16]); ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.strokeStyle = rgba(p.dark, 0.4);
    ctx.beginPath(); ctx.moveTo(M + 60, cut); ctx.lineTo(M + tw - 60, cut); ctx.stroke(); ctx.setLineDash([]);
    const b = setType(ctx, d.badge || post.headline, dna.font_ar, tw - 110, cut - ty - 70, tall ? 260 : 220, 2, 1.08);
    paint(ctx, b, dna.font_ar, W / 2, ty + (cut - ty - b.height) / 2, "center", p.primary);
    const h = d.badge ? setType(ctx, post.headline, dna.font_ar, tw - 110, 160, tall ? 84 : 66, 2, 1.2) : { size: 0, lines: [], height: 0, lead: 1 };
    const low = ty + th - 20 - cut, sh = d.subheadline ? 52 : 0, y = cut + (low - h.height - sh) / 2;
    if (h.size) paint(ctx, h, dna.font_ar, W / 2, y, "center", p.dark);
    small(ctx, d.subheadline || "", W / 2, y + h.height + 4, tw - 110, 34, rgba(p.dark, 0.75), "center", 500, 1);
    small(ctx, post.cta, W / 2, ty + th + 30, tw, 36, fg0, "center", 700, 1);
  } },

  // Pure typography: every line stretched to the full width, like a gig poster.
  typewall: { label: "حائط كلام", needsPhoto: false, draw: ({ ctx, W, H, tall, dna, p, post, d }) => {
    ctx.fillStyle = p.accent; ctx.fillRect(0, 0, W, H);
    const fg = onColor(p.accent, p.dark, p.light), M = 64, w = W - 2 * M, words = post.headline.split(/\s+/).filter(Boolean);
    const rows = Math.min(words.length, words.length > 4 ? 3 : 2), lines: string[] = [];
    const total = words.join("").length; let i = 0;
    for (let r = 0; r < rows; r++) {
      let line = words[i++] || "";
      while (i < words.length - (rows - r - 1) && (line.replace(/\s/g, "").length < total / rows - 1 || r === rows - 1)) line += ` ${words[i++]}`;
      lines.push(line);
    }
    const top = tall ? 330 : 170, box = H - top - (tall ? 420 : 200);
    let sizes = lines.map((l) => { setFont(ctx, 800, 100, dna.font_ar); return Math.min(tall ? 420 : 330, (100 * w) / ctx.measureText(l).width); });
    const need = sizes.reduce((a, s) => a + s * 1.12, 0), k = Math.min(1, box / need); sizes = sizes.map((s) => s * k);
    let y = top + (box - need * k) / 2;
    lines.forEach((l, r) => { setFont(ctx, 800, sizes[r], dna.font_ar); ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillStyle = fg; ctx.fillText(l, W - M, y + sizes[r] * 0.56); y += sizes[r] * 1.12; });
    ctx.fillStyle = fg; ctx.fillRect(M, top - 46, w, 5); ctx.fillRect(M, H - (tall ? 360 : 158), w, 5);
    brandMark(ctx, dna, W - M, top - 92, fg, "right", 40);
    small(ctx, d.subheadline || "", W - M, H - (tall ? 330 : 134), w * 0.62, tall ? 42 : 32, fg, "right", 600, 2);
    action(ctx, post.cta, M, H - (tall ? 290 : 96), 34, fg, "left");
  } },
};
