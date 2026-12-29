// Puts the free background remover in public/cutout before dev and build: the ONNX runtime from node_modules and an
// open model (silueta, a smaller U2-Net) from its official release. It runs in the visitor's browser, so photos are cut
// on their own device with no paid key. If the download fails the build goes on and the app asks for a transparent PNG.
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public", "cutout"), dist = path.join(root, "node_modules", "onnxruntime-web", "dist");
const MODEL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/silueta.onnx";
const SHA = "75da6c8d2f8096ec743d071951be73b4a8bc7b3e51d9a6625d63644f90ffeedb";
const good = (b) => createHash("sha256").update(b).digest("hex") === SHA;

await mkdir(out, { recursive: true });
for (const f of ["ort.wasm.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) await copyFile(path.join(dist, f), path.join(out, f));
const file = path.join(out, "model.onnx");
if (!(await readFile(file).then(good, () => false))) {
  try {
    const r = await fetch(MODEL, { signal: AbortSignal.timeout(180_000) });
    const data = Buffer.from(await r.arrayBuffer());
    if (!r.ok || !good(data)) throw new Error(`HTTP ${r.status}, ${data.length} bytes`);
    await writeFile(file, data);
    console.log("cutout: model ready");
  } catch (e) {
    console.warn(`cutout: model not downloaded (${e.message}). Automatic background removal stays off in this build.`);
  }
}
