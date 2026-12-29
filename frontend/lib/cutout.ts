// Removes a product photo's background inside the browser. Assets come from scripts/cutout-assets.mjs.
const N = 320, MAX = 1600;
type Session = { inputNames: string[]; outputNames: string[]; run(f: Record<string, unknown>): Promise<Record<string, { data: Float32Array }>> };
let ready: Promise<{ ort: any; session: Session }> | null = null;

function engine() {
  return (ready ||= (async () => {
    const url = `${location.origin}/cutout/`;
    const ort = await import(/* webpackIgnore: true */ /* @vite-ignore */ `${url}ort.wasm.min.mjs`);
    ort.env.wasm.wasmPaths = url;
    ort.env.wasm.numThreads = 1; // more threads need special page headers
    return { ort, session: (await ort.InferenceSession.create(`${url}model.onnx`, { executionProviders: ["wasm"] })) as Session };
  })().catch((e) => { ready = null; throw e; }));
}

const board = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext("2d", { willReadFrequently: true })!] as const; };
const toBlob = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("مقدرناش نجهز الصورة"))), type, q));

async function open(file: File) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new Error("الصورة مش بتفتح، جرب صورة تانية"); });
  const k = Math.min(1, MAX / Math.max(bmp.width, bmp.height)), [c, x] = board(bmp.width * k, bmp.height * k);
  x.imageSmoothingQuality = "high"; x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return [c, x] as const;
}
function clearShare(d: Uint8ClampedArray) { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 20) n++; return n / (d.length / 4); }

/** Cuts empty margins, so a file is as small as it can be. */
function trim(c: HTMLCanvasElement, d: Uint8ClampedArray) {
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) return null;
  const [o, ox] = board(x1 - x0 + 5, y1 - y0 + 5); ox.drawImage(c, 2 - x0, 2 - y0); return o;
}
const upload = (b: Blob, name: string) => new File([b], `${name}.${b.type === "image/webp" ? "webp" : b.type === "image/png" ? "png" : "jpg"}`, { type: b.type });

/** A phone photo made small enough to upload, unchanged otherwise. */
export async function shrink(file: File) { const [c] = await open(file); return upload(await toBlob(c, "image/webp", 0.9), "photo"); }

/** The product alone on a transparent background. */
export async function cutProduct(file: File): Promise<File> {
  const [c, x] = await open(file), im = x.getImageData(0, 0, c.width, c.height), px = im.data;
  if (clearShare(px) < 0.05) {
    let e; try { e = await engine(); } catch { throw new Error("قص الخلفية مش متاح دلوقتي. ارفع الصورة PNG بخلفية شفافة"); }
    const [s, sx] = board(N, N); sx.imageSmoothingQuality = "high"; sx.drawImage(c, 0, 0, N, N);
    const q = sx.getImageData(0, 0, N, N).data, t = new Float32Array(3 * N * N), mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
    let top = 1; for (let i = 0; i < q.length; i += 4) top = Math.max(top, q[i], q[i + 1], q[i + 2]);
    for (let i = 0; i < N * N; i++) for (let k = 0; k < 3; k++) t[k * N * N + i] = (q[i * 4 + k] / top - mean[k]) / std[k];
    const res = (await e.session.run({ [e.session.inputNames[0]]: new e.ort.Tensor("float32", t, [1, 3, N, N]) }))[e.session.outputNames[0]].data;
    let lo = Infinity, hi = -Infinity; for (let i = 0; i < N * N; i++) { lo = Math.min(lo, res[i]); hi = Math.max(hi, res[i]); }
    const m = sx.createImageData(N, N); for (let i = 0; i < N * N; i++) { m.data[i * 4] = ((res[i] - lo) / (hi - lo || 1)) * 255; m.data[i * 4 + 3] = 255; }
    sx.putImageData(m, 0, 0);
    const [b, bx] = board(c.width, c.height); bx.imageSmoothingQuality = "high"; bx.drawImage(s, 0, 0, c.width, c.height);
    const a = bx.getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < px.length; i += 4) px[i + 3] = Math.max(0, Math.min(1, (a[i] / 255 - 0.25) / 0.55)) * 255;
    x.putImageData(im, 0, 0);
  }
  const share = 1 - clearShare(px), o = trim(c, px);
  if (!o || share < 0.03 || share > 0.97) throw new Error("مقدرناش نفصل المنتج عن الخلفية. جرب صورة المنتج باين فيها كامل ولوحده");
  return upload(await toBlob(o, "image/webp", 0.92), "cut");
}

/** A logo on transparency. A flat background (white paper, a coloured box) is removed; anything busier is refused. */
export async function cutLogo(file: File): Promise<File> {
  const [c, x] = await open(file), im = x.getImageData(0, 0, c.width, c.height), px = im.data;
  if (clearShare(px) < 0.02) {
    const at = (i: number, j: number) => { const o = (j * c.width + i) * 4; return [px[o], px[o + 1], px[o + 2]]; }, W = c.width - 1, H = c.height - 1;
    const edge = [at(1, 1), at(W - 1, 1), at(1, H - 1), at(W - 1, H - 1)], bg = edge[0], far = (p: ArrayLike<number>) => Math.hypot(p[0] - bg[0], p[1] - bg[1], p[2] - bg[2]);
    if (edge.some((p) => far(p) > 24)) throw new Error("خلفية اللوجو مش سادة. ارفعه PNG بخلفية شفافة");
    for (let i = 0; i < px.length; i += 4) px[i + 3] = Math.max(0, Math.min(1, (far([px[i], px[i + 1], px[i + 2]]) - 16) / 70)) * 255;
    x.putImageData(im, 0, 0);
  }
  // a screenshot often keeps a hairline along its edge: a full row of ink at the border with empty space right behind it
  const W2 = c.width, ink = (y: number) => { let n = 0; for (let i = 0; i < W2; i++) if (px[(y * W2 + i) * 4 + 3] > 40) n++; return n / W2; };
  for (const [from, step] of [[0, 1], [c.height - 1, -1]]) {
    const gap = [0, 1, 2, 3, 4, 5].findIndex((k) => ink(from + k * step) < 0.02);
    if (gap > 0 && ink(from) > 0.9) x.clearRect(0, step > 0 ? 0 : c.height - gap, W2, gap);
  }
  const o = trim(c, x.getImageData(0, 0, c.width, c.height).data); if (!o) throw new Error("ملف اللوجو فاضي");
  return upload(await toBlob(o, "image/png", 1), "logo");
}
