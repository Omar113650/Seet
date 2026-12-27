"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useBrand } from "@/components/BrandFrame";
import { ChartIcon, LinkIcon, ShieldCheckIcon } from "@/components/UiIcons";
import { api, waitJob } from "@/lib/api";
import { AD_OBJECTIVES, AD_PLATFORMS, MARKETS } from "@/lib/catalog";
import type { AdPlan, Campaign, Job, SocialAccount } from "@/lib/types";

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const CAMPAIGN_STATUS: Record<string, [string, string]> = {
  draft: ["مسودة", ""],
  ready: ["جاهزة (اربط حساب إعلانات)", "warn"],
  created_paused: ["اتعملت في Meta (موقوفة)", "ok"],
  active: ["شغّالة في Meta (ACTIVE)", "ok"],
  failed: ["فشلت", "bad"],
};

export default function AdsPage() {
  const { brand } = useBrand();
  const cur = MARKETS[brand.brief.market]?.cur || "EGP";
  const [form, setForm] = useState({ objective: AD_OBJECTIVES[0], budget: brand.brief.market === "SA" ? 1500 : 5000, days: 14, platforms: [AD_PLATFORMS[0]] });
  const [plan, setPlan] = useState<AdPlan | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [adAccount, setAdAccount] = useState<SocialAccount | null>(null);
  const [insights, setInsights] = useState<Record<string, any>>({});
  const [roasCfg, setRoasCfg] = useState({ cpm: brand.brief.market === "SA" ? 18 : 65, ctr: 2.2, conv: 4.5, aov: brand.brief.market === "SA" ? 220 : 650 });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const estImpressions = Math.round((Math.max(100, form.budget) / Math.max(1, roasCfg.cpm)) * 1000);
  const estClicks = Math.round(estImpressions * (Math.max(0.1, roasCfg.ctr) / 100));
  const estOrders = Math.round(estClicks * (Math.max(0.1, roasCfg.conv) / 100));
  const estRevenue = estOrders * Math.max(1, roasCfg.aov);
  const estRoas = form.budget > 0 ? estRevenue / form.budget : 0;

  const load = useCallback(async () => {
    const [camps, accts] = await Promise.all([
      api<Campaign[]>("/api/ads/campaigns"),
      api<SocialAccount[]>("/api/social/accounts"),
    ]);
    setCampaigns(camps.filter((c) => c.brand_id === brand.id));
    setAdAccount(accts.find((a) => a.platform === "meta_ads") || null);
  }, [brand.id]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  async function generate() {
    setBusy("gen"); setError("");
    try {
      const job = await waitJob(await api<Job>(`/api/brands/${brand.id}/ads/plan`, { body: form }));
      setPlan(job.result.plan);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(""); }
  }
  async function save() {
    setBusy("save"); setError("");
    try { await api("/api/ads/campaigns", { body: { brand_id: brand.id, plan } }); setPlan(null); await load(); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(""); }
  }
  async function launch(id: string) {
    setBusy(`launch-${id}`); setError("");
    try { await api(`/api/ads/campaigns/${id}/launch`, { method: "POST" }); await load(); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(""); }
  }
  async function loadInsights(id: string) {
    setBusy(`ins-${id}`); setError("");
    try { setInsights((prev) => ({ ...prev, [id]: null })); const res = await api(`/api/ads/campaigns/${id}/insights`); setInsights((prev) => ({ ...prev, [id]: res })); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(""); }
  }
  async function remove(id: string) {
    setBusy(`del-${id}`); setError("");
    try { await api(`/api/ads/campaigns/${id}`, { method: "DELETE" }); await load(); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(""); }
  }
  async function toggle(id: string, active: boolean) {
    setBusy(`tgl-${id}`); setError("");
    try { await api(`/api/ads/campaigns/${id}/toggle`, { method: "PATCH", body: { active } }); await load(); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(""); }
  }

  return (
    <>
      <section className="panel agent">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <p className="eyebrow">وكيل الإعلانات · Paid Ads Agent</p>
            <h2>خطط حملتك وتابع النتايج</h2>
            <p className="muted">حدد الهدف والميزانية، ووكيل الإعلانات يقترح الجمهور وتوزيع الميزانية ونصوص الإعلانات وينشئ الحملة موقوفة (PAUSED).</p>
          </div>
          <Link href="/settings" className={`pill ${adAccount ? "ok" : "warn"}`} style={{ textDecoration: "none", color: "inherit" }}>
            <span className="dot" />
            <span>{adAccount ? `Meta Ads: ${adAccount.name}` : "اربط Meta Ads"}</span>
          </Link>
        </div>

        <div className="grid3">
          <label className="f">الهدف<select value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })}>{AD_OBJECTIVES.map((o) => <option key={o}>{o}</option>)}</select></label>
          <label className="f">الميزانية الكلية ({cur})<input type="number" min={100} step={50} value={form.budget} onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })} /></label>
          <label className="f">المدة (يوم)<input type="number" min={1} max={90} value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })} /></label>
        </div>
        <div className="f">
          <span>المنصات</span>
          <div className="row">
            {AD_PLATFORMS.map((x) => (
              <button key={x} type="button" className="chip" aria-pressed={form.platforms.includes(x)}
                onClick={() => setForm({ ...form, platforms: form.platforms.includes(x) ? form.platforms.filter((p) => p !== x) : [...form.platforms, x] })}>{x}</button>
            ))}
          </div>
        </div>
        <div className="row">
          <button className="btn primary" type="button" disabled={!!busy || !form.platforms.length || form.budget <= 0} onClick={generate}>
            {busy === "gen" ? "وكيل الإعلانات بيخطط..." : "اقترح الحملة"}
          </button>
          <span className="small muted">الميزانية اليومية: <b>{fmt(form.budget / Math.max(1, form.days))} {cur}</b></span>
        </div>
        {error && <p className="status err">{error}</p>}
      </section>

      <section className="panel">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <p className="eyebrow">حاسبة العائد الإعلاني · ROAS Estimator</p>
            <h3>احسب العائد المتوقع قبل ما تصرف جنيه</h3>
            <p className="small muted">تقديرات استرشادية مبنية على ميزانيتك ({fmt(form.budget)} {cur}) ومتوسط تكلفة الوصول ومعدل التحويل في مجالك.</p>
          </div>
          <span className={`tag ${estRoas >= 3 ? "ok" : estRoas >= 1.5 ? "gold" : "bad"}`} dir="ltr" style={{ fontSize: 14, padding: "6px 14px" }}>
            ROAS {estRoas.toFixed(2)}x
          </span>
        </div>
        <div className="grid3">
          <label className="f">تكلفة الألف ظهور CPM ({cur})
            <input type="number" min={5} step={5} value={roasCfg.cpm} onChange={(e) => setRoasCfg({ ...roasCfg, cpm: Number(e.target.value) })} />
          </label>
          <label className="f">نسبة النقر CTR (%)
            <input type="number" min={0.2} max={15} step={0.1} value={roasCfg.ctr} onChange={(e) => setRoasCfg({ ...roasCfg, ctr: Number(e.target.value) })} />
          </label>
          <label className="f">معدل التحويل لطلب (%)
            <input type="number" min={0.5} max={40} step={0.5} value={roasCfg.conv} onChange={(e) => setRoasCfg({ ...roasCfg, conv: Number(e.target.value) })} />
          </label>
          <label className="f">متوسط قيمة الطلب ({cur})
            <input type="number" min={10} step={10} value={roasCfg.aov} onChange={(e) => setRoasCfg({ ...roasCfg, aov: Number(e.target.value) })} />
          </label>
        </div>
        <div className="kpi">
          <div><span className="small muted">مشاهدات متوقعة</span><b>{fmt(estImpressions)}</b></div>
          <div><span className="small muted">نقرات / رسايل</span><b>{fmt(estClicks)}</b></div>
          <div><span className="small muted">طلبات متوقعة</span><b>{fmt(estOrders)}</b></div>
          <div><span className="small muted">عائد المبيعات المتوقع</span><b style={{ color: estRoas >= 2 ? "var(--ok-text)" : "var(--warn-text)" }}>{fmt(estRevenue)} {cur}</b></div>
        </div>
        {brand.brief.market === "EG" && (
          <p className="small muted">
            <b>ملاحظة ضريبة القيمة المضافة في مصر (14%):</b> ميزانية إعلانات <bdi dir="ltr">{fmt(form.budget)} EGP</bdi> + ضريبة <bdi dir="ltr">{fmt(form.budget * 0.14)} EGP</bdi> = إجمالي فعلي على الكارت <bdi dir="ltr"><b>{fmt(form.budget * 1.14)} EGP</b></bdi>.
          </p>
        )}
      </section>

      {plan && (
        <>
          <div className="grid2">
            <section className="panel">
              <h3>الجمهور المقترح</h3>
              <p><span className="muted small">السن: </span>{plan.audience.age} · <span className="muted small">النوع: </span>{plan.audience.gender}</p>
              <p><span className="muted small">الأماكن: </span>{plan.audience.locations.join("، ")}</p>
              <div className="row">{plan.audience.interests.map((x) => <span key={x} className="tag">{x}</span>)}</div>
            </section>
            <section className="panel">
              <h3>توزيع الميزانية</h3>
              <div className="tbl">
                <table>
                  <thead><tr><th>المنصة</th><th className="num">النسبة</th><th className="num">المبلغ ({plan.currency})</th><th className="num">في اليوم</th></tr></thead>
                  <tbody>{plan.split.map((x) => (
                    <tr key={x.platform}><td>{x.platform}<br /><span className="small muted">{x.why}</span></td><td className="num">{Math.round(x.pct)}٪</td><td className="num">{fmt(x.amount)}</td><td className="num">{fmt(x.daily)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </section>
          </div>
          <section className="panel">
            <h3>نصوص الإعلانات</h3>
            <div className="grid3">{plan.ads.map((a, i) => (
              <div key={i} className="card"><span className="tag" style={{ alignSelf: "flex-start" }}>{a.platform}</span><b>{a.headline}</b><p className="small">{a.primary_text}</p><span className="tag gold" style={{ alignSelf: "flex-start" }}>{a.cta}</span></div>
            ))}</div>
          </section>
          <div className="grid2">
            <section className="panel"><h3>تابع الأرقام دي</h3><ul className="clean">{plan.kpis.map((x) => <li key={x}>{x}</li>)}</ul></section>
            <section className="panel"><h3>نصايح تنفيذية</h3><ul className="clean">{plan.tips.map((x) => <li key={x}>{x}</li>)}</ul></section>
          </div>
          <div className="row">
            <button className="btn primary" type="button" disabled={!!busy} onClick={save}>
              {busy === "save" ? "جاري الحفظ..." : "احفظ الحملة كمسودة"}
            </button>
          </div>
        </>
      )}

      {campaigns.length > 0 && (
        <section className="panel">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h3>الحملات والنتايج</h3>
            {!adAccount && (
              <Link className="btn sm outline-brand" href="/settings">
                <LinkIcon size={14} />
                <span>اربط حساب إعلانات Meta</span>
              </Link>
            )}
          </div>
          <div className="tbl">
            <table>
              <thead><tr><th>الحملة والنتايج</th><th className="num">الميزانية</th><th className="num">المدة</th><th>الحالة</th><th /></tr></thead>
              <tbody>{campaigns.map((c) => {
                const [label, cls] = CAMPAIGN_STATUS[c.status] || [c.status, ""];
                const ins = insights[c.id];
                return (
                  <tr key={c.id}>
                    <td>
                      <b>{c.objective}</b>
                      <br />
                      <span className="small muted">{c.platforms.join("، ")}</span>
                      {c.error && <p className="small err" style={{ marginTop: 4 }}>{c.error}</p>}
                      {ins && (
                        ins.available ? (
                          <div className="meta" style={{ marginTop: 8 }}>
                            <span className="tag ok">مشاهدات: {fmt(Number(ins.data.impressions || 0))}</span>
                            <span className="tag">وصول: {fmt(Number(ins.data.reach || 0))}</span>
                            <span className="tag gold">نقرات: {fmt(Number(ins.data.clicks || 0))}</span>
                            {ins.data.ctr !== undefined && <span className="tag">CTR: {ins.data.ctr}%</span>}
                            <span className="tag">صرف: {ins.data.spend ?? 0} {c.currency}</span>
                            {ins.simulated && <span className="tag warn">نتايج تجريبية</span>}
                          </div>
                        ) : <p className="small muted" style={{ marginTop: 6 }}>مفيش أرقام لسه — اربط Meta Ads Manager وجرب تاني.</p>
                      )}
                    </td>
                    <td className="num">{fmt(c.budget)} {c.currency}</td>
                    <td className="num">{c.days} يوم</td>
                    <td><span className={`tag ${cls}`}>{label}</span></td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        {(c.status === "draft" || c.status === "failed" || c.status === "ready") && (
                          <button className="btn sm primary" type="button" disabled={!!busy} onClick={() => launch(c.id)}>
                            {busy === `launch-${c.id}` ? "..." : "أنشئها في Meta (موقوفة)"}
                          </button>
                        )}
                        {(c.status === "created_paused" || c.status === "active") && (
                          <>
                            <button className="btn sm outline-brand" type="button" disabled={!!busy} onClick={() => loadInsights(c.id)}>
                              <ChartIcon size={13} />
                              <span>{busy === `ins-${c.id}` ? "..." : "عرض النتايج"}</span>
                            </button>
                            <button
                              className={`btn sm ${c.status === "active" ? "danger" : "primary"}`}
                              type="button"
                              disabled={!!busy}
                              onClick={() => toggle(c.id, c.status !== "active")}
                            >
                              {busy === `tgl-${c.id}` ? "..." : c.status === "active" ? "إيقاف مؤقت" : "تشغيل"}
                            </button>
                          </>
                        )}
                        <button className="btn sm danger" type="button" disabled={!!busy} onClick={() => remove(c.id)}>حذف</button>
                      </div>
                    </td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
          <p className="note" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheckIcon size={16} />
            <span>الحملة بتتعمل في Meta Ads Manager وهي <b>موقوفة (PAUSED)</b>، فمفيش أي صرف لحد ما تشغّلها بنفسك.</span>
          </p>
        </section>
      )}
    </>
  );
}
