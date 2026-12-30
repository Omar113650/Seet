// Design packs by business type. Each pack loads the post's pictures once, then hands them to the chosen design.
import { ensureFont, loadImage, nameOf, palette, type PostLike } from "../render";
import type { Dna, PostDesign } from "../types";
import { PRODUCTS } from "./products";
import { CARS } from "./cars";
import { toCut, UI, type Art, type Cut, type Design } from "./kit";

export const DESIGNS: Record<string, Design> = { ...CARS, ...PRODUCTS };
export const RATIOS: Record<string, number> = { "1:1": 1080, "4:5": 1350, "9:16": 1920 };

const cutCache = new Map<string, Cut | null>();
async function cutOf(url: string, label = ""): Promise<Cut | null> {
  if (!cutCache.has(url)) { const img = await loadImage(url); cutCache.set(url, img ? toCut(img) : null); }
  const c = cutCache.get(url); return c ? { ...c, label } : null;
}

/** Everything a design needs, loaded. null when the post has no usable cut-out, so the caller can fall back. */
export async function loadArt(dna: Dna, post: PostLike): Promise<Omit<Art, "ctx" | "W" | "H" | "tall" | "T" | "B" | "M"> | null> {
  const d: PostDesign = post.design || {}, list = d.cuts?.length ? d.cuts : [];
  const cuts = (await Promise.all(list.slice(0, 6).map((c) => cutOf(c.url, c.label || "")))).filter((c): c is Cut => !!c);
  if (!cuts.length) return null;
  const words = [post.headline, post.cta, d.subheadline, d.badge, nameOf(dna).ar].join(" ");
  const heavy = (f: string) => Promise.all([500, 600, 800, 900].map((w) => document.fonts.load(`${w} 40px "${f}"`, words))).catch(() => null);
  await Promise.all([ensureFont(dna.font_ar, words), ensureFont(UI, words), ensureFont("Amiri", words), heavy(dna.font_ar), heavy(UI)]);
  return { p: palette(dna), dna, post, d, cuts, cut: cuts[0], logo: dna.logo_url ? await loadImage(dna.logo_url) : null, mark: dna.mark_url ? await loadImage(dna.mark_url) : null, F: dna.font_ar };
}

export function paint(ctx: CanvasRenderingContext2D, key: string, H: number, art: NonNullable<Awaited<ReturnType<typeof loadArt>>>) {
  const W = 1080, tall = H > 1500; // stories keep clear of the app's own bars at the top and bottom
  ctx.direction = "rtl";
  DESIGNS[key].draw({ ctx, W, H, tall, T: tall ? 250 : 64, B: H - (tall ? 280 : 60), M: 72, ...art });
}
