"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useBrand } from "@/components/BrandFrame";
import { PostCanvas } from "@/components/DesignPicker";
import PostCard from "@/components/PostCard";
import StyleKit from "@/components/StyleKit";
import { CloseIcon, SparkIcon } from "@/components/UiIcons";
import { api, waitJob } from "@/lib/api";
import { FORMAT_LABEL, MONTHS } from "@/lib/catalog";
import type { Job, Post } from "@/lib/types";

type Ym = { y: number; m: number };
const key = (o: Ym) => `${o.y}-${String(o.m).padStart(2, "0")}`;

function nextMonths(n = 6): Ym[] {
  const out: Ym[] = [];
  const d = new Date();
  let y = d.getFullYear(), m = d.getMonth() + 1;
  for (let i = 0; i < n; i++) {
    if (m > 12) { m = 1; y++; }
    out.push({ y, m: m++ });
  }
  return out;
}

const QUICK = [
  "جهزلي محتوى أسبوع وانشر كل يوم في أفضل وقت",
  "ارصد تريندات النهارده المناسبة لبراندنا",
  "راجع آخر المسودات بحارس الجودة",
  "اعمل التقرير الشهري لبراندنا",
  "وريني حالة البوستات المجدولة والمنشورة",
];

type Stage = "review" | "ready" | "live";
const stageOf = (p: Post): Stage => (p.status === "published" ? "live" : p.status === "failed" ? "review" : p.approved || p.status !== "draft" ? "ready" : "review");
const FILTERS: ["all" | Stage, string][] = [["all", "الكل"], ["review", "محتاج مراجعة"], ["ready", "معتمد ومجدول"], ["live", "منشور"]];
const tagOf = (p: Post): [string, string] => (p.status === "failed" ? ["فشل النشر", "bad"] : p.status === "published" ? ["منشور", "ok"]
  : p.status === "scheduled" || p.status === "publishing" ? ["مجدول", "info"] : p.approved ? ["معتمد", "ok"] : ["محتاج مراجعة", "warn"]);

