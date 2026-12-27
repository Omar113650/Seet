"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useBrand } from "@/components/BrandFrame";
import { api, waitJob } from "@/lib/api";
import { FORMAT_LABEL, MARKETS } from "@/lib/catalog";
import type { Job, Post, Trend } from "@/lib/types";

function timeLeft(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return "انتهت الصلاحية";
  const hrs = Math.round(diff / 3_600_000);
  if (hrs < 24) return `متبقي ${hrs} ساعة`;
  return `متبقي ${Math.round(hrs / 24)} يوم`;
}

export default function TrendsPage() {
  const { brand } = useBrand();
  const [trends, setTrends] = useState<Trend[] | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setTrends(await api<Trend[]>(`/api/brands/${brand.id}/trends`));
  }, [brand.id]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  async function scan() {
    setBusy("وكيل التريند بيرصد أحدث الموجات والتريندات المناسبة لبراندك…");
    setError(""); setMsg("");
    try {
      await waitJob(await api<Job>(`/api/brands/${brand.id}/trends/scan`, { method: "POST" }));
      await load();
      setMsg("تم تحديث رادار التريند بأفكار جديدة بميعاد انتهاء واضح.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function toPost(t: Trend) {
    setBusy(`بنحوّل «${t.title}» لبوست جاهز في المحتوى…`);
    setError(""); setMsg("");
    try {
      await api<{ trend: Trend; post: Post }>(`/api/brands/${brand.id}/trends/${t.id}/to-post`, { method: "POST" });
      await load();
      setMsg("اتحول لبوست مسودة في تبويب «المحتوى» — تقدر تعدله وتفحصه بحارس الجودة وتنشره.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function dismiss(id: string) {
    try {
      await api(`/api/brands/${brand.id}/trends/${id}`, { method: "DELETE" });
      setTrends((ts) => (ts || []).filter((x) => x.id !== id));
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <>
      <section className="panel agent">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <p className="eyebrow">وكيل التريند · Trend Radar Agent</p>
            <h2>رادار تريندات {MARKETS[brand.brief.market]?.label || "السوق"}</h2>
            <p className="muted">
              بيرصد الموجات والتريندات اليومية ويحولها لأفكار بوستات وريلز مناسبة لهوية براندك وليها ميعاد انتهاء واضح عشان تلحقها في وقتها.
            </p>
          </div>
          <button className="btn primary" type="button" disabled={!!busy} onClick={scan}>
            {busy ? "جاري الرصد…" : "ارصد تريندات النهارده"}
          </button>
        </div>
        {(busy || msg || error) && (
          <p className={`status ${error ? "err" : ""}`} aria-live="polite">
            {error || msg || busy}
          </p>
        )}
        {msg && (
          <div className="row">
            <Link className="btn sm outline-brand" href={`/brands/${brand.id}/content`}>افتح تبويب المحتوى ←</Link>
          </div>
        )}
      </section>

      {trends === null ? (
        <div className="skeleton" style={{ height: 180 }} />
      ) : trends.length === 0 ? (
        <div className="empty">
          <h3>مفيش تريندات مرصودة لسه</h3>
          <p>اضغط «ارصد تريندات النهارده» ووكيل التريند هيجيبلك أفكار فورية مناسبة لمجال {brand.name}.</p>
          <button className="btn primary" type="button" disabled={!!busy} onClick={scan}>ابدأ أول رصد</button>
        </div>
      ) : (
        <div className="grid2">
          {trends.map((t) => (
            <article key={t.id} className="panel" style={{ gap: 12 }}>
              <div className="meta">
                <span className="tag gold">{t.category}</span>
                <span className="tag">{FORMAT_LABEL[t.format] || t.format}</span>
                <span className="tag ok">صلة بالبراند {t.relevance}%</span>
                <span className="tag warn">{timeLeft(t.expires_at)}</span>
                {t.status === "used" && <span className="tag ok">اتحوّل لبوست ✓</span>}
              </div>

              <h3>{t.title}</h3>
              <p className="small muted">{t.summary}</p>

              <div className="note" style={{ color: "var(--fg)" }}>
                <b>الزاوية المقترحة لبراندك:</b> {t.angle}
              </div>

              <div className="card">
                <span className="small muted">الخطّاف (Headline)</span>
                <b>{t.hook}</b>
                <p className="small muted" style={{ whiteSpace: "pre-wrap" }}>{t.caption}</p>
                {t.hashtags.length > 0 && <p className="small" style={{ color: "var(--lilac)" }}>{t.hashtags.join(" ")}</p>}
              </div>

              <div className="row">
                {t.status === "used" ? (
                  <Link className="btn sm outline-brand" href={`/brands/${brand.id}/content`}>شوفه في المحتوى</Link>
                ) : (
                  <button className="btn sm primary" type="button" disabled={!!busy} onClick={() => toPost(t)}>
                    حوّل لبوست جاهز
                  </button>
                )}
                <div className="spacer" />
                <button className="btn sm" type="button" disabled={!!busy} onClick={() => dismiss(t.id)}>تجاهل</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
