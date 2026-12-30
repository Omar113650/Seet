"use client";

import { useEffect, useRef, useState } from "react";
import { api, waitJob } from "@/lib/api";
import { ALL_LAYOUTS } from "@/lib/catalog";
import { drawPost } from "@/lib/render";
import type { DesignVariant, Dna, Job, Post } from "@/lib/types";

const note = (v: DesignVariant) => (v.cuts ? "بصورة منتجك · بدون مراجعة" : `${v.mode === "template" && v.bg_url ? "الخلفية فقط · " : ""}${VERDICT[v.verdict]}${v.notes[0] ? `: ${v.notes[0]}` : ""}`);
const VERDICT: Record<DesignVariant["verdict"], string> = { pass: "اجتاز المراجعة", warn: "محتاج نظرة", fail: "المراجع مش مقتنع", unchecked: "لسه ما اتراجعش" };

/** The post drawn with one of its options. AI designs are finished pictures; templates are drawn live with the brand's type. */
export function PostCanvas({ post, dna, variant, label }: { post: Post; dna: Dna; variant?: DesignVariant; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    drawPost(ref.current, dna, variant ? {
      ...post, bg_url: variant.bg_url ?? post.bg_url,
      design: { ...post.design, mode: variant.mode, layout: variant.layout || post.design?.layout, cuts: variant.cuts, ratio: variant.ratio, ai_design_url: variant.image_url },
    } : post);
  }, [post, dna, variant]);
  return <canvas ref={ref} role="img" aria-label={label || `تصميم: ${post.headline}`} />;
}

let profile: Promise<{ free_ai_only: boolean }> | undefined;

export default function DesignPicker({ post, dna, onChange }: { post: Post; dna: Dna; onChange: (p: Post) => void }) {
  const [free, setFree] = useState<boolean | null>(null);
  useEffect(() => {
    profile ??= api<{ free_ai_only: boolean }>("/api/health");
    profile.then(info => setFree(!!info.free_ai_only)).catch(() => { profile = undefined; });
  }, []);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const options = post.design?.variants || [];
  const d = post.design || {};
  const isOn = (v: DesignVariant) => (v.mode === "ai" ? d.mode === "ai" && d.ai_design_url === v.image_url
    : d.mode !== "ai" && d.layout === v.layout && (!v.bg_url || v.bg_url === post.bg_url));

  async function make(mode: "both" | "template" | "ai") {
    setBusy(mode === "ai" ? "الـ AI بيصمم والمراجع بيبص…" : "بنجهّز كذا تصميم للبوست ده…"); setMsg("");
    try {
      const job = await waitJob(await api<Job>(`/api/posts/${post.id}/designs`, { body: { mode } }), undefined, 600_000);
      onChange({ ...post, design: { ...d, variants: job.result.variants } });
      setMsg((job.result.warnings || []).join(" · "));
    } catch (e: any) { setMsg(e.message); } finally { setBusy(""); }
  }
  async function choose(v: DesignVariant) {
    setMsg("");
    try { onChange(await api<Post>(`/api/posts/${post.id}/designs/${v.id}/choose`, { method: "POST" })); } catch (e: any) { setMsg(e.message); }
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {options.length > 0 && (
        <div className="picks" role="group" aria-label="اختار تصميم">
          {options.map((v) => (
            <button key={v.id} type="button" className="pick" aria-pressed={isOn(v)} onClick={() => choose(v)}>
              <span className="tile-pic"><PostCanvas post={post} dna={dna} variant={v} label={v.mode === "ai" ? "تصميم AI كامل" : ALL_LAYOUTS[v.layout || ""]} /></span>
              <b>{v.mode === "ai" ? "تصميم AI كامل" : ALL_LAYOUTS[v.layout || ""]}</b>
              <small>{note(v)}</small>
            </button>
          ))}
        </div>
      )}
      <div className="row" style={{ gap: 8 }}>
        <button className="btn sm" type="button" disabled={!!busy} onClick={() => make("template")}>{options.length ? "تمبلتس تانية" : "تمبلتس بروفشنال"}</button>
        {free === false && <>
        <button className="btn sm" type="button" disabled={!!busy} onClick={() => make("ai")}>تصميم AI كامل</button>
        <button className="btn sm" type="button" disabled={!!busy} onClick={() => make("both")}>الاتنين</button>
        </>}
        {free && <span className="small muted">تصميم مجاني بصورة منتجك أو خلفية، والنص العربي قابل للتعديل.</span>}
      </div>
      {(busy || msg) && <p className="status small" aria-live="polite">{busy || msg}</p>}
    </div>
  );
}
