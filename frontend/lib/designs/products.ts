import { onColor, rgba } from "../render";
import { fitW, logo, place, type, type Art, type Design } from "./kit";

// Keep the entire silhouette in frame, even on tall bottles and wide dishes.
function subject(a: Art, cx: number, y: number, w: number, h: number) {
  const width = fitW(a.cut, w, h);
  place(a.ctx, a.cut, cx, y + (h + width * a.cut.h / a.cut.w) / 2, width, { shadow: 0.32 });
}

function signature(a: Art, fg: string) {
  const { ctx, W, T, M, B, post, d } = a;
  logo(a, W - M, T, 54, "right", fg);
  type(ctx, d.badge || post.occasion, M, T, 360, { size: 36, h: 54, lines: 1, color: fg, align: "left" });
  ctx.fillStyle = rgba(fg, 0.36);
  ctx.fillRect(M, B - 82, W - 2 * M, 2);
  type(ctx, post.cta, W - M, B - 60, 420, { size: 36, h: 56, lines: 1, color: fg });
  type(ctx, d.subheadline, M, B - 68, 472, { size: 30, h: 76, weight: 500, color: fg, align: "left" });
}

export const PRODUCTS: Record<string, Design> = {
  product_still: { label: "تصوير استوديو", use: "product still life", cuts: 1, draw: (a) => {
    const { ctx, W, H, T, B, M, F, p, post } = a;
    const light = ctx.createRadialGradient(W * .3, H * .5, 0, W * .3, H * .5, H * .85);
    light.addColorStop(0, "#ffffff"); light.addColorStop(1, p.light);
    ctx.fillStyle = light; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = rgba(a.cut.color, .09); ctx.fillRect(0, 0, W, H);
    const h = type(ctx, post.headline, W / 2, T + 104, W - 2 * M, { size: 124, h: (B - T) * .23, fam: F, color: p.dark, align: "center" });
    const y = T + 146 + h;
    subject(a, W / 2, y, W - 2 * M, B - 150 - y);
    signature(a, p.dark);
  } },
  product_column: { label: "كتالوج", use: "side-by-side catalogue", cuts: 1, draw: (a) => {
    const { ctx, W, H, T, B, M, F, p, post, d } = a;
    ctx.fillStyle = p.light; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = rgba(p.primary, .13); ctx.fillRect(0, T + 102, 505, B - T - 232);
    subject(a, 286, T + 150, 520, B - T - 330);
    const facts = (d.facts || []).slice(0, 2);
    const opt = { size: 98, h: 414, lines: 4, fam: F, color: p.dark };
    const height = type(ctx, post.headline, 0, 0, 416, { ...opt, dry: true });
    let y = (T + B - height - facts.length * 88) / 2;
    y += type(ctx, post.headline, W - M, y, 416, opt) + 28;
    for (const f of facts) {
      ctx.fillStyle = rgba(p.dark, .28); ctx.fillRect(W - M - 416, y, 416, 2);
      type(ctx, [f.label, f.value].join("  ·  "), W - M, y + 14, 416, { size: 34, h: 62, color: p.dark });
      y += 88;
    }
    signature(a, p.dark);
  } },
  product_cover: { label: "غلاف المنتج", use: "full colour cover", cuts: 1, draw: (a) => {
    const { ctx, W, H, T, B, M, F, p, post } = a;
    ctx.fillStyle = p.primary; ctx.fillRect(0, 0, W, H);
    const fg = onColor(p.primary, p.dark, p.light);
    const h = type(ctx, post.headline, W - M, 0, W - 2 * M, { size: 154, h: (B - T) * .27, weight: 800, fam: F, dry: true });
    const y = B - 126 - h;
    subject(a, W / 2, T + 94, W - 64, y - T - 144);
    type(ctx, post.headline, W - M, y, W - 2 * M, { size: 154, h: (B - T) * .27, weight: 800, fam: F, color: fg });
    signature(a, fg);
  } },
};
