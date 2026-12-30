"use client";

import { useState } from "react";
import { api, waitJob } from "@/lib/api";
import { ALL_LAYOUTS as LAYOUTS } from "@/lib/catalog";
import type { Brand, Job, StyleRef } from "@/lib/types";
import { cutLogo, cutProduct, shrink } from "@/lib/cutout";
import { CloseIcon } from "./UiIcons";

const KINDS: { id: StyleRef["kind"]; title: string; help: string }[] = [
  { id: "product", title: "صور شغلك الحقيقية", help: "صورة لكل منتج، باين كامل. بنشيل الخلفية لوحدنا، وانت اكتب اسمه تحتها عشان يظهر في التصميمات." },
  { id: "own", title: "بوستاتك القديمة", help: "عشان نكمّل على ستايلك ونحسّنه." },
  { id: "competitor", title: "بوستات المنافسين", help: "بنتعلم منها ونطلع مختلفين عنها. مش بننسخها، ومش بتدخل في أي تصميم." },
];

/** What the design studio learns from: the brand's photos, its posts, and the competition. */
export default function StyleKit({ brand, onBrand }: { brand: Brand; onBrand: (b: Brand) => void }) {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [rival, setRival] = useState("");
  const refs = brand.style?.refs || [];
  const profile = brand.style?.profile;
  const studied = refs.filter((r) => r.kind !== "product").length;

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label); setMsg("");
    try { await fn(); } catch (e: any) { setMsg(e.message); } finally { setBusy(""); }
  }
  const addProducts = async (files: File[]) => {
    setMsg("");
    const failed: string[] = [];
    for (const [i, f] of files.entries()) {
      setBusy(`بنشيل خلفية صورة ${i + 1} من ${files.length}${i ? "" : ". أول مرة بتاخد شوية"}…`);
      try {
        const form = new FormData();
        form.append("kind", "product");
        form.append("files", await shrink(f));
        try { form.append("cut", await cutProduct(f)); } catch (e: any) { failed.push(`${f.name}: ${e.message}`); } // still useful as a background
        onBrand(await api<Brand>(`/api/brands/${brand.id}/style/refs`, { form }));
      } catch (e: any) { failed.push(`${f.name}: ${e.message}`); }
    }
    setBusy(""); setMsg(failed.join(" · "));
  };
  const rename = (r: StyleRef, note: string) => { if (note.trim() !== r.note) run("بنحفظ الاسم…", async () => onBrand(await api<Brand>(`/api/brands/${brand.id}/style/refs/${r.id}`, { method: "PATCH", body: { note } }))); };
  const setLogo = (part: "logo" | "mark", f: File) => run("بنجهّز اللوجو…", async () => {
    const form = new FormData();
    form.append("part", part);
    form.append("file", await cutLogo(f));
    onBrand(await api<Brand>(`/api/brands/${brand.id}/logo`, { form }));
  });
  const dropLogo = () => run("", async () => onBrand(await api<Brand>(`/api/brands/${brand.id}/logo`, { method: "DELETE" })));
  const upload = (kind: StyleRef["kind"], files: FileList) => kind === "product" ? addProducts(Array.from(files).slice(0, 12)) : run("بنرفع الصور…", async () => {
    const form = new FormData();
    form.append("kind", kind);
    Array.from(files).slice(0, 12).forEach((f) => form.append("files", f));
    onBrand(await api<Brand>(`/api/brands/${brand.id}/style/refs`, { form }));
  });
  const importIg = (kind: "own" | "competitor") => run("بنقرا البوستات من انستجرام…", async () => {
    onBrand(await api<Brand>(`/api/brands/${brand.id}/style/import`, { body: { kind, username: kind === "competitor" ? rival : "" } }));
    setRival("");
  });
  const remove = (id: string) => run("", async () => onBrand(await api<Brand>(`/api/brands/${brand.id}/style/refs/${id}`, { method: "DELETE" })));
  const study = () => run("بندرس البوستات ونكتب ستايل البراند…", async () => {
    await waitJob(await api<Job>(`/api/brands/${brand.id}/style/study`, { method: "POST" }), undefined, 300_000);
    onBrand(await api<Brand>(`/api/brands/${brand.id}`));
  });

  return (
    <details className="panel" open={!refs.length ? undefined : !profile}>
      <summary style={{ cursor: "pointer", fontWeight: 600, minHeight: 28 }}>ستايل البراند والمنافسين{profile ? "" : " · ضيف صورك عشان التصميمات تبقى شبهك"}</summary>
      {brand.dna && (
        <section style={{ display: "grid", gap: 10, marginTop: 16 }}>
          <div><h3>لوجو العميل</h3><p className="small muted" style={{ margin: 0 }}>بيتحط على كل تصميم بدل اللوجو المتولّد. لو خلفيته سادة هنشيلها.</p></div>
          <div className="row" style={{ gap: 12 }}>
            {brand.dna.logo_url && <span className="logochip"><img src={brand.dna.logo_url} alt="اللوجو الحالي" /></span>}
            {brand.dna.mark_url && <span className="logochip"><img src={brand.dna.mark_url} alt="الرمز الحالي" /></span>}
            {(["logo", "mark"] as const).map((part) => (
              <label key={part} className="btn sm" style={{ cursor: "pointer" }}>{part === "logo" ? "ارفع اللوجو" : "الرمز لوحده (اختياري)"}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={!!busy} onChange={(e) => { if (e.target.files?.[0]) setLogo(part, e.target.files[0]); e.target.value = ""; }} />
              </label>
            ))}
            {(brand.dna.logo_url || brand.dna.mark_url) && <button type="button" className="btn sm" disabled={!!busy} onClick={dropLogo}>شيل اللوجو</button>}
          </div>
        </section>
      )}
      <div className="style-cols" style={{ marginTop: 16 }}>
        {KINDS.map((k) => (
          <section key={k.id} style={{ display: "grid", gap: 10, alignContent: "start" }}>
            <div><h3>{k.title}</h3><p className="small muted" style={{ margin: 0 }}>{k.help}</p></div>
            <div className="refs">
              {refs.filter((r) => r.kind === k.id).map((r) => (
                // eslint-disable-next-line @next/next/no-img-element
                <span key={r.id} className={r.kind === "product" ? "refbox" : undefined}>
                  <span className={`ref ${r.cut_url ? "cut" : ""}`}><img src={r.cut_url || r.url} alt={r.note || k.title} loading="lazy" /><button type="button" aria-label="شيل الصورة" disabled={!!busy} onClick={() => remove(r.id)}><CloseIcon size={14} /></button></span>
                  {r.kind === "product" && <input type="text" defaultValue={r.note} maxLength={60} placeholder="اسم المنتج" aria-label="اسم المنتج" onBlur={(e) => rename(r, e.target.value)} />}
                </span>
              ))}
            </div>
            <label className="btn sm" style={{ justifySelf: "start", cursor: "pointer" }}>ارفع صور
              <input type="file" multiple accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={!!busy} onChange={(e) => { if (e.target.files?.length) upload(k.id, e.target.files); e.target.value = ""; }} />
            </label>
            {k.id === "own" && <button type="button" className="btn sm" style={{ justifySelf: "start" }} disabled={!!busy} onClick={() => importIg("own")}>هات آخر بوستات انستجرام</button>}
            {k.id === "competitor" && (
              <form className="row" style={{ gap: 8, flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); importIg("competitor"); }}>
                <input type="text" dir="ltr" value={rival} onChange={(e) => setRival(e.target.value)} placeholder="@competitor" aria-label="حساب المنافس على انستجرام" style={{ minWidth: 0 }} />
                <button type="submit" className="btn sm" disabled={!!busy || rival.trim().length < 2}>هات</button>
              </form>
            )}
          </section>
        ))}
      </div>
      {profile && (
        <div className="style-cols" style={{ marginTop: 24, paddingTop: 20, borderTop: "1px solid var(--line)" }}>
          <div><h3>ستايلنا</h3><p style={{ margin: 0 }}>{profile.summary}</p>{profile.gap && <p style={{ margin: "8px 0 0" }}><b>اللي محدش بيعمله: </b>{profile.gap}</p>}</div>
          <div><h3>نعمل</h3><ul className="clean">{profile.do.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div><h3>نبعد عن</h3><ul className="clean">{profile.avoid.map((x) => <li key={x}>{x}</li>)}</ul><p className="small muted" style={{ margin: "8px 0 0" }}>التمبلتس الأنسب: {profile.templates.map((t) => LAYOUTS[t]).join("، ")}</p></div>
        </div>
      )}
      <div className="row" style={{ marginTop: 16 }}>
        <button type="button" className="btn" disabled={!!busy || studied < 3} onClick={study}>{profile ? "ادرس تاني" : "ادرس الستايل"}</button>
        <span className="small muted" aria-live="polite">{busy || msg || (studied < 3 ? "محتاجين 3 بوستات على الأقل ليك أو للمنافسين" : "")}</span>
      </div>
    </details>
  );
}
