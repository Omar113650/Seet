"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useBrand } from "@/components/BrandFrame";
import { CheckIcon, RefreshIcon } from "@/components/UiIcons";
import { api, waitJob } from "@/lib/api";
import { MONTHS } from "@/lib/catalog";
import type { Brand, Job, MonthlyReport } from "@/lib/types";

function currentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function recentMonths(n = 6): string[] {
  const d = new Date();
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const dt = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

const KPI_STATUS: Record<string, [string, string]> = {
  on_track: ["على المسار", "ok"],
  needs_attention: ["محتاج تركيز", "warn"],
  no_data: ["مستني بيانات المنصات", ""],
};

export default function ReportsPage() {
  const { brand, setBrand } = useBrand();
  const [reports, setReports] = useState<MonthlyReport[] | null>(null);
  const [month, setMonth] = useState(currentMonthKey());
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setReports(await api<MonthlyReport[]>(`/api/brands/${brand.id}/reports`));
  }, [brand.id]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  async function syncMetricsFirst() {
    setBusy("بنحدّث أرقام التفاعل والوصول من المنصات...");
    setError(""); setMsg("");
    try {
      const r = await api<{ synced: number; published_count: number; totals: { reach: number; likes: number; comments: number; shares: number }; simulated: boolean }>(
        `/api/brands/${brand.id}/metrics/sync`,
        { method: "POST" },
      );
      setMsg(
        r.published_count === 0
          ? "مفيش بوستات منشورة لسه — انشر بوست من تبويب «النشر والنتايج» الأول."
          : `اتحدّثت أرقام ${r.synced} بوست (وصول: ${r.totals.reach.toLocaleString("en-US")}${r.simulated ? " · تجريبي" : ""}). تقدر تولّد التقرير دلوقتي.`,
      );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function generate() {
    setBusy(`وكيل التحليل بيجمع أرقام شهر ${month} ويقارنها بأهداف الاستراتيجية...`);
    setError(""); setMsg("");
    try {
      await waitJob(await api<Job>(`/api/brands/${brand.id}/reports/generate`, { body: { month } }));
      await load();
      setMsg(`تقرير شهر ${month} جاهز!`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function applyToStrategy(r: MonthlyReport) {
    setBusy("بنحدّث الاستراتيجية بتوصيات التقرير...");
    setError(""); setMsg("");
    try {
      const res = await api<{ brand: Brand; report: MonthlyReport }>(
        `/api/brands/${brand.id}/reports/${r.id}/apply-strategy`,
        { method: "POST" },
      );
      setBrand(res.brand);
      setReports((rs) => (rs || []).map((x) => (x.id === r.id ? res.report : x)));
      setMsg("اتحدّثت الاستراتيجية بنتايج التقرير الشهري! تقدر تشوف التحديث في تبويب الاستراتيجية.");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  const labelMonth = (mk: string) => {
    const [y, m] = mk.split("-").map(Number);
    return `${MONTHS[(m || 1) - 1]} ${y}`;
  };

  return (
    <>
      <section className="panel agent">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <p className="eyebrow">وكيل التحليل · Monthly Report Agent</p>
            <h2>التقرير الشهري وحلقة تحديث الاستراتيجية</h2>
            <p className="muted">
              بيقارن الأداء الفعلي (المنشور + التفاعل والوصول) مقابل مؤشرات الاستراتيجية، ويديك زر واحد يحدّث الاستراتيجية للشهر الجاي.
            </p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="اختر الشهر" style={{ width: 165 }}>
              {recentMonths().map((mk) => <option key={mk} value={mk}>{labelMonth(mk)}</option>)}
            </select>
            <button className="btn outline-brand" type="button" disabled={!!busy} onClick={syncMetricsFirst}>
              <RefreshIcon size={14} />
              <span>سحب النتايج</span>
            </button>
            <button className="btn primary" type="button" disabled={!!busy} onClick={generate}>
              {busy ? "جاري التحليل..." : "ولّد تقرير الشهر"}
            </button>
          </div>
        </div>
        {(busy || msg || error) && (
          <p className={`status ${error ? "err" : ""}`} aria-live="polite">
            {error || msg || busy}
          </p>
        )}
      </section>

      {reports === null ? (
        <div className="skeleton" style={{ height: 220 }} />
      ) : reports.length === 0 ? (
        <div className="empty">
          <h3>لسه مفيش تقارير شهرية</h3>
          <p>اختار الشهر واضغط «ولّد تقرير الشهر» عشان تشوف الأداء الفعلي مقارنة بأهداف الاستراتيجية.</p>
          <button className="btn primary" type="button" disabled={!!busy} onClick={generate}>ولّد أول تقرير</button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {reports.map((r) => {
            const eng = r.stats.engagement || { likes: 0, comments: 0, shares: 0, reach: 0 };
            return (
              <section key={r.id} className="panel" style={{ gap: 18 }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div>
                    <p className="eyebrow">تقرير {labelMonth(r.month)}</p>
                    <h3>ملخص الأداء</h3>
                  </div>
                  <div className="row">
                    {r.applied_to_strategy ? (
                      <span className="tag ok"><CheckIcon size={13} /> اتحدّثت بيه الاستراتيجية</span>
                    ) : (
                      <button className="btn sm primary" type="button" disabled={!!busy || !brand.strategy} onClick={() => applyToStrategy(r)}>
                        حدّث الاستراتيجية من التقرير
                      </button>
                    )}
                    <button className="btn sm" type="button" onClick={() => window.print()}>طباعة / PDF</button>
                  </div>
                </div>

                <p style={{ fontSize: 16 }}>{r.summary}</p>

                <div className="kpi">
                  <div><span className="small muted">إجمالي المحتوى</span><b>{r.stats.total_posts}</b><span className="small muted">{r.stats.approved} معتمد</span></div>
                  <div><span className="small muted">اتنشر فعلياً</span><b>{r.stats.published}</b><span className="small muted">{r.stats.scheduled} مجدول</span></div>
                  <div><span className="small muted">الريلز</span><b>{r.stats.by_format?.reel || 0}</b><span className="small muted">{r.stats.by_format?.post || 0} بوست</span></div>
                  <div>
                    <span className="small muted">التفاعل والوصول</span>
                    <b>{(eng.likes + eng.comments + eng.shares).toLocaleString("en-US")}</b>
                    <span className="small muted">وصول: {eng.reach.toLocaleString("en-US")}</span>
                  </div>
                </div>

                {r.kpi_progress.length > 0 && (
                  <div className="tbl">
                    <table>
                      <thead><tr><th>المؤشر</th><th>الهدف في الاستراتيجية</th><th>الفعلي</th><th>الحالة</th></tr></thead>
                      <tbody>
                        {r.kpi_progress.map((k) => {
                          const [lbl, cls] = KPI_STATUS[k.status] || [k.status, ""];
                          return (
                            <tr key={k.name}>
                              <td><b>{k.name}</b></td>
                              <td>{k.target}</td>
                              <td>{k.actual}</td>
                              <td><span className={`tag ${cls}`}>{lbl}</span></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="grid3">
                  <div className="card">
                    <b>أبرز المكاسب</b>
                    <ul className="clean small">{r.wins.map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                  <div className="card">
                    <b>الفجوات والفرص</b>
                    <ul className="clean small">{r.gaps.map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                  <div className="card">
                    <b>توصيات الشهر الجاي</b>
                    <ul className="clean small">{r.recommendations.map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                </div>

                {!brand.strategy && (
                  <p className="small muted">
                    اعمل الاستراتيجية من <Link href={`/brands/${brand.id}/discovery`}>الدراسة</Link> الأول عشان تقدر تطبق تحديثات التقرير عليها تلقائياً.
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