export default function ContentPage() {
  const { brand, setBrand } = useBrand();
  const [months, setMonths] = useState<Ym[]>(() => nextMonths());
  const [sel, setSel] = useState<Ym>(() => { const m = nextMonths(); return m[0]; });
  const k = key(sel);
  const [posts, setPosts] = useState<Post[]>([]);
  const [occasions, setOccasions] = useState<{ day: number; title: string }[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [command, setCommand] = useState("");
  const [agentMsg, setAgentMsg] = useState("");
  const [filter, setFilter] = useState<"all" | Stage>("all");
  const [picked, setPicked] = useState("");
  const [open, setOpen] = useState(false); // the review opens as its own screen on a phone

  const load = useCallback(async () => {
    setPosts(await api<Post[]>(`/api/brands/${brand.id}/posts?month=${k}`));
    setOccasions(await api(`/api/occasions?year=${sel.y}&month=${sel.m}&market=${brand.brief.market}`));
  }, [brand.id, brand.brief.market, k, sel]);
  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  const missingPhotos = useMemo(() => posts.filter((p) => p.status === "draft" && !p.bg_url && !p.design?.cuts?.length).length, [posts]);

  if (!brand.dna) return <div className="empty"><p>محتاج هوية البراند الأول.</p><Link className="btn primary" href={`/brands/${brand.id}`}>روح للهوية</Link></div>;

  async function task(label: string, fn: () => Promise<void>) {
    setBusy(true); setError(""); setStatus(label);
    try { await fn(); } catch (e: any) { setError(e.message); } finally { setBusy(false); setStatus(""); }
  }

  const generate = () => task("وكيل المحتوى بيخطط الشهر ويصمم البوستات… (ممكن ياخد دقيقة)", async () => {
    await waitJob(await api<Job>(`/api/brands/${brand.id}/calendar`, { body: { year: sel.y, month: sel.m } }));
    await load();
  });

  const photos = () => task(`الـ AI بيعمل صور لـ ${missingPhotos} بوست… (حوالي 10 ثواني لكل صورة)`, async () => {
    const job = await waitJob(await api<Job>(`/api/brands/${brand.id}/images`, { body: { month: k } }), undefined, 600_000);
    await load();
    if (job.result?.failed) setError(`${job.result.failed} صورة ما اتعملتش. جرّب تاني على البوستات دي.`);
  });

  const runAgent = (cmd: string) => task("المنسّق بيوزّع أمرك على الوكلاء المتخصصين…", async () => {
    setAgentMsg("");
    const job = await waitJob(await api<Job>(`/api/brands/${brand.id}/agent`, { body: { command: cmd } }));
    setAgentMsg(job.result?.message || "تم.");
    const first: string | undefined = job.result?.months?.[0];
    if (first) {
      const [y, m] = first.split("-").map(Number);
      setMonths((ms) => (ms.some((o) => o.y === y && o.m === m) ? ms : [...ms, { y, m }].sort((a, b) => a.y - b.y || a.m - b.m)));
      if (first === k) await load(); else setSel({ y, m });
    } else if (job.result?.intent === "quality_review") {
      await load();
    }
  });

  const shown = posts.filter((p) => filter === "all" || stageOf(p) === filter);
  const current = shown.find((p) => p.id === picked) || shown[0];
  const waiting = posts.filter((p) => stageOf(p) === "review").length;
  return (
    <>
      <header className="board-head">
        <div>
          <h1>المحتوى</h1>
          <p>{posts.length ? (waiting ? `${waiting} بوست مستني موافقتك` : "كل البوستات اتراجعت") : "لسه مفيش بوستات في الشهر ده"}</p>
        </div>
        <select aria-label="الشهر" value={k} onChange={(e) => { const [y, m] = e.target.value.split("-").map(Number); setSel({ y, m }); }}>
          {months.map((o) => <option key={key(o)} value={key(o)}>{MONTHS[o.m - 1]} {o.y}</option>)}
        </select>
        <button className={`btn ${posts.length ? "" : "primary"}`} type="button" disabled={busy} onClick={generate}>{posts.length ? "خطة جديدة" : "جهّز خطة الشهر"}</button>
      </header>

      <form className="askbar" onSubmit={(e) => { e.preventDefault(); if (command.trim().length > 2) runAgent(command); }}>
        <SparkIcon size={20} />
        <input type="text" list="asks" value={command} onChange={(e) => setCommand(e.target.value)} placeholder="اطلب اللي محتاجه، مثلاً: 5 بوستات عن عروض الشهر" aria-label="اطلب من صيت" />
        <datalist id="asks">{QUICK.map((q) => <option key={q} value={q} />)}</datalist>
        <button className="btn ink" type="submit" disabled={busy || command.trim().length < 3}>نفّذ</button>
      </form>
      {(status || error) && <p className={`status ${error ? "err" : ""}`} aria-live="polite">{error || status}</p>}
      {agentMsg && <p className="note" style={{ whiteSpace: "pre-wrap" }}>{agentMsg}</p>}

      {posts.length > 0 && (
        <>
          <div className="board-head">
            <div className="filters" role="group" aria-label="تصفية البوستات">
              {FILTERS.map(([id, label]) => (
                <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label} {id === "all" ? posts.length : posts.filter((p) => stageOf(p) === id).length}</button>
              ))}
            </div>
            {missingPhotos > 0 && <button className="btn sm" type="button" disabled={busy} onClick={photos}>صور لـ {missingPhotos} بوست ناقصهم</button>}
          </div>
          {!shown.length && <p className="muted">مفيش بوستات هنا دلوقتي.</p>}
          {current && (
            <div className="board">
              <div className="tiles">
                {shown.map((p) => (
                  <button key={p.id} type="button" className="tile" aria-pressed={p.id === current.id} onClick={() => { setPicked(p.id); setOpen(true); }}>
                    <span className="tile-pic"><PostCanvas post={p} dna={brand.dna!} /></span>
                    <span className="tile-meta"><span>{p.day} {MONTHS[sel.m - 1]}</span><span>{FORMAT_LABEL[p.format] || p.format}</span></span>
                    <span className={`tag ${tagOf(p)[1]}`}>{tagOf(p)[0]}</span>
                  </button>
                ))}
              </div>
              <aside className={`review ${open ? "open" : ""}`} aria-label="مراجعة البوست">
                <button type="button" className="btn sm review-close" style={{ marginBottom: 8 }} onClick={() => setOpen(false)}><CloseIcon size={16} />رجوع للمحتوى</button>
                <PostCard key={current.id} post={current} dna={brand.dna} onChange={(np) => setPosts((ps) => ps.map((x) => (x.id === np.id ? np : x)))} />
              </aside>
            </div>
          )}
        </>
      )}

      {occasions.length > 0 && <p className="small muted" style={{ margin: 0 }}>مناسبات الشهر: {occasions.map((o) => `${o.title} (${o.day} ${MONTHS[sel.m - 1]})`).join("، ")}</p>}
      <StyleKit brand={brand} onBrand={setBrand} />
    </>
  );
}
