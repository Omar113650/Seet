// 30 car-dealer designs. Each one is a different idea with its own composition, not a recolour of another.
// Everything is drawn from the brand's colours, the car's own cut-out and the post's real text. No figure is ever made up here.
import { barcode, clip, facts, fill, fitW, go, grain, halftone, ink, inkBox, line, lineart, logo, mark, mix, place, poly, rgba, setFont, silhouette, span, tape, turn, type, UI, vgrad, type Art, type Cut, type Design } from "./kit";

const nm = (a: Art, c: Cut = a.cut) => c.label || a.post.headline.split(/\s+/)[0];
const at = (a: Art, i: number) => a.cuts[i % a.cuts.length];
const box = (a: Art, x: number, y: number, w: number, h: number, r: number, c: string) => { a.ctx.beginPath(); a.ctx.roundRect(x, y, w, h, r); a.ctx.fillStyle = c; a.ctx.fill(); };
/** Standard sign-off row: logo on one side, action on the other. */
function sign(a: Art, color: string, o: { y?: number; logoTint?: string | null; act?: string; h?: number } = {}) {
  const h = o.h || 62, y = o.y ?? a.B - h;
  logo(a, a.W - a.M, y, h, "right", o.logoTint === undefined ? color : o.logoTint);
  go(a.ctx, a.post.cta, a.M, y + h / 2, 33, o.act || color, "left");
}

export const CARS: Record<string, Design> = {
  car_giant: { label: "اسم عملاق ورا العربية", use: "one hero car; its short name fills the whole width behind it", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, p.primary, 0, 0, W, H);
    const base = B - (a.tall ? 330 : 190), cw = fitW(cut, 1010, H * 0.5), ch = (cw * cut.h) / cut.w;
    const word = nm(a), s = span(ctx, word, W - 70, a.F, 900, 620), ib = inkBox(ctx, word);
    ctx.textAlign = "center"; ctx.fillStyle = p.light; ctx.fillText(word, W / 2, Math.max(T + ib.up + 100, base - ch * 1.0));
    void s;
    fill(ctx, vgrad(ctx, base - 60, H, [[0, rgba(p.dark, 0)], [1, rgba(p.dark, 0.5)]]), 0, base - 60, W, H - base + 60);
    place(ctx, cut, W / 2, base, cw, { shadow: 0.75 });
    logo(a, W - M, T, 60, "right", p.light);
    if (d.badge) type(ctx, d.badge, M, T + 6, 420, { size: 34, lines: 1, align: "left", color: p.accent });
    type(ctx, a.post.headline, W - M, base + 44, W * 0.6, { size: 46, lines: 2, fam: a.F, color: p.light });
    go(ctx, a.post.cta, M, base + 84, 33, p.accent, "left");
  } },

  car_gauge: { label: "عداد القرار", use: "a push to decide; the needle moves from hesitation to the answer", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, p.dark, 0, 0, W, H);
    const cx = W / 2, R = H < 1200 ? 400 : 430, cy = T + (H < 1200 ? 30 : 92) + R, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
    ctx.lineCap = "butt";
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, an = a0 + (a1 - a0) * t, big = i % 10 === 0, hot = t > 0.83, r0 = R - (big ? 62 : 34);
      ctx.strokeStyle = hot ? p.accent : rgba(p.light, big ? 0.95 : 0.4); ctx.lineWidth = big ? 9 : 4;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0); ctx.lineTo(cx + Math.cos(an) * R, cy + Math.sin(an) * R); ctx.stroke();
    }
    ctx.lineWidth = 12; ctx.strokeStyle = p.accent; ctx.beginPath(); ctx.arc(cx, cy, R + 20, a0 + (a1 - a0) * 0.83, a1); ctx.stroke();
    ["بفكّر", "بقارن", "بجرّب", "قررت"].forEach((w, i) => {
      const an = a0 + (a1 - a0) * [0.06, 0.33, 0.62, 0.925][i], r = R - 118;
      setFont(ctx, i === 3 ? 800 : 500, i === 3 ? 42 : 32, UI); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = i === 3 ? p.accent : rgba(p.light, 0.7);
      ctx.fillText(w, cx + Math.cos(an) * r, cy + Math.sin(an) * r);
    });
    type(ctx, a.post.headline, cx, cy - R * (H < 1200 ? 0.52 : 0.44), R * 1.05, { size: 84, lines: 2, h: R * 0.5, fam: a.F, align: "center", color: p.light });
    const na = a0 + (a1 - a0) * 0.845; ctx.save(); ctx.translate(cx, cy); ctx.rotate(na);
    poly(ctx, [[R * 0.5, -13], [R - 8, -3], [R - 8, 3], [R * 0.5, 13]], p.accent); ctx.restore();
    const base = B - (a.tall ? 240 : 112), cw = fitW(cut, 900, H < 1200 ? 300 : H * 0.36);
    fill(ctx, vgrad(ctx, cy + R * 0.1, base, [[0, rgba(p.dark, 0)], [0.75, p.dark]]), 0, cy + R * 0.1, W, H);
    const g = ctx.createRadialGradient(cx, base, 10, cx, base, 560); g.addColorStop(0, rgba(p.primary, 0.75)); g.addColorStop(1, rgba(p.primary, 0)); fill(ctx, g, 0, base - 560, W, 1120);
    place(ctx, cut, cx, base, cw, { shadow: 0.9 });
    if (a.tall) type(ctx, d.subheadline, cx, base + 50, 800, { size: 40, align: "center", color: rgba(p.light, 0.8) });
    sign(a, p.light, { act: p.accent });
  } },

  car_roadsign: { label: "لوحة الطريق", use: "several models or services; each becomes an exit on a highway sign", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, vgrad(ctx, 0, H, [[0, mix(p.light, p.primary, 0.2)], [0.75, p.light]]), 0, 0, W, H);
    const base = B - 112, sy = T, sh = (base - sy) * 0.6, sx = 58, sw = W - 116;
    [[W * 0.27], [W * 0.73]].forEach(([x]) => { fill(ctx, "#8A929E", x - 13, sy + 20, 26, base - sy - 60); fill(ctx, "#B9C0CA", x - 13, sy + 20, 9, base - sy - 60); });
    box(a, sx, sy, sw, sh, 30, "#fff"); box(a, sx + 9, sy + 9, sw - 18, sh - 18, 23, p.primary);
    type(ctx, a.post.headline, W - sx - 52, sy + 40, sw - 104, { size: 66, lines: 1, fam: a.F, color: "#fff" });
    line(ctx, sx + 9, sy + 142, W - sx - 9, sy + 142, "#fff", 6);
    const rows = (a.cuts.length > 1 ? a.cuts.map((c) => ({ value: nm(a, c), label: "" })) : facts(d)).slice(0, 3), rh = (sh - 160) / rows.length;
    rows.forEach((r, i) => {
      const y = sy + 150 + rh * (i + 0.5), ax = W - sx - 98, s = Math.min(44, rh * 0.32);
      turn(ctx, ax, y, [0, -45, -90][i] ?? 0, () => { ctx.strokeStyle = "#fff"; ctx.lineWidth = s * 0.34; ctx.lineCap = "butt"; ctx.lineJoin = "miter"; ctx.beginPath(); ctx.moveTo(0, s); ctx.lineTo(0, -s * 0.7); ctx.moveTo(-s * 0.72, -s * 0.1); ctx.lineTo(0, -s * 0.88); ctx.lineTo(s * 0.72, -s * 0.1); ctx.stroke(); });
      type(ctx, r.value, W - sx - 176, y - rh * 0.34, sw * 0.52, { size: Math.min(74, rh * 0.56), lines: 1, fam: a.F, weight: 700, color: "#fff" });
      type(ctx, r.label, sx + 50, y - 26, sw * 0.32, { size: 38, lines: 1, align: "left", weight: 600, color: p.accent });
    });
    fill(ctx, mix(p.dark, "#808890", 0.25), 0, base - 52, W, H); line(ctx, 0, base + 40, W, base + 40, p.accent, 9, [90, 54]);
    place(ctx, cut, W * 0.5, base + 8, fitW(cut, 760, (base - sy) * 0.44), { shadow: 0.8 });
    sign(a, p.light, { h: 54, act: p.accent });
  } },

  car_blueprint: { label: "من الرسم للطريق", use: "engineering, inspection, what is inside; half drawing, half car", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a, bg = mix(p.primary, p.dark, 0.42);
    fill(ctx, bg, 0, 0, W, H);
    for (let i = 0; i <= W; i += 36) line(ctx, i, 0, i, H, rgba(p.light, i % 180 === 0 ? 0.17 : 0.07), 1.5);
    for (let i = 0; i <= H; i += 36) line(ctx, 0, i, W, i, rgba(p.light, i % 180 === 0 ? 0.17 : 0.07), 1.5);
    const hh = type(ctx, a.post.headline, W - M, T, W - 2 * M, { size: 124, lines: 2, h: H * 0.25, fam: a.F, color: p.light, lead: 1.14 });
    type(ctx, d.subheadline, W - M, T + hh + 10, W * 0.7, { size: 36, lines: 2, weight: 500, color: rgba(p.light, 0.8) });
    const cw = fitW(cut, 960, H * 0.4), ch = (cw * cut.h) / cut.w, base = B - 210, x = W / 2 - cw / 2, y = base - ch, mid = x + cw * 0.5;
    ctx.drawImage(lineart(cut, cw, "#FFFFFF"), x, y);
    clip(ctx, () => ctx.rect(mid, 0, W, H), () => { fill(ctx, bg, mid, y - 10, W, ch + 20); for (let i = 0; i <= W; i += 36) line(ctx, i, y - 10, i, base + 10, rgba(p.light, 0.07), 1.5); place(ctx, cut, W / 2, base, cw, { shadow: 0.7 }); });
    line(ctx, mid, y - 46, mid, base + 40, p.accent, 5);
    const dim = (x0: number, x1: number, yy: number, t: string) => { line(ctx, x0, yy, x1, yy, rgba(p.light, 0.8), 2); [x0, x1].forEach((q) => line(ctx, q, yy - 14, q, yy + 14, rgba(p.light, 0.8), 2)); setFont(ctx, 600, 28, UI); const tw = ctx.measureText(t).width; fill(ctx, bg, (x0 + x1) / 2 - tw / 2 - 14, yy - 20, tw + 28, 40); ctx.fillStyle = p.light; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(t, (x0 + x1) / 2, yy); };
    const f = facts(d); dim(x, mid, base + 64, f[0]?.value || "على الورق"); dim(mid, x + cw, base + 64, f[1]?.value || "على الطريق");
    sign(a, p.light, { act: p.accent });
  } },

  car_plate: { label: "اللوحة هي العنوان", use: "a short line of 1-3 words, set as a giant number plate", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, p.accent, 0, 0, W, H); const fg = ink(p.accent, p);
    const ph = a.tall ? 420 : 350, py = T + 100, px = 54, pw = W - 108;
    logo(a, W - M, T, 58, "right", fg); type(ctx, d.badge, M, T + 4, 460, { size: 34, lines: 1, align: "left", color: fg });
    box(a, px + 8, py + 14, pw, ph, 38, rgba(p.dark, 0.25)); box(a, px, py, pw, ph, 38, "#FBFBF8");
    ctx.strokeStyle = p.dark; ctx.lineWidth = 9; ctx.beginPath(); ctx.roundRect(px + 15, py + 15, pw - 30, ph - 30, 26); ctx.stroke();
    fill(ctx, p.primary, px + 19, py + 19, 118, ph - 38); mark(a, px + 78, py + ph - 72, 72, "#fff");
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(px + 78, py + 78, 26, 0, 7); ctx.fill();
    const tw = pw - 220, s = Math.min(span(ctx, a.post.headline, tw, a.F, 800, 250), 250); setFont(ctx, 800, s, a.F);
    ctx.fillStyle = p.dark; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(a.post.headline, px + 137 + (pw - 152) / 2, py + ph / 2 + 8);
    [[px + pw * 0.3, py + 44], [px + pw * 0.8, py + 44], [px + pw * 0.3, py + ph - 44], [px + pw * 0.8, py + ph - 44]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fillStyle = "#B7BCC4"; ctx.fill(); });
    const base = B - 126; place(ctx, cut, W / 2, base, fitW(cut, 980, base - py - ph + 24), { shadow: 0.6 });
    type(ctx, d.subheadline, W - M, B - 66, W * 0.56, { size: 35, lines: 2, h: 80, weight: 600, color: fg }); go(ctx, a.post.cta, M, B - 34, 33, fg, "left");
  } },

  car_parking: { label: "مكانها محجوز", use: "an invitation: there is an empty place waiting at the customer's home", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a, g0 = mix(p.dark, "#5E6673", 0.45);
    fill(ctx, vgrad(ctx, 0, H, [[0, mix(g0, "#000000", 0.25)], [1, g0]]), 0, 0, W, H); grain(ctx, W, H, 0.3);
    const vy = T + (a.tall ? 330 : 250), by = H, base = B - (a.tall ? 150 : 124), P = (t: number, x: number) => [W / 2 + (x - W / 2) * (0.52 + 0.48 * t), vy + (by - vy) * t];
    [[-160, -128], [98, 132], [948, 982], [1208, 1240]].forEach(([x0, x1]) => poly(ctx, [P(0, x0), P(0, x1), P(1, x1), P(1, x0)], "#F3F1EA"));
    poly(ctx, [P(0, -400), P(0, 1500), P(0.035, 1500), P(0.035, -400)], "#F3F1EA");
    type(ctx, a.post.headline, W - M, T, W - 2 * M, { size: 124, lines: 2, h: vy - T - 20, fam: a.F, color: p.light, lead: 1.12 });
    ctx.save(); ctx.translate(W / 2, vy + (base - vy) * (H < 1200 ? 0.17 : 0.2)); ctx.scale(1, 0.62); setFont(ctx, 800, 150, a.F); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = p.accent; const s = d.badge || "محجوز"; span(ctx, s, 470, a.F, 800, 170); ctx.fillText(s, 0, 0); ctx.restore();
    place(ctx, cut, W / 2, base, fitW(cut, 830, (base - vy) * (H < 1200 ? 0.64 : 0.74)), { shadow: 1 });
    fill(ctx, vgrad(ctx, base + 6, base + 50, [[0, rgba(p.dark, 0)], [1, p.dark]]), 0, base + 6, W, H); sign(a, p.light, { h: 56, act: p.accent });
  } },

  car_boarding: { label: "كارت صعود", use: "travel, holidays, road trips; the car as a boarding pass", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, p.primary, 0, 0, W, H);
    const x = 60, w = W - 120, y = T + 98, h = B - 100 - y, cy = y + h * 0.66;
    logo(a, W - M, T, 58, "right", p.light); type(ctx, d.badge || "رحلة برية", M, T + 6, 420, { size: 34, lines: 1, align: "left", color: p.accent });
    ctx.save(); ctx.shadowColor = rgba(p.dark, 0.45); ctx.shadowBlur = 50; ctx.shadowOffsetY = 24; ctx.fillStyle = "#FFFDF7"; ctx.beginPath(); ctx.roundRect(x, y, w, h, 34); ctx.fill(); ctx.restore();
    [x, x + w].forEach((q) => { ctx.beginPath(); ctx.arc(q, cy, 30, 0, 7); ctx.fillStyle = p.primary; ctx.fill(); }); line(ctx, x + 48, cy, x + w - 48, cy, rgba(p.dark, 0.35), 4, [4, 16]);
    const R = x + w - 50, from = facts(d).find((q) => q.label === "من"), to = facts(d).find((q) => q.label === "إلى");
    type(ctx, "من", R, y + 38, 200, { size: 28, lines: 1, weight: 500, color: rgba(p.dark, 0.6) }); type(ctx, from?.value || "المعرض", R, y + 74, w * 0.38, { size: 74, lines: 1, fam: a.F, color: p.dark });
    type(ctx, "إلى", x + 50, y + 38, 200, { size: 28, lines: 1, weight: 500, align: "left", color: rgba(p.dark, 0.6) }); type(ctx, to?.value || "أول مشوار", x + 50, y + 74, w * 0.38, { size: 74, lines: 1, fam: a.F, align: "left", color: p.dark });
    line(ctx, W / 2 + 62, y + 122, W / 2 - 50, y + 122, p.primary, 5, [12, 10]); poly(ctx, [[W / 2 - 70, y + 122], [W / 2 - 42, y + 106], [W / 2 - 42, y + 138]], p.primary);
    place(ctx, cut, W / 2, cy - 48, fitW(cut, w - 70, cy - y - 270), { shadow: 0.42 });
    type(ctx, a.post.headline, R, cy + 34, w - 100, { size: 76, lines: 2, h: (y + h - cy) * 0.46, fam: a.F, color: p.primary, lead: 1.16 });
    barcode(ctx, x + 50, y + h - 118, w * 0.46, 76, p.dark); type(ctx, d.subheadline, R, y + h - 122, w * 0.38, { size: 29, lines: 2, weight: 500, color: rgba(p.dark, 0.75) });
    go(ctx, a.post.cta, W - M, B - 34, 34, p.light);
  } },

  car_cover: { label: "غلاف مجلة", use: "a premium car treated as a cover star", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a, bg = mix(cut.color, "#FFFFFF", 0.72), fg = p.dark;
    fill(ctx, vgrad(ctx, 0, H, [[0, mix(bg, "#FFFFFF", 0.35)], [0.7, bg], [1, mix(bg, cut.color, 0.25)]]), 0, 0, W, H);
    const top = a.tall ? T - 40 : 44; fill(ctx, fg, M, top, W - 2 * M, 3); type(ctx, d.badge || "العدد الجديد", W - M, top + 10, 400, { size: 27, lines: 1, weight: 500, color: fg }); type(ctx, "سيارات · طرق · قرارات", M, top + 10, 420, { size: 27, lines: 1, weight: 500, align: "left", color: fg });
    const word = nm(a); span(ctx, word, W - 2 * M, a.F, 900, 500); const ib = inkBox(ctx, word); ctx.textAlign = "center"; ctx.fillStyle = fg; const my = top + 74 + ib.up; ctx.fillText(word, W / 2, my);
    const base = B - (H < 1200 ? 190 : 320), cw = fitW(cut, 1130, (base - my) * (H < 1200 ? 1 : 1.12) + 60); place(ctx, cut, W / 2, base, cw, { shadow: 0.55 });
    const f = facts(d), cy = base + 34; const hh = type(ctx, a.post.headline, W - M, cy, W * 0.54, { size: 64, lines: 2, h: B - cy - (a.H < 1200 ? 10 : 90), fam: a.F, color: fg, lead: 1.16 });
    if (a.H >= 1200) type(ctx, d.subheadline, W - M, cy + hh + 8, W * 0.5, { size: 30, lines: 2, weight: 500, color: rgba(fg, 0.75) });
    f.slice(0, H < 1200 ? 1 : 2).forEach((q, i) => { const y = cy + i * 100; type(ctx, q.value, M, y, 330, { size: 40, lines: 1, align: "left", fam: a.F, color: fg }); type(ctx, q.label, M, y + 50, 330, { size: 26, lines: 1, align: "left", weight: 500, color: rgba(fg, 0.7) }); });
    logo(a, M, B - 50, 50, "left", fg);
  } },

  car_salary: { label: "ورقة التقويم", use: "a date that matters: salary day, a launch, a national day (the date goes in badge)", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, mix(p.light, p.primary, 0.1), 0, 0, W, H);
    const x = 116, w = W - 232, y = T + 40, h = (B - y) * 0.72;
    for (let i = 3; i > 0; i--) { ctx.save(); ctx.translate(0, i * 11); ctx.shadowColor = rgba(p.dark, 0.12); ctx.shadowBlur = 16; fill(ctx, i % 2 ? "#F1EFE8" : "#FAF8F2", x + i * 4, y, w - i * 8, h); ctx.restore(); }
    fill(ctx, "#FFFEFA", x, y, w, h); fill(ctx, p.primary, x, y, w, 118);
    for (let i = 0; i < 9; i++) { const q = x + 58 + (i * (w - 116)) / 8; ctx.beginPath(); ctx.arc(q, y + 24, 11, 0, 7); ctx.fillStyle = rgba(p.dark, 0.55); ctx.fill(); ctx.strokeStyle = "#C9CED6"; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(q, y - 6, 24, Math.PI * 0.6, Math.PI * 2.35); ctx.stroke(); }
    type(ctx, d.subheadline || "الشهر ده", W / 2, y + 48, w - 80, { size: 38, lines: 1, align: "center", color: p.light });
    const num = d.badge || "27"; span(ctx, num, w * 0.72, a.F, 900, h * 0.72); const ib = inkBox(ctx, num); ctx.fillStyle = p.dark; ctx.textAlign = "center"; ctx.fillText(num, W / 2, y + 160 + ib.up);
    const base = y + h + 30, cw = fitW(cut, 1000, h * 0.56); place(ctx, cut, W / 2, base, cw, { shadow: 0.6 });
    type(ctx, a.post.headline, W - M, base + 40, W - 2 * M, { size: 74, lines: 2, h: B - base - 116, fam: a.F, color: p.dark, lead: 1.14 });
    sign(a, p.dark, { logoTint: null, act: p.primary, h: 54 });
  } },

  car_chat: { label: "محادثة", use: "answers a real customer question; sub-headline is the customer's message", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, mix(p.light, p.primary, 0.14), 0, 0, W, H);
    const top = a.tall ? T - 60 : 0; fill(ctx, p.primary, 0, 0, W, top + 150); ctx.beginPath(); ctx.arc(W - M - 46, top + 78, 46, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); mark(a, W - M - 46, top + 78, 58, p.primary);
    type(ctx, "المعرض", W - M - 116, top + 28, 400, { size: 40, lines: 1, fam: a.F, color: "#fff" }); type(ctx, "متصل الآن", W - M - 116, top + 84, 400, { size: 26, lines: 1, weight: 500, color: rgba("#FFFFFF", 0.8) });
    const bub = (right: boolean, y: number, w: number, h: number, c: string) => { ctx.save(); ctx.shadowColor = rgba(p.dark, 0.14); ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; const x = right ? W - M - w : M; ctx.beginPath(); ctx.roundRect(x, y, w, h, right ? [34, 8, 34, 34] : [8, 34, 34, 34]); ctx.fillStyle = c; ctx.fill(); ctx.restore(); return x; };
    const ask = d.subheadline?.includes("؟") ? d.subheadline : "عندكم سيارة تكفي العائلة؟", y0 = top + 196, W1 = 690;
    const q = type(ctx, ask, 0, 0, W1 - 90, { size: 44, lines: 2, weight: 500, dry: true }), qx = bub(false, y0, W1, q + 56, "#fff"); type(ctx, ask, qx + W1 - 44, y0 + 28, W1 - 90, { size: 44, lines: 2, weight: 500, color: p.dark });
    const y1 = y0 + q + 92, foot = B - 90, ansW = W - 2 * M - 70, hh = type(ctx, a.post.headline, 0, 0, ansW - 90, { size: 68, lines: 2, fam: a.F, dry: true }), ph = foot - y1 - hh - 100;
    const x1 = bub(true, y1, ansW, foot - y1 - 24, p.primary); ctx.save(); ctx.beginPath(); ctx.roundRect(x1 + 14, y1 + 14, ansW - 28, ph, 24); ctx.clip(); fill(ctx, mix(p.primary, "#FFFFFF", 0.88), x1, y1, ansW, ph + 20); fill(ctx, mix(p.primary, "#FFFFFF", 0.78), x1, y1 + ph * 0.8, ansW, ph); if (H > 1200) { span(ctx, nm(a), ansW - 90, a.F, 900, 330); const nb = inkBox(ctx, nm(a)); ctx.textAlign = "center"; ctx.fillStyle = p.accent; ctx.fillText(nm(a), x1 + ansW / 2, y1 + 60 + nb.up); } place(ctx, cut, x1 + ansW / 2, y1 + ph - 26, fitW(cut, ansW - 90, ph - 80), { shadow: 0.5 }); ctx.restore();
    type(ctx, a.post.headline, x1 + ansW - 44, y1 + ph + 32, ansW - 90, { size: 68, lines: 2, fam: a.F, color: "#fff" });
    sign(a, p.dark, { logoTint: null, act: p.primary, h: 54, y: B - 56 });
  } },

  car_paintchip: { label: "كارت اللون", use: "a car with a special colour; the whole poster is a paint chip of that colour", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a, col = cut.color, wall = mix(col, "#FFFFFF", 0.8);
    fill(ctx, wall, 0, 0, W, H); grain(ctx, W, H, 0.12);
    const x = 92, w = W - 184, y = T + 6, h = B - y - 84, cy = y + h * 0.7;
    ctx.save(); ctx.shadowColor = rgba(p.dark, 0.32); ctx.shadowBlur = 46; ctx.shadowOffsetY = 22; fill(ctx, "#fff", x, y, w, h); ctx.restore(); fill(ctx, col, x, y, w, cy - y);
    [0.12, 0.24, 0.36, 0.48].forEach((t, i) => fill(ctx, mix(col, "#FFFFFF", 0.14 + t), x + w - 74, y + 40 + i * 74, 74, 62));
    place(ctx, cut, W / 2, cy + 62, fitW(cut, 1010, (cy - y) * 0.82), { shadow: 0.5 });
    type(ctx, a.post.headline, x + w - 48, cy + 92, w - 96, { size: 84, lines: 1, fam: a.F, color: p.dark });
    type(ctx, d.subheadline, x + w - 48, cy + 196, w * 0.62, { size: 33, lines: 2, h: y + h - cy - 214, weight: 500, color: rgba(p.dark, 0.72) });
    ctx.direction = "ltr"; type(ctx, col.toUpperCase(), x + 48, cy + 204, 300, { size: 32, lines: 1, align: "left", weight: 600, color: rgba(p.dark, 0.6) }); ctx.direction = "rtl";
    sign(a, p.dark, { h: 52 });
  } },

  car_racing: { label: "خطوط السباق", use: "energy, sport trims, fast offers; racing stripes and a leaning car", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, p.light, 0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H * 0.62); ctx.rotate(-0.24); [[-250, 200, p.primary], [-32, 64, p.accent], [50, 34, p.dark], [102, 14, p.dark]].forEach(([y, h, c]) => fill(ctx, c as string, -1400, y as number, 2800, h as number)); ctx.restore();
    type(ctx, a.post.headline, W - M, T, W * 0.8, { size: 146, lines: 2, h: H * 0.28, fam: a.F, weight: 900, color: p.dark, lead: 1.08 });
    type(ctx, d.subheadline, W - M, B - 176, W * 0.52, { size: 37, lines: 2, weight: 600, color: rgba(p.dark, 0.8) });
    const cw = fitW(cut, 1020, H * 0.44), ch = (cw * cut.h) / cut.w;
    turn(ctx, W / 2, H * 0.58, -6, () => { ctx.save(); ctx.globalAlpha = 0.13; for (let i = 1; i < 4; i++) ctx.drawImage(cut.img, -cw / 2 + i * 46, -ch / 2, cw, ch); ctx.restore(); place(ctx, cut, 0, ch / 2, cw, { shadow: 0.55 }); });
    if (d.badge) { ctx.beginPath(); ctx.arc(M + 100, B - 196, 96, 0, 7); ctx.fillStyle = p.dark; ctx.fill(); const s = type(ctx, d.badge, 0, 0, 160, { size: 62, lines: 2, fam: a.F, dry: true }); type(ctx, d.badge, M + 100, B - 200 - s / 2, 160, { size: 62, lines: 2, fam: a.F, align: "center", color: p.accent }); }
    sign(a, p.dark, { logoTint: null });
  } },

  car_road: { label: "الطريق جوه اللوجو", use: "brand message, trust, a new beginning; a road that leads to the headline", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, p.primary, 0, 0, W, H);
    const vy = T + (H < 1200 ? 330 : H * 0.36), vx = W * 0.7, base = B - 118;
    poly(ctx, [[vx - 12, vy], [vx + 12, vy], [W + 420, H], [-240, H]], p.dark); poly(ctx, [[vx - 12, vy], [vx - 8, vy], [-160, H], [-240, H]], p.light); poly(ctx, [[vx + 8, vy], [vx + 12, vy], [W + 420, H], [W + 330, H]], p.light);
    for (let i = 0; i < 7; i++) { const t0 = Math.pow(i / 7, 2.1), t1 = Math.pow((i + 0.5) / 7, 2.1), q = (t: number, o: number) => [vx + (W * 0.36 - vx) * t + o * (3 + 34 * t), vy + (H - vy) * t]; poly(ctx, [q(t0, -1), q(t0, 1), q(t1, 1), q(t1, -1)], p.accent); }
    const hh = type(ctx, a.post.headline, W - M, T, W - 2 * M, { size: 136, lines: 2, h: vy - T - 60, fam: a.F, color: p.light, lead: 1.12 });
    type(ctx, d.subheadline, W - M, T + hh + 8, W * 0.62, { size: 34, lines: 1, weight: 500, color: rgba(p.light, 0.85) });
    place(ctx, cut, W * 0.46, base, fitW(cut, 850, (base - vy) * 0.72), { shadow: 1 }); sign(a, p.light, { act: p.accent, h: 58 });
  } },

  car_contact: { label: "شريط نيجاتيف", use: "2-3 angles of the same car; a photographer's contact sheet with the pick circled", cuts: 3, draw: (a) => {
    const { ctx, W, H, p, d, T, B, M } = a;
    fill(ctx, "#ECE9E1", 0, 0, W, H); grain(ctx, W, H, 0.16);
    const hh = type(ctx, a.post.headline, W - M, T, W - 2 * M, { size: 88, lines: 2, h: H * 0.17, fam: a.F, color: p.dark, lead: 1.15 }), y0 = T + hh + 34, n = 3, sh = (B - 100 - y0) / n;
    for (let i = 0; i < n; i++) {
      const y = y0 + i * sh, h = sh - 18, off = [-150, -40, -210][i]; fill(ctx, "#15130F", 0, y, W, h);
      for (let q = -20; q < W; q += 46) { box(a, q, y + 11, 24, 16, 4, "#ECE9E1"); box(a, q, y + h - 27, 24, 16, 4, "#ECE9E1"); }
      for (let k = 0; k < 3; k++) { const c = at(a, i + k), fw = 540, x = off + k * (fw + 16), fy = y + 40, fh = h - 80; clip(ctx, () => ctx.rect(x, fy, fw, fh), () => { fill(ctx, [mix(c.color, "#FFFFFF", 0.75), "#D9DDE3", mix(p.primary, "#FFFFFF", 0.65)][(i + k) % 3], x, fy, fw, fh); const z = i === 1 && k === 1 ? 1.12 : [1, 1.7, 1.35][(i * 2 + k) % 3]; place(ctx, c, x + fw * (z > 1.5 ? 0.62 : 0.5), fy + fh * (z > 1 ? 1.12 : 0.92), fitW(c, fw * 0.92, fh * 0.84) * z, { shadow: 0.4 }); }); setFont(ctx, 600, 17, "Montserrat"); ctx.fillStyle = p.accent; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(`${i * 3 + k + 11}A`, x + 8, y + 33); }
    }
    ctx.save(); ctx.strokeStyle = "#E0301E"; ctx.lineWidth = 11; ctx.lineCap = "round"; const y = y0 + sh * 1.5 - 9; ctx.beginPath(); ctx.ellipse(-40 + 556 + 270, y, 292, sh * 0.47, -0.06, 0.3, Math.PI * 2 + 0.05); ctx.stroke(); ctx.beginPath(); ctx.ellipse(-40 + 556 + 264, y + 4, 300, sh * 0.49, -0.03, 0.9, Math.PI * 1.9); ctx.stroke(); ctx.restore();
    sign(a, p.dark, { logoTint: null, act: "#C92A1A", h: 56 });
  } },

  car_callouts: { label: "شاور على التفاصيل", use: "2-4 real features in facts, each tied to the car by a line", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, "#FFFFFF", 0, 0, W, H); fill(ctx, mix(p.light, p.primary, 0.12), 0, H * 0.56, W, H);
    const hh = type(ctx, a.post.headline, W - M, T, W - 2 * M, { size: 98, lines: 2, h: H * 0.19, fam: a.F, color: p.dark, lead: 1.14 });
    const top = T + hh + 40, bot = B - 112, cw = fitW(cut, 860, (bot - top) * 0.52), ch = (cw * cut.h) / cut.w, base = (top + bot) / 2 + ch / 2, r = place(ctx, cut, W / 2, base, cw, { shadow: 0.55 });
    const f = facts(d).slice(0, 4);
    f.forEach((q, i) => {
      const right = i % 2 === 0, up = i < 2, at = q.at, px = r.x + r.w * (at?.[0] ?? 0), py = r.y + r.h * (at?.[1] ?? 0), tx = right ? W - M : M, ty = up ? top : bot - 104, ly = up ? ty + 118 : ty - 14, ex = right ? W - M - 60 : M + 60;
      type(ctx, q.value, tx, ty, W * 0.39, { size: 48, lines: 1, fam: a.F, align: right ? "right" : "left", color: p.primary }); type(ctx, q.label, tx, ty + 60, W * 0.42, { size: 30, lines: 1, weight: 500, align: right ? "right" : "left", color: rgba(p.dark, 0.72) });
      if (!at) return line(ctx, tx, ly, tx + (right ? -120 : 120), ly, p.accent, 8);
      ctx.strokeStyle = p.dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ex, ly); ctx.lineTo(px, ly + (py - ly) * 0.35); ctx.lineTo(px, py); ctx.stroke(); ctx.beginPath(); ctx.arc(px, py, 15, 0, 7); ctx.fillStyle = p.accent; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = "#fff"; ctx.stroke();
    });
    sign(a, p.dark, { logoTint: null, act: p.primary, h: 58 });
  } },

  car_versus: { label: "دي ولا دي", use: "two models head to head; invites comments", cuts: 2, draw: (a) => {
    const { ctx, W, H, p, d, T, B, M } = a, A = at(a, 0), C = at(a, 1), m = H * 0.5, s = 74;
    poly(ctx, [[0, 0], [W, 0], [W, m - s], [0, m + s]], p.primary); poly(ctx, [[0, m + s], [W, m - s], [W, H], [0, H]], p.accent); const fg = ink(p.accent, p);
    const nA = nm(a, A), nC = nm(a, C); ctx.save(); ctx.globalAlpha = 0.16; ctx.textAlign = "right"; let sz = span(ctx, nA, W * 0.9, a.F, 900, 330); ctx.textBaseline = "middle"; ctx.fillStyle = "#fff"; ctx.fillText(nA, W - 40, T + 300); sz = span(ctx, nC, W * 0.9, a.F, 900, 330); ctx.textBaseline = "middle"; ctx.fillStyle = fg; ctx.textAlign = "left"; ctx.fillText(nC, 40, B - 260); void sz; ctx.restore();
    const bh = m - T - 150; place(ctx, A, W * 0.55, m - 40, fitW(A, 800, bh), { shadow: 0.7 }); place(ctx, C, W * 0.6, B - 104, fitW(C, 780, B - m - 200), { shadow: 0.55 });
    type(ctx, nA, W - M, T, 460, { size: 72, lines: 1, fam: a.F, color: "#fff" }); type(ctx, a.post.headline, M, T + 6, 430, { size: 46, lines: 2, fam: a.F, align: "left", color: p.accent });
    type(ctx, nC, M, m + s + 18, a.tall ? 250 : 320, { size: 72, lines: 1, fam: a.F, align: "left", color: fg });
    turn(ctx, W * 0.9, m - s * 0.8 + 20, -8, () => { ctx.beginPath(); ctx.arc(0, 0, 82, 0, 7); ctx.fillStyle = p.dark; ctx.fill(); type(ctx, "ولا", 0, -44, 150, { size: 70, lines: 1, fam: a.F, align: "center", color: p.light }); });
    sign(a, fg, { h: 58 });
  } },

  car_lookbook: { label: "كتالوج المعرض", use: "4-6 models at once; shows range", cuts: 6, draw: (a) => {
    const { ctx, W, H, p, d, T, B } = a, n = 6, cols = 2, rows = 3 , top = a.tall ? T - 60 : 0, foot = a.tall ? B - 60 : H - 210, ch = (foot - top) / rows, cw = W / cols;
    fill(ctx, p.dark, 0, 0, W, H); const tones = [p.primary, p.accent, "#FFFFFF", p.dark, mix(p.primary, "#FFFFFF", 0.72), p.primary];
    for (let i = 0; i < n; i++) { const c = at(a, i), x = W - cw * ((i % cols) + 1), y = top + ch * Math.floor(i / cols), bg = tones[i], fg = ink(bg, p); fill(ctx, bg, x, y, cw, ch); if (bg === p.dark) { const gr = ctx.createRadialGradient(x + cw / 2, y + ch * 0.6, 10, x + cw / 2, y + ch * 0.6, cw * 0.6); gr.addColorStop(0, mix(p.dark, "#FFFFFF", 0.3)); gr.addColorStop(1, p.dark); fill(ctx, gr, x, y, cw, ch); } place(ctx, c, x + cw / 2, y + ch - 34, fitW(c, cw * 0.86, ch * 0.62), { shadow: 0.5 }); type(ctx, nm(a, c), x + cw - 32, y + 20, cw - 64, { size: 46, lines: 1, fam: a.F, color: fg }); }
    type(ctx, a.post.headline, W - 60, foot + 34, W * 0.56, { size: 62, lines: 2, h: 140, fam: a.F, color: p.light, lead: 1.14 }); logo(a, 60, foot + 38, 54, "left", p.light); go(ctx, a.post.cta, 60, foot + 142, 31, p.accent, "left");
  } },

  car_newspaper: { label: "خبر الصفحة الأولى", use: "real news: an arrival, an opening, a launch", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B } = a, S = "Amiri", K = "#1B1916", x = 62, w = W - 124, R = W - x;
    fill(ctx, "#EFE8D8", 0, 0, W, H); grain(ctx, W, H, 0.24); let y = a.tall ? T - 40 : 46;
    logo(a, W / 2, y, 74, "center", K); type(ctx, d.badge || "عدد خاص", R, y + 18, 250, { size: 30, lines: 1, fam: S, color: K }); type(ctx, "الصفحة الأولى", x, y + 18, 250, { size: 30, lines: 1, fam: S, align: "left", color: K }); y += 92;
    fill(ctx, K, x, y, w, 7); fill(ctx, K, x, y + 12, w, 2); y += 22; y += type(ctx, a.post.headline, W / 2, y, w, { size: 142, lines: 2, h: H * 0.25, fam: S, align: "center", color: K, lead: 1.16 }) + 14; fill(ctx, K, x, y, w, 2); y += 16;
    const cols = H < 1200 ? 150 : 250, ph = B - y - cols, cw = fitW(cut, w - 50, ph * 0.86); fill(ctx, "#DCD3BF", x, y, w, ph); ctx.drawImage(halftone(cut, cw, 6.5, K, 28), W / 2 - cw / 2, y + ph - 26 - (cw * cut.h) / cut.w); fill(ctx, rgba("#1B1916", 0.5), W / 2 - cw * 0.44, y + ph - 27, cw * 0.88, 3); y += ph + 18;
    type(ctx, d.subheadline, R, y, w * 0.6, { size: 38, lines: 3, h: cols - 40, fam: S, color: K, lead: 1.35 }); fill(ctx, K, x + w * 0.36, y + 8, 2, cols - 50);
    const f = facts(d); if (f[0] && H >= 1200) { type(ctx, f[0].value, x, y, w * 0.32, { size: 46, lines: 1, fam: S, align: "left", color: "#B3261A" }); type(ctx, f[0].label, x, y + 58, w * 0.32, { size: 28, lines: 1, fam: S, weight: 400, align: "left", color: K }); } go(ctx, a.post.cta, x, y + cols - 72, 30, "#B3261A", "left");
  } },

  car_halftone: { label: "طباعة شبكية", use: "street style, young buyers; two-ink screen print", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, p.accent, 0, 0, W, H); const cy = H * (H < 1200 ? 0.56 : 0.58), cw = fitW(cut, 1130, H * (H < 1200 ? 0.42 : 0.5)), ch = (cw * cut.h) / cut.w, x = W / 2 - cw * 0.5, y = cy - ch / 2;
    ctx.beginPath(); ctx.arc(W * 0.42, cy - 20, Math.min(430, H * 0.33), 0, 7); ctx.fillStyle = mix(p.accent, "#FFFFFF", 0.55); ctx.fill();
    ctx.save(); ctx.drawImage(silhouette(cut, "#FFFFFF"), x, y, cw, ch); ctx.drawImage(silhouette(cut, mix(p.primary, "#FFFFFF", 0.62)), x - 16, y + 12, cw, ch); ctx.restore(); ctx.drawImage(halftone(cut, cw, 9.5, p.dark, 22), x, y);
    type(ctx, a.post.headline, W - M, T, W - 2 * M, { size: 168, lines: 2, h: H * 0.27, fam: a.F, weight: 900, color: p.dark, lead: 1.06 }); type(ctx, d.subheadline, W - M, B - 170, W * 0.7, { size: 38, lines: 2, h: 100, weight: 700, color: p.dark }); sign(a, p.dark, { h: 58 }); grain(ctx, W, H, 0.22);
  } },

  car_lens: { label: "عدسة مكبرة", use: "one detail worth a close look: seats, wheels, lights", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a, bg = mix(p.dark, cut.color, 0.18);
    fill(ctx, bg, 0, 0, W, H); const base = B - 120, cw = fitW(cut, 700, H * 0.32), r = place(ctx, cut, W - M - cw / 2 + 30, base, cw, { shadow: 0.9 });
    const f = d.focus || [0.5, 0.45], L = Math.min(345, H * 0.255), lx = L + 66, ly = T + (H < 1200 ? 160 : 250) + L, z = 2.9, fx = r.x + r.w * f[0], fy = r.y + r.h * f[1];
    ctx.strokeStyle = rgba(p.accent, 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(fx, fy, L / z, 0, 7); ctx.stroke(); const an = Math.atan2(fy - ly, fx - lx); line(ctx, lx + Math.cos(an) * L, ly + Math.sin(an) * L, fx - (Math.cos(an) * L) / z, fy - (Math.sin(an) * L) / z, p.accent, 3);
    clip(ctx, () => ctx.arc(lx, ly, L, 0, 7), () => { fill(ctx, mix(p.light, cut.color, 0.2), lx - L, ly - L, 2 * L, 2 * L); ctx.imageSmoothingQuality = "high"; ctx.drawImage(cut.img, lx - r.w * f[0] * z, ly - r.h * f[1] * z, r.w * z, r.h * z); }); ctx.strokeStyle = p.light; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(lx, ly, L, 0, 7); ctx.stroke();
    type(ctx, a.post.headline, W - M, T, W - 2 * M, { size: 110, lines: 2, h: H < 1200 ? 150 : 236, fam: a.F, color: p.light, lead: 1.12 }); const sx = lx + L + 30; type(ctx, d.subheadline, W - M, ly - 70, W - M - sx, { size: 36, lines: 4, weight: 500, color: rgba(p.light, 0.82) }); sign(a, p.light, { act: p.accent, h: 58 });
  } },

  car_teaser: { label: "خمّن مين", use: "tease a car before it is announced; only its outline shows", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a, base = B - (a.tall ? 330 : 230), cw = fitW(cut, 960, H * 0.42), ch = (cw * cut.h) / cut.w, x = W / 2 - cw / 2, y = base - ch;
    fill(ctx, "#05070C", 0, 0, W, H); const g = ctx.createRadialGradient(W / 2, y + ch * 0.35, 30, W / 2, y + ch * 0.35, 720); g.addColorStop(0, mix(p.primary, "#FFFFFF", 0.12)); g.addColorStop(0.45, mix(p.primary, "#05070C", 0.55)); g.addColorStop(1, "#05070C"); fill(ctx, g, 0, 0, W, base); fill(ctx, vgrad(ctx, base, H, [[0, mix(p.primary, "#05070C", 0.8)], [0.6, "#05070C"]]), 0, base, W, H - base);
    ctx.save(); ctx.globalAlpha = 0.35; ctx.translate(0, 2 * base - 6); ctx.scale(1, -1); ctx.filter = "blur(5px)"; ctx.drawImage(silhouette(cut, "#000"), x, y, cw, ch); ctx.restore();
    ctx.drawImage(silhouette(cut, "#05070C"), x, y, cw, ch); const rim = silhouette(cut, mix(p.primary, "#FFFFFF", 0.75)), rx = rim.getContext("2d")!; rx.globalCompositeOperation = "destination-out"; rx.filter = "blur(3px)"; rx.drawImage(cut.img, 0, cut.w * 0.006); rx.drawImage(cut.img, 0, cut.w * 0.006); clip(ctx, () => ctx.rect(0, 0, W, y + ch * 0.62), () => ctx.drawImage(rim, x, y, cw, ch));
    type(ctx, a.post.headline, W / 2, T + (a.tall ? 60 : 10), W - 2 * M, { size: 150, lines: 2, h: H * 0.26, fam: a.F, align: "center", color: "#fff", lead: 1.1 }); type(ctx, d.subheadline, W / 2, base + 50, W * 0.8, { size: 40, lines: 2, align: "center", weight: 500, color: rgba("#FFFFFF", 0.85) }); sign(a, "#FFFFFF", { act: p.accent, h: 56 });
  } },

  car_stamp: { label: "طابع بريد", use: "limited edition, heritage, collectors' tone", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a, wall = mix(p.primary, p.dark, 0.25);
    fill(ctx, wall, 0, 0, W, H); const w = 830, h = Math.min(B - T - 110, 1010), cy = T + h / 2, R = 19;
    turn(ctx, W / 2, cy, -3, () => {
      ctx.save(); ctx.shadowColor = rgba("#000000", 0.4); ctx.shadowBlur = 40; ctx.shadowOffsetY = 20; ctx.fillStyle = "#FBF7EC"; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore(); ctx.fillStyle = wall;
      const nx = Math.round(w / 52), ny = Math.round(h / 52); for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(-w / 2 + (i * w) / nx, (s * h) / 2, R, 0, 7); ctx.fill(); } for (let i = 0; i <= ny; i++) for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc((s * w) / 2, -h / 2 + (i * h) / ny, R, 0, 7); ctx.fill(); }
      const ix = -w / 2 + 52, iy = -h / 2 + 52, iw = w - 104, ih = h - 104; clip(ctx, () => ctx.rect(ix, iy, iw, ih), () => { fill(ctx, p.accent, ix, iy, iw, ih); for (let i = 0; i < 22; i++) { const an = Math.PI + (i * Math.PI) / 22; poly(ctx, [[0, iy + ih * 0.7], [Math.cos(an) * 1300, iy + ih * 0.7 + Math.sin(an) * 1300], [Math.cos(an + 0.071) * 1300, iy + ih * 0.7 + Math.sin(an + 0.071) * 1300]], mix(p.accent, "#FFFFFF", 0.4)); } fill(ctx, mix(p.primary, "#FFFFFF", 0.06), ix, iy + ih * 0.7, iw, ih * 0.3); place(ctx, cut, 0, iy + ih * 0.8, fitW(cut, iw - 40, ih * 0.48), { shadow: 0.7 }); });
      type(ctx, a.post.headline, ix + iw - 30, iy + 24, iw - 230, { size: 80, lines: 2, h: ih * 0.24, fam: a.F, color: ink(p.accent, p), lead: 1.12 }); type(ctx, d.badge || "طبعة خاصة", ix + 28, iy + 30, 180, { size: 36, lines: 2, align: "left", color: ink(p.accent, p) }); logo(a, ix + iw - 30, iy + ih - 78, 46, "right", "#fff");
    });
    ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = p.dark; ctx.lineWidth = 6; const sx = 225, sy = cy + h / 2 - 110; [118, 92].forEach((r) => { ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.stroke(); }); for (let i = 0; i < 4; i++) { ctx.beginPath(); for (let q = 0; q < 270; q += 6) ctx.lineTo(sx + 122 + q, sy - 54 + i * 36 + Math.sin(q / 26) * 9); ctx.stroke(); } ctx.restore();
    type(ctx, d.subheadline, W - M, B - 62, W * 0.58, { size: 33, lines: 2, h: 80, weight: 500, color: p.light }); go(ctx, a.post.cta, M, B - 34, 33, p.accent, "left");
  } },

  car_sticker: { label: "ورقة الزجاج", use: "a full honest spec list from facts; the sheet taped to a showroom window", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, mix(p.primary, "#FFFFFF", 0.82), 0, 0, W, H); const x = 96, w = W - 192, y = T - 6, h = B - y - 72;
    ctx.save(); ctx.shadowColor = rgba(p.dark, 0.3); ctx.shadowBlur = 44; ctx.shadowOffsetY = 20; fill(ctx, "#fff", x, y, w, h); ctx.restore(); fill(ctx, p.primary, x, y, w, 120); logo(a, x + w - 40, y + 32, 56, "right", "#fff"); type(ctx, d.badge || "بطاقة السيارة", x + 40, y + 32, 380, { size: 38, lines: 1, align: "left", color: "#fff" });
    const cy = y + 120 + (h - 120) * 0.42; place(ctx, cut, W / 2, cy, fitW(cut, w - 40, (h - 120) * 0.38), { shadow: 0.45 }); const hh = type(ctx, a.post.headline, x + w - 40, cy + 34, w - 80, { size: 84, lines: 1, fam: a.F, color: p.dark });
    const f = facts(d).slice(0, 4), fy = cy + 48 + hh, rh = Math.min(112, (y + h - 128 - fy) / Math.max(1, f.length)); f.forEach((q, i) => { const yy = fy + i * rh; line(ctx, x + 40, yy, x + w - 40, yy, rgba(p.dark, 0.18), 2); type(ctx, q.label, x + w - 40, yy + rh / 2 - 23, w * 0.42, { size: 32, lines: 1, weight: 500, color: rgba(p.dark, 0.7) }); type(ctx, q.value, x + 40, yy + rh / 2 - 27, w * 0.42, { size: 38, lines: 1, align: "left", color: p.dark }); });
    barcode(ctx, x + 40, y + h - 104, 330, 68, p.dark); go(ctx, a.post.cta, x + w - 40, y + h - 70, 34, p.primary); tape(ctx, x + 40, y + 6, 190, -34); tape(ctx, x + w - 40, y + 6, 190, 34); type(ctx, d.subheadline, W / 2, B - 50, W - 2 * M, { size: 30, lines: 1, align: "center", weight: 500, color: p.dark });
  } },

  car_swiss: { label: "سويسري", use: "calm confidence; huge empty space, a vertical car and one line", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, "#F2F1EC", 0, 0, W, H); fill(ctx, p.primary, 0, 0, W * 0.44, H); const cl = Math.min(H * 0.86, 1240), ch = (cl * cut.h) / cut.w, k = Math.min(1, 640 / ch);
    turn(ctx, W * 0.36, H * 0.5, -90, () => place(ctx, cut, 0, (ch * k) / 2, cl * k, { shadow: 0 })); const x = W - M, w = W * 0.4;
    const hh = type(ctx, a.post.headline, x, T, w, { size: 104, lines: 4, h: H * 0.42, fam: a.F, color: p.dark, lead: 1.14 }); fill(ctx, p.primary, x - 90, T + hh + 24, 90, 10); type(ctx, d.subheadline, x, B - 280, w * 0.86, { size: 32, lines: 4, h: 190, weight: 500, color: rgba(p.dark, 0.75) }); logo(a, x, B - 60, 56, "right", null); go(ctx, a.post.cta, M - 20, B - 26, 32, p.light, "left");
  } },

  car_lockscreen: { label: "شاشة القفل", use: "a message that arrives as a phone notification; facts become notifications", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, p.accent, 0, 0, W, H); const pw = 660, x = W / 2 - pw / 2, y = a.tall ? T - 30 : 60, ph = a.tall ? B - y - 130 : H + 80;
    ctx.save(); ctx.shadowColor = rgba(p.dark, 0.5); ctx.shadowBlur = 70; ctx.shadowOffsetY = 30; box(a, x, y, pw, ph, 88, "#0B0D12"); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.roundRect(x + 18, y + 18, pw - 36, ph - 36, 72); ctx.clip(); fill(ctx, vgrad(ctx, y, y + ph, [[0, mix(p.primary, "#FFFFFF", 0.25)], [0.6, p.primary], [1, p.dark]]), x, y, pw, ph); box(a, W / 2 - 80, y + 40, 160, 40, 20, "#0B0D12");
    ctx.direction = "ltr"; type(ctx, "9:41", W / 2, y + 116, 420, { size: 158, lines: 1, fam: a.F, weight: 600, align: "center", color: "#fff", lead: 1.05 }); ctx.direction = "rtl"; type(ctx, d.badge || "صباح الخير", W / 2, y + 288, 460, { size: 34, lines: 1, align: "center", weight: 500, color: rgba("#FFFFFF", 0.9) });
    const base = a.tall ? y + ph - 90 : B - 128, f = [{ value: a.post.headline, label: d.subheadline || "" }, ...facts(d)].slice(0, H < 1200 ? 1 : 3); let ny = y + 366;
    f.forEach((q, i) => { const h = i ? 116 : 158, nx = x + 44, nw = pw - 88; box(a, nx, ny, nw, h, 32, rgba("#FFFFFF", i ? 0.86 : 0.96)); box(a, nx + nw - 94, ny + 22, 70, 70, 18, p.primary); mark(a, nx + nw - 59, ny + 57, 46, "#fff"); type(ctx, q.value, nx + nw - 112, ny + 16, nw - 140, { size: i ? 32 : 38, lines: i ? 1 : 2, h: i ? 46 : 84, color: p.dark, lead: 1.2 }); type(ctx, q.label, nx + nw - 112, ny + h - 52, nw - 140, { size: 26, lines: 1, weight: 500, color: rgba(p.dark, 0.68) }); ny += h + 14; });
    ctx.restore(); if (!a.tall) fill(ctx, p.accent, 0, base - 26, W, H); place(ctx, cut, W / 2, base, fitW(cut, 1000, base - ny + 40), { shadow: 0.75 }); sign(a, ink(p.accent, p), { h: 56 });
  } },

  car_keytag: { label: "ميدالية المفتاح", use: "delivery day, congratulations, handing over the key", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a, felt = mix(cut.color, p.dark, 0.35);
    fill(ctx, mix(felt, "#FFFFFF", 0.1), 0, 0, W, H); grain(ctx, W, H, 0.3); const rx = W * 0.5, ry = T + 40, tw = 640, short = H < 1200, th = B - ry - (short ? 200 : 230);
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 14; ctx.strokeStyle = "#C9CED6"; ctx.lineWidth = 17; ctx.beginPath(); ctx.arc(rx, ry + 34, 92, 0, 7); ctx.stroke(); ctx.restore(); ctx.strokeStyle = "#F4F6F9"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(rx, ry + 34, 96, 3.4, 5.4); ctx.stroke();
    turn(ctx, rx, ry + 100, 5, () => {
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 30; ctx.fillStyle = p.accent; ctx.beginPath(); ctx.moveTo(-tw / 2 + 130, 0); ctx.lineTo(tw / 2 - 130, 0); ctx.lineTo(tw / 2, 130); ctx.lineTo(tw / 2, th - 50); ctx.quadraticCurveTo(tw / 2, th, tw / 2 - 50, th); ctx.lineTo(-tw / 2 + 50, th); ctx.quadraticCurveTo(-tw / 2, th, -tw / 2, th - 50); ctx.lineTo(-tw / 2, 130); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(0, 62, 34, 0, 7); ctx.fillStyle = felt; ctx.fill(); ctx.strokeStyle = "#D5D9DF"; ctx.lineWidth = 9; ctx.stroke(); const fg = ink(p.accent, p); if (!short) logo(a, 0, 126, 62, "center", fg);
      const hh = type(ctx, a.post.headline, 0, short ? 112 : 220, tw - 90, { size: 104, lines: 3, h: th * 0.33, fam: a.F, align: "center", color: fg, lead: 1.12 }); if (!short) line(ctx, -tw / 2 + 60, 240 + hh, tw / 2 - 60, 240 + hh, rgba(fg, 0.4), 3, [3, 13]); if (!short) type(ctx, d.subheadline, 0, 262 + hh, tw - 120, { size: 32, lines: 2, align: "center", weight: 600, color: rgba(fg, 0.8) });
    });
    ctx.save(); ctx.strokeStyle = "#C9CED6"; ctx.lineWidth = 17; ctx.beginPath(); ctx.arc(rx, ry + 34, 92, 0.15, 1.2); ctx.stroke(); ctx.restore();
    const base = B - 92; place(ctx, cut, W / 2, base, fitW(cut, 860, H * (short ? 0.37 : 0.29)), { shadow: 0.95 }); if (short) logo(a, W - M, B - 56, 56, "right", "#fff"); else type(ctx, d.badge, W - M, B - 48, 480, { size: 34, lines: 1, color: "#fff" }); go(ctx, a.post.cta, M, B - 28, 33, p.accent, "left");
  } },

  car_echo: { label: "الصدى", use: "a chant or a repeated name; type stacked in outline with one solid line", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, cut, T, B } = a;
    fill(ctx, p.dark, 0, 0, W, H); const word = nm(a), s = span(ctx, word, W - 60, a.F, 900, 330), ib = inkBox(ctx, word), step = Math.max(150, (ib.up + ib.down) * 0.98), n = Math.ceil((B - 90 - T) / step), solid = Math.min(1, n - 1);
    for (let i = 0; i < n; i++) { const y = T + ib.up + i * step - (a.tall ? 0 : 20); if (y > B - 90) break; setFont(ctx, 900, s, a.F); ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; if (i === solid) { ctx.fillStyle = p.accent; ctx.fillText(word, W / 2, y); } else { ctx.strokeStyle = rgba(p.light, 0.42); ctx.lineWidth = 3; ctx.strokeText(word, W / 2, y); } }
    const base = B - 200; place(ctx, cut, W / 2, base, fitW(cut, H < 1200 ? 800 : 960, H * (H < 1200 ? 0.36 : 0.42)), { shadow: 1 }); fill(ctx, vgrad(ctx, base + 6, base + 120, [[0, rgba(p.dark, 0)], [1, p.dark]]), 0, base + 6, W, H - base); type(ctx, a.post.headline, W / 2, B - 158, W - 160, { size: 44, lines: 1, align: "center", color: p.light }); sign(a, p.light, { act: p.accent, h: 54 });
  } },

  car_sadu: { label: "نقشة سدو", use: "national days, Ramadan, Saudi and Gulf identity; woven Najdi pattern", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a, bg = "#F5EDE0";
    fill(ctx, bg, 0, 0, W, H); const bw = 206, u = bw / 8; // the band is built on a small square grid, the way the weave is
    fill(ctx, p.primary, 0, 0, bw, H); const N = Math.ceil(H / (u * 8));
    for (let k = 0; k < N; k++) { const y = k * u * 8; for (let i = 0; i < 4; i++) { const e = i * u; fill(ctx, p.light, bw / 2 - u * (4 - i), y + e, u, u); fill(ctx, p.light, bw / 2 + u * (3 - i), y + e, u, u); fill(ctx, p.light, bw / 2 - u * (i + 1), y + u * 4 + e, u, u); fill(ctx, p.light, bw / 2 + u * i, y + u * 4 + e, u, u); }
      fill(ctx, p.accent, bw / 2 - u, y - u * 1, u * 2, u * 2); poly(ctx, [[0, y + u * 2.4], [u * 1.6, y + u * 4], [0, y + u * 5.6]], p.dark); poly(ctx, [[bw, y + u * 2.4], [bw - u * 1.6, y + u * 4], [bw, y + u * 5.6]], p.dark); }
    fill(ctx, p.dark, bw, 0, 14, H); for (let y = 0; y < H; y += 40) poly(ctx, [[bw + 14, y], [bw + 38, y + 20], [bw + 14, y + 40]], p.dark);
    const x = W - M, w = W - bw - 60 - M; logo(a, x, T, 62, "right", null); const hh = type(ctx, a.post.headline, x, T + 116, w, { size: 122, lines: 3, h: H * 0.34, fam: a.F, color: p.dark, lead: 1.14 }); type(ctx, d.subheadline, x, T + 134 + hh, w * 0.92, { size: 35, lines: 2, weight: 500, color: rgba(p.dark, 0.75) });
    const base = B - 96; place(ctx, cut, W * 0.545, base, fitW(cut, 930, H * 0.42), { shadow: 0.65 }); go(ctx, a.post.cta, x, B - 26, 34, p.primary);
  } },

  car_dunes: { label: "كثبان", use: "off-road, trucks, big SUVs; a flat-colour desert at dusk", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, vgrad(ctx, 0, H * 0.7, [[0, p.primary], [1, mix(p.primary, "#FF9A5A", 0.62)]]), 0, 0, W, H); const hz = H * 0.6; ctx.beginPath(); ctx.arc(W * 0.3, hz - 70, 218, 0, 7); ctx.fillStyle = p.accent; ctx.fill();
    const dune = (y: number, amp: number, ph: number, c: string, c2: string) => { ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 8) { const t = x / W, v = Math.sin(t * 3.1 + ph) + 0.35 * Math.sin(t * 7 + ph * 2); ctx.lineTo(x, y - v * amp); } ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = vgrad(ctx, y - amp, y + amp * 4, [[0, c], [1, c2]]); ctx.fill(); };
    dune(hz + 26, 66, 0.5, mix("#E98A55", p.primary, 0.28), "#C86E48"); dune(hz + 118, 54, 2.7, "#E8955B", "#B95F3E"); const base = B - 158; dune(base - 36, 26, 4.4, "#F2B275", "#A9502F");
    place(ctx, cut, W * 0.52, base + 6, fitW(cut, 900, H * 0.36), { shadow: 0.75, tint: "#3A1408" }); const hh = type(ctx, a.post.headline, W - M, T, W - 2 * M, { size: 150, lines: 2, h: H * 0.28, fam: a.F, color: "#fff", lead: 1.1 }); type(ctx, d.subheadline, W - M, T + hh + 8, W * 0.6, { size: 36, lines: 2, weight: 500, color: rgba("#FFFFFF", 0.9) }); sign(a, "#FFFFFF", { h: 60 });
  } },

  car_price: { label: "السعر على الأرض", use: "a real price or instalment from the owner, in badge; the number is the floor the car stands on", cuts: 1, draw: (a) => {
    const { ctx, W, H, p, d, cut, T, B, M } = a;
    fill(ctx, p.light, 0, 0, W, H); const num = d.badge || a.post.headline; span(ctx, num, W - 2 * M + 20, a.F, 900, H < 1200 ? 250 : 330); const ib = inkBox(ctx, num), by = B - 128 - ib.down, top = by - ib.up;
    fill(ctx, p.primary, 0, top - 70, W, H); setFont(ctx, 900, 100, a.F); span(ctx, num, W - 2 * M + 20, a.F, 900, H < 1200 ? 250 : 330); ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = p.accent; ctx.fillText(num, W / 2, by);
    const hh = type(ctx, a.post.headline, W - M, T, W - 2 * M, { size: 96, lines: 2, h: H * 0.19, fam: a.F, color: p.dark, lead: 1.14 }); type(ctx, d.subheadline, W - M, T + hh + 6, W * 0.72, { size: 35, lines: 2, h: 100, weight: 500, color: rgba(p.dark, 0.72) }); place(ctx, cut, W / 2, top - 16, fitW(cut, 960, top - T - hh - 110), { shadow: 0.7 }); sign(a, p.light, { h: 58 });
  } },
};
