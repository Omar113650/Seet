"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChartIcon,
  CheckIcon,
  CloseIcon,
  LinkIcon,
  PlatformIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparkIcon,
  TrashIcon,
} from "@/components/UiIcons";
import { api, waitJob } from "@/lib/api";
import { AD_OBJECTIVES, MARKETS } from "@/lib/catalog";
import type { AdPlan, Brand, Campaign, Job, SocialAccount } from "@/lib/types";

type AdsTab = "campaigns" | "groups" | "ads" | "roas";
type WizardStep = 0 | 1 | 2 | 3 | 4 | 5;

const STEPS = ["الإعدادات", "الموقع", "الجمهور", "التصميم", "الميزانية", "الملخص"] as const;
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const fmtDec = (n: number) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const CAMPAIGN_STATUS: Record<string, [string, string]> = {
  draft: ["مسودة", ""],
  ready: ["جاهزة للربط", "warn"],
  created_paused: ["موقوفة (PAUSED)", "ok"],
  active: ["نشطة (ACTIVE)", "ok"],
  failed: ["فشلت", "bad"],
};

const MARKET_LOCATIONS: Record<string, string[]> = {
  EG: ["مصر بالكامل", "القاهرة", "الجيزة", "الإسكندرية", "المنصورة", "طنطا", "الدلتا"],
  SA: ["السعودية بالكامل", "الرياض", "جدة", "الدمام", "مكة", "المدينة"],
  AE: ["الإمارات بالكامل", "دبي", "أبوظبي", "الشارقة", "عجمان"],
};

const DEFAULT_INTERESTS = ["تسوق أونلاين", "ريادة الأعمال", "عروض وخصومات", "أسلوب حياة", "تقنية", "عناية وجمال"];
const CTAS = ["اعرف المزيد", "اطلب الآن", "تواصل عبر واتساب", "سجّل الآن", "تسوّق الآن"];

export default function TopLevelAdsPage() {
  const [brands, setBrands] = useState<Brand[] | null>(null);
  const [brandFilter, setBrandFilter] = useState("all");
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [adAccount, setAdAccount] = useState<SocialAccount | null>(null);
  const [insights, setInsights] = useState<Record<string, any>>({});
  const [tab, setTab] = useState<AdsTab>("campaigns");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  // Wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState<WizardStep>(0);
  const [wizBrandId, setWizBrandId] = useState("");
  const [wiz, setWiz] = useState({
    name: "",
    targetUrl: "",
    metaEnabled: true,
    objective: AD_OBJECTIVES[0],
    placements: ["Facebook", "Instagram"] as string[],
    locations: ["مصر بالكامل"] as string[],
    ageMin: 20,
    ageMax: 45,
    gender: "الكل",
    interests: DEFAULT_INTERESTS.slice(0, 3) as string[],
    interestInput: "",
    headline: "",
    primaryText: "",
    cta: CTAS[0],
    dailyBudget: 300,
    days: 14,
  });

  // ROAS Calculator
  const [roasCfg, setRoasCfg] = useState({ budget: 5000, cpm: 65, ctr: 2.2, conv: 4.5, aov: 650 });

  const load = useCallback(async () => {
    const [bList, camps, accts] = await Promise.all([
      api<Brand[]>("/api/brands"),
      api<Campaign[]>("/api/ads/campaigns"),
      api<SocialAccount[]>("/api/social/accounts"),
    ]);
    setBrands(bList);
    setCampaigns(camps);
    setAdAccount(accts.find((a) => a.platform === "meta_ads") || null);
    if (!wizBrandId && bList.length > 0) setWizBrandId(bList[0].id);
  }, [wizBrandId]);

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [load]);

  const brandMap = useMemo(() => {
    const m: Record<string, Brand> = {};
    for (const b of brands || []) m[b.id] = b;
    return m;
  }, [brands]);

  const selectedBrand = brandMap[wizBrandId] || brands?.[0] || null;
  const market = selectedBrand?.brief.market || "EG";
  const cur = MARKETS[market]?.cur || "EGP";
  const totalBudget = wiz.dailyBudget * Math.max(1, wiz.days);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (brandFilter !== "all" && c.brand_id !== brandFilter) return false;
      if (!q) return true;
      const bName = brandMap[c.brand_id]?.name || "";
      return `${bName} ${c.objective} ${c.platforms.join(" ")} ${(c.plan?.ads || []).map((a) => a.headline).join(" ")}`.toLowerCase().includes(q);
    });
  }, [campaigns, brandFilter, search, brandMap]);

  const activeCount = campaigns.filter((c) => c.status === "active").length;
  const pausedCount = campaigns.filter((c) => c.status === "created_paused").length;
  const totalPlannedBudget = campaigns.reduce((s, c) => s + Number(c.budget || 0), 0);

  const estImpressions = Math.round((Math.max(100, roasCfg.budget) / Math.max(1, roasCfg.cpm)) * 1000);
  const estClicks = Math.round(estImpressions * (Math.max(0.1, roasCfg.ctr) / 100));
  const estOrders = Math.round(estClicks * (Math.max(0.1, roasCfg.conv) / 100));
  const estRevenue = estOrders * Math.max(1, roasCfg.aov);
  const estRoas = roasCfg.budget > 0 ? estRevenue / roasCfg.budget : 0;

  function openWizard() {
    if (!brands || brands.length === 0) {
      setError("اعمل براند واحد على الأقل من صفحة البراندات الأول.");
      return;
    }
    const targetB = brandFilter !== "all" ? brandMap[brandFilter] : brands[0];
    const bMarket = targetB?.brief.market || "EG";
    setWizBrandId(targetB?.id || brands[0].id);
    setWiz((prev) => ({
      ...prev,
      name: `حملة ${targetB?.name || "جديدة"} — ${prev.objective}`,
      locations: [MARKET_LOCATIONS[bMarket]?.[0] || "مصر بالكامل"],
      dailyBudget: bMarket === "SA" ? 100 : 300,
    }));
    setStep(0);
    setError("");
    setMsg("");
    setWizardOpen(true);
  }

  function toggleArr(arr: string[], val: string) {
    return arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
  }

  function addInterest() {
    const v = wiz.interestInput.trim();
    if (!v || wiz.interests.includes(v)) return;
    setWiz({ ...wiz, interests: [...wiz.interests, v], interestInput: "" });
  }

  async function generateWithAi() {
    if (!selectedBrand) return;
    setBusy("ai");
    setError("");
    try {
      const job = await waitJob(
        await api<Job>(`/api/brands/${selectedBrand.id}/ads/plan`, {
          body: {
            objective: wiz.objective,
            budget: totalBudget,
            days: wiz.days,
            platforms: wiz.placements.length ? wiz.placements : ["Facebook", "Instagram"],
          },
        }),
      );
      const plan: AdPlan | undefined = job.result?.plan;
      if (plan) {
        const firstAd = plan.ads?.[0];
        setWiz((prev) => ({
          ...prev,
          headline: firstAd?.headline || prev.headline,
          primaryText: firstAd?.primary_text || prev.primaryText,
          cta: firstAd?.cta || prev.cta,
          interests: plan.audience?.interests?.length ? plan.audience.interests : prev.interests,
          locations: plan.audience?.locations?.length ? plan.audience.locations : prev.locations,
        }));
        setMsg("تم توليد نصوص الإعلان والجمهور بالذكاء الاصطناعي.");
      }
    } catch (e: any) {
      setError(e.message || "تعذّر توليد الخطة بالـ AI");
    } finally {
      setBusy("");
    }
  }

  async function saveCampaign(launchNow: boolean) {
    if (!selectedBrand) return;
    setBusy(launchNow ? "launch-new" : "save-new");
    setError("");
    const activePlatforms = wiz.placements.length ? wiz.placements : ["Facebook", "Instagram"];
    const pct = Math.round(100 / activePlatforms.length);
    const planPayload: AdPlan = {
      objective: wiz.objective,
      budget: totalBudget,
      days: wiz.days,
      currency: cur,
      audience: {
        age: `${wiz.ageMin}-${wiz.ageMax}`,
        gender: wiz.gender,
        locations: wiz.locations,
        interests: wiz.interests,
      },
      split: activePlatforms.map((pl) => ({
        platform: pl,
        pct,
        amount: Math.round((totalBudget * pct) / 100),
        daily: Math.round((wiz.dailyBudget * pct) / 100),
        why: wiz.name || wiz.objective,
      })),
      ads: [
        {
          platform: activePlatforms[0],
          headline: wiz.headline || wiz.name || `${selectedBrand.name} — ${wiz.objective}`,
          primary_text: wiz.primaryText || `${selectedBrand.dna?.tagline_ar || selectedBrand.brief.idea}${wiz.targetUrl ? `\n${wiz.targetUrl}` : ""}`,
          cta: wiz.cta || CTAS[0],
        },
      ],
      kpis: ["CTR", "CPC", "الطلبات / الرسايل"],
      tips: ["الحملة بتنزل موقوفة (PAUSED) لحين مراجعتك وتشغيلها بنفسك."],
    };
    try {
      const created = await api<Campaign>("/api/ads/campaigns", {
        body: { brand_id: selectedBrand.id, plan: planPayload },
      });
      if (launchNow) {
        await api(`/api/ads/campaigns/${created.id}/launch`, { method: "POST" });
        setMsg("تم إنشاء الحملة في Meta Ads Manager وهي موقوفة (PAUSED) بأمان.");
      } else {
        setMsg("تم حفظ الحملة كمسودة بنجاح.");
      }
      setWizardOpen(false);
      setTab("campaigns");
      await load();
    } catch (e: any) {
      setError(e.message || "تعذّر حفظ الحملة");
    } finally {
      setBusy("");
    }
  }

  async function launch(id: string) {
    setBusy(`launch-${id}`); setError(""); setMsg("");
    try {
      await api(`/api/ads/campaigns/${id}/launch`, { method: "POST" });
      setMsg("تم إنشاء الحملة في Meta Ads Manager (موقوفة PAUSED).");
      await load();
    } catch (e: any) { setError(e.message); } finally { setBusy(""); }
  }

  async function toggle(id: string, active: boolean) {
    setBusy(`tgl-${id}`); setError(""); setMsg("");
    try {
      await api(`/api/ads/campaigns/${id}/toggle`, { method: "PATCH", body: { active } });
      await load();
    } catch (e: any) { setError(e.message); } finally { setBusy(""); }
  }

  async function loadInsights(id: string) {
    setBusy(`ins-${id}`); setError("");
    try {
      const res = await api(`/api/ads/campaigns/${id}/insights`);
      setInsights((prev) => ({ ...prev, [id]: res }));
    } catch (e: any) { setError(e.message); } finally { setBusy(""); }
  }

  async function remove(id: string) {
    setBusy(`del-${id}`); setError("");
    try {
      await api(`/api/ads/campaigns/${id}`, { method: "DELETE" });
      await load();
    } catch (e: any) { setError(e.message); } finally { setBusy(""); }
  }

  const refreshAllInsights = async () => {
    setBusy("sync"); setError("");
    try {
      const targets = campaigns.filter((c) => c.status === "created_paused" || c.status === "active");
      await Promise.all(targets.map((c) => api(`/api/ads/campaigns/${c.id}/insights`).then((res) => setInsights((prev) => ({ ...prev, [c.id]: res }))).catch(() => {})));
      setMsg(targets.length ? "تم تحديث نتائج الحملات من Meta." : "مفيش حملات مرفوعة على Meta لسه.");
    } finally { setBusy(""); }
  };

  return (
    <div className="brands-page">
      {/* Unified Executive Hero (matches /brands, /settings, /usage) */}
      <section className="brands-hero">
        <div className="brands-hero-copy">
          <p className="eyebrow">مدير الإعلانات</p>
          <h1>الحملات الإعلانية</h1>
          <p className="muted">
            أنشئ حملاتك الإعلانية لجميع برانداتك وارفعها مباشرة إلى Meta Ads Manager وهي موقوفة (PAUSED) لحماية ميزانيتك.
          </p>
        </div>
        <div className="brands-hero-actions">
          <Link href="/settings" className="btn sm outline-brand">
            <LinkIcon size={14} />
            <span>{adAccount ? `Meta Ads: ${adAccount.name}` : "ربط Meta Ads"}</span>
          </Link>
          <button type="button" className="btn primary btn-sheen" onClick={openWizard}>
            <PlusIcon size={15} />
            <span>إنشاء حملة</span>
          </button>
        </div>
      </section>

      {/* 3 KPI Cards */}
      <div className="brands-stats">
        <div className="brands-stat" style={{ animationDelay: "40ms" }}>
          <div className="brands-stat-ic mint"><ChartIcon size={19} /></div>
          <div>
            <div className="brands-stat-val">{campaigns.length}</div>
            <div className="brands-stat-lbl">إجمالي الحملات · {activeCount} نشطة · {pausedCount} موقوفة</div>
          </div>
        </div>
        <div className="brands-stat" style={{ animationDelay: "90ms" }}>
          <div className="brands-stat-ic lilac"><SparkIcon size={19} /></div>
          <div>
            <div className="brands-stat-val"><span dir="ltr">{fmt(totalPlannedBudget)}</span></div>
            <div className="brands-stat-lbl">إجمالي الميزانيات المخططة</div>
          </div>
        </div>
        <div className="brands-stat" style={{ animationDelay: "140ms" }}>
          <div className="brands-stat-ic"><ShieldCheckIcon size={19} /></div>
          <div>
            <div className="brands-stat-val">{adAccount ? "متصل" : "غير متصل"}</div>
            <div className="brands-stat-lbl">حساب إعلانات Meta Ads Manager</div>
          </div>
        </div>
      </div>

      {/* Sub-Nav + Brand Filter */}
      <div className="ads-subnav">
        <nav className="tabs app-tabs" aria-label="أقسام الإعلانات" style={{ borderBottom: 0 }}>
          {([
            ["campaigns", `الحملات (${filtered.length})`],
            ["groups", "مجموعات الإعلانات"],
            ["ads", "الإعلانات"],
            ["roas", "حاسبة العائد ROAS"],
          ] as [AdsTab, string][]).map(([key, label]) => (
            <button key={key} type="button" className={`tab ${tab === key ? "on" : ""}`} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </nav>

        {brands && brands.length > 0 && (
          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label="تصفية حسب البراند"
            style={{ width: 190, marginBottom: 6 }}
          >
            <option value="all">كل البراندات ({brands.length})</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name || "براند"}</option>)}
          </select>
        )}
      </div>

      {tab !== "roas" && (
        <div className="ads-toolbar">
          <div className="brands-search ads-search">
            <span className="brands-search-ic"><SearchIcon size={15} /></span>
            <input
              type="text"
              placeholder="ابحث باسم الحملة أو البراند أو الهدف..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="بحث في الحملات"
            />
          </div>
          <button type="button" className="btn sm" disabled={!!busy} onClick={refreshAllInsights}>
            <RefreshIcon size={14} />
            <span>تحديث النتائج</span>
          </button>
        </div>
      )}

      {msg && <p className="note" style={{ color: "var(--ok-text)", borderColor: "var(--ok)" }}>{msg}</p>}
      {error && <p className="status err">{error}</p>}

      {(tab === "campaigns" || tab === "groups") && (
        <section className="panel" style={{ padding: 0, overflow: "hidden" }}>
          {filtered.length === 0 ? (
            <div className="empty" style={{ padding: 48 }}>
              <h3>لسه مفيش حملات إعلانية</h3>
              <p className="small muted">اضغط «إنشاء حملة» وابني أول حملة في 6 خطوات سريعة (بتنزل موقوفة PAUSED).</p>
              <button type="button" className="btn primary sm" onClick={openWizard}>
                <PlusIcon size={15} />
                <span>إنشاء أول حملة</span>
              </button>
            </div>
          ) : (
            <div className="tbl">
              <table className="ads-table">
                <thead>
                  <tr>
                    <th>{tab === "groups" ? "مجموعة الإعلانات" : "الحملة"}</th>
                    <th>المنصة</th>
                    <th className="num">اليومي</th>
                    <th className="num">الإجمالي</th>
                    <th className="num">الصرف</th>
                    <th className="num">المشاهدات</th>
                    <th className="num">النقرات</th>
                    <th className="num">CTR</th>
                    <th>الحالة</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c) => {
                    const [label, cls] = CAMPAIGN_STATUS[c.status] || [c.status, ""];
                    const ins = insights[c.id]?.data || {};
                    const isMetaLive = c.status === "created_paused" || c.status === "active";
                    const isActive = c.status === "active";
                    const daily = c.budget / Math.max(1, c.days);
                    const bName = brandMap[c.brand_id]?.name || "";
                    const title = c.plan?.ads?.[0]?.headline || c.objective;
                    return (
                      <tr key={c.id}>
                        <td style={{ minWidth: 240 }}>
                          <div className="row" style={{ gap: 10, flexWrap: "nowrap", alignItems: "center" }}>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isActive}
                              disabled={!isMetaLive || busy === `tgl-${c.id}`}
                              className={`ads-switch ${isActive ? "on" : ""}`}
                              onClick={() => isMetaLive && toggle(c.id, !isActive)}
                            >
                              <span />
                            </button>
                            <div style={{ minWidth: 0 }}>
                              <b className="ads-row-title">{tab === "groups" ? `${title} — ${c.platforms.join(" + ")}` : title}</b>
                              <p className="small muted">{bName ? `${bName} · ` : ""}{c.objective} · {c.days} يوم</p>
                            </div>
                          </div>
                        </td>
                        <td><span className="ads-plat-badge"><PlatformIcon platform="meta_ads" size={14} /></span></td>
                        <td className="num" dir="ltr">{fmtDec(daily)} <span className="muted">{c.currency}</span></td>
                        <td className="num" dir="ltr">{fmtDec(c.budget)} <span className="muted">{c.currency}</span></td>
                        <td className="num" dir="ltr">{ins.spend !== undefined ? `${ins.spend} ${c.currency}` : "—"}</td>
                        <td className="num" dir="ltr">{ins.impressions !== undefined ? fmt(Number(ins.impressions)) : "—"}</td>
                        <td className="num" dir="ltr">{ins.clicks !== undefined ? fmt(Number(ins.clicks)) : "—"}</td>
                        <td className="num" dir="ltr">{ins.ctr !== undefined ? `${ins.ctr}%` : "—"}</td>
                        <td><span className={`tag ${cls}`}>{label}</span></td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                            {!isMetaLive ? (
                              <button className="btn sm primary" type="button" disabled={!!busy} onClick={() => launch(c.id)}>
                                {busy === `launch-${c.id}` ? "..." : "رفع لـ Meta"}
                              </button>
                            ) : (
                              <button className="btn sm" type="button" disabled={!!busy} onClick={() => loadInsights(c.id)}>النتائج</button>
                            )}
                            <button className="brand-del-btn" type="button" disabled={!!busy} onClick={() => remove(c.id)} aria-label="حذف">
                              <TrashIcon size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="ads-table-foot">
            <span className="small muted" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <ShieldCheckIcon size={14} />
              <span>كل الحملات بتنزل موقوفة (PAUSED) لحماية ميزانيتك.</span>
            </span>
            <span className="small muted">{filtered.length} من {campaigns.length}</span>
          </div>
        </section>
      )}

      {tab === "ads" && (
        <section className="grid3">
          {filtered.flatMap((c) => (c.plan?.ads || []).map((a, idx) => (
            <article key={`${c.id}-${idx}`} className="panel" style={{ gap: 10 }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span className="tag">{a.platform}</span>
                <span className={`tag ${CAMPAIGN_STATUS[c.status]?.[1] || ""}`}>{CAMPAIGN_STATUS[c.status]?.[0] || c.status}</span>
              </div>
              <h3 style={{ fontSize: 16 }}>{a.headline}</h3>
              <p className="small muted" style={{ lineHeight: 1.7 }}>{a.primary_text}</p>
              <div className="row" style={{ justifyContent: "space-between", marginTop: "auto", paddingTop: 10, borderTop: "1px solid var(--line)" }}>
                <span className="tag gold">{a.cta}</span>
                <span className="small muted" dir="ltr">{fmt(c.budget)} {c.currency}</span>
              </div>
            </article>
          )))}
        </section>
      )}

      {tab === "roas" && (
        <section className="panel">
          <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <h2>حاسبة العائد الإعلاني المتوقع (ROAS)</h2>
              <p className="small muted">قدّر المشاهدات والطلبات والعائد قبل ما تصرف أي ميزانية.</p>
            </div>
            <span className={`tag ${estRoas >= 3 ? "ok" : estRoas >= 1.5 ? "gold" : "bad"}`} dir="ltr" style={{ fontSize: 14, padding: "6px 14px" }}>
              ROAS {estRoas.toFixed(2)}x
            </span>
          </div>
          <div className="grid3">
            <label className="f">الميزانية ({cur})<input type="number" min={100} step={50} value={roasCfg.budget} onChange={(e) => setRoasCfg({ ...roasCfg, budget: Number(e.target.value) })} /></label>
            <label className="f">CPM ({cur})<input type="number" min={5} step={5} value={roasCfg.cpm} onChange={(e) => setRoasCfg({ ...roasCfg, cpm: Number(e.target.value) })} /></label>
            <label className="f">نسبة النقر CTR (%)<input type="number" min={0.2} max={15} step={0.1} value={roasCfg.ctr} onChange={(e) => setRoasCfg({ ...roasCfg, ctr: Number(e.target.value) })} /></label>
            <label className="f">معدل التحويل (%)<input type="number" min={0.5} max={40} step={0.5} value={roasCfg.conv} onChange={(e) => setRoasCfg({ ...roasCfg, conv: Number(e.target.value) })} /></label>
            <label className="f">متوسط قيمة الطلب ({cur})<input type="number" min={10} step={10} value={roasCfg.aov} onChange={(e) => setRoasCfg({ ...roasCfg, aov: Number(e.target.value) })} /></label>
          </div>
          <div className="kpi">
            <div><span className="small muted">مشاهدات متوقعة</span><b>{fmt(estImpressions)}</b></div>
            <div><span className="small muted">نقرات / رسايل</span><b>{fmt(estClicks)}</b></div>
            <div><span className="small muted">طلبات متوقعة</span><b>{fmt(estOrders)}</b></div>
            <div><span className="small muted">عائد المبيعات</span><b style={{ color: estRoas >= 2 ? "var(--ok-text)" : "var(--warn-text)" }}>{fmt(estRevenue)} {cur}</b></div>
          </div>
        </section>
      )}

      {/* Metricool 6-Step Create Campaign Wizard Modal */}
      {wizardOpen && (
        <div className="sc-picker-backdrop" role="dialog" aria-modal="true" aria-label="إنشاء حملة إعلانية" onClick={() => setWizardOpen(false)}>
          <div className="ads-wizard" onClick={(e) => e.stopPropagation()}>
            <div className="ads-wiz-head">
              <h3>إنشاء حملة</h3>
              <div className="ads-stepper" role="tablist">
                {STEPS.map((sLabel, idx) => (
                  <button
                    key={sLabel}
                    type="button"
                    className={`ads-step ${step === idx ? "on" : idx < step ? "done" : ""}`}
                    onClick={() => setStep(idx as WizardStep)}
                  >
                    <span>{sLabel}</span>
                    {idx < STEPS.length - 1 && <i aria-hidden="true">›</i>}
                  </button>
                ))}
              </div>
              <button type="button" className="brand-del-btn" onClick={() => setWizardOpen(false)} aria-label="إغلاق">
                <CloseIcon size={16} />
              </button>
            </div>
            <div className="ads-wiz-bar"><i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>

            <div className="ads-wiz-body">
              {step === 0 && (
                <>
                  {brands && brands.length > 1 && (
                    <label className="f">البراند
                      <select value={wizBrandId} onChange={(e) => setWizBrandId(e.target.value)}>
                        {brands.map((b) => <option key={b.id} value={b.id}>{b.name || "براند"}</option>)}
                      </select>
                    </label>
                  )}
                  <div className="grid2">
                    <label className="f">اسم الحملة *
                      <input type="text" value={wiz.name} onChange={(e) => setWiz({ ...wiz, name: e.target.value })} />
                    </label>
                    <label className="f">رابط الهبوط / واتساب (Target URL)
                      <input type="text" dir="ltr" value={wiz.targetUrl} onChange={(e) => setWiz({ ...wiz, targetUrl: e.target.value })} placeholder="https://yourbrand.com" />
                    </label>
                  </div>
                  <div className="ads-provider-row">
                    <div className="row" style={{ gap: 10 }}>
                      <span className="ads-plat-badge"><PlatformIcon platform="meta_ads" size={16} /></span>
                      <div>
                        <b>Meta Ads</b>
                        <p className="small muted">{adAccount ? `مربوط: ${adAccount.name}` : "اربط حساب الإعلانات من «ربط السوشيال»"}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={wiz.metaEnabled}
                      className={`ads-switch ${wiz.metaEnabled ? "on" : ""}`}
                      onClick={() => setWiz({ ...wiz, metaEnabled: !wiz.metaEnabled })}
                    >
                      <span />
                    </button>
                  </div>
                  <label className="f">هدف الحملة
                    <select value={wiz.objective} onChange={(e) => setWiz({ ...wiz, objective: e.target.value })}>
                      {AD_OBJECTIVES.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  </label>
                  <div>
                    <h4 className="ads-wiz-sub">مكان ظهور الإعلان</h4>
                    <div className="ads-place-grid">
                      {[
                        { id: "Facebook", color: "#1877F2", icon: "facebook" },
                        { id: "Instagram", color: "#E1306C", icon: "instagram" },
                        { id: "Messenger", color: "#0084FF", icon: "facebook" },
                      ].map((pl) => {
                        const on = wiz.placements.includes(pl.id);
                        return (
                          <button
                            key={pl.id}
                            type="button"
                            className={`ads-place-card ${on ? "on" : ""}`}
                            onClick={() => setWiz({ ...wiz, placements: toggleArr(wiz.placements, pl.id) })}
                          >
                            <span className="ads-place-ic" style={{ background: pl.color }}>
                              <PlatformIcon platform={pl.icon} size={15} />
                            </span>
                            <b>{pl.id}</b>
                            {on && <CheckIcon size={14} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {step === 1 && (
                <>
                  <h4 className="ads-wiz-sub">اختر المناطق والمدن المستهدفة</h4>
                  <div className="row" style={{ gap: 8 }}>
                    {(MARKET_LOCATIONS[market] || MARKET_LOCATIONS.EG).map((loc) => (
                      <button key={loc} type="button" className="chip" aria-pressed={wiz.locations.includes(loc)} onClick={() => setWiz({ ...wiz, locations: toggleArr(wiz.locations, loc) })}>{loc}</button>
                    ))}
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="grid3">
                    <label className="f">من سن<input type="number" min={13} max={64} value={wiz.ageMin} onChange={(e) => setWiz({ ...wiz, ageMin: Number(e.target.value) })} /></label>
                    <label className="f">إلى سن<input type="number" min={18} max={65} value={wiz.ageMax} onChange={(e) => setWiz({ ...wiz, ageMax: Number(e.target.value) })} /></label>
                    <label className="f">النوع<select value={wiz.gender} onChange={(e) => setWiz({ ...wiz, gender: e.target.value })}><option>الكل</option><option>رجال</option><option>نساء</option></select></label>
                  </div>
                  <div>
                    <h4 className="ads-wiz-sub">الاهتمامات</h4>
                    <div className="row" style={{ gap: 6 }}>
                      <input type="text" value={wiz.interestInput} onChange={(e) => setWiz({ ...wiz, interestInput: e.target.value })} placeholder="أضف اهتمام..." style={{ flex: 1 }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addInterest(); } }} />
                      <button type="button" className="btn sm" onClick={addInterest}>إضافة</button>
                    </div>
                    <div className="row" style={{ gap: 6, marginTop: 10 }}>
                      {Array.from(new Set([...DEFAULT_INTERESTS, ...wiz.interests])).map((it) => (
                        <button key={it} type="button" className="chip" aria-pressed={wiz.interests.includes(it)} onClick={() => setWiz({ ...wiz, interests: toggleArr(wiz.interests, it) })}>{it}</button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                    <h4 className="ads-wiz-sub" style={{ margin: 0 }}>نص الإعلان والتصميم</h4>
                    <button type="button" className="btn sm outline-brand" disabled={!!busy} onClick={generateWithAi}>
                      <SparkIcon size={14} />
                      <span>{busy === "ai" ? "جاري التوليد..." : "اكتب بالـ AI"}</span>
                    </button>
                  </div>
                  <label className="f">العنوان الرئيسي<input type="text" value={wiz.headline} onChange={(e) => setWiz({ ...wiz, headline: e.target.value })} /></label>
                  <label className="f">النص الأساسي<textarea rows={4} value={wiz.primaryText} onChange={(e) => setWiz({ ...wiz, primaryText: e.target.value })} /></label>
                  <label className="f">زر الدعوة لإجراء (CTA)<select value={wiz.cta} onChange={(e) => setWiz({ ...wiz, cta: e.target.value })}>{CTAS.map((c) => <option key={c}>{c}</option>)}</select></label>
                </>
              )}

              {step === 4 && (
                <>
                  <div className="grid2">
                    <label className="f">الميزانية اليومية ({cur})<input type="number" min={50} step={50} value={wiz.dailyBudget} onChange={(e) => setWiz({ ...wiz, dailyBudget: Number(e.target.value) })} /></label>
                    <label className="f">المدة (أيام)<input type="number" min={1} max={90} value={wiz.days} onChange={(e) => setWiz({ ...wiz, days: Number(e.target.value) })} /></label>
                  </div>
                  <div className="kpi">
                    <div><span className="small muted">الميزانية اليومية</span><b>{fmt(wiz.dailyBudget)} {cur}</b></div>
                    <div><span className="small muted">إجمالي الحملة</span><b>{fmt(totalBudget)} {cur}</b></div>
                    {market === "EG" && <div><span className="small muted">شامل ضريبة 14%</span><b>{fmt(totalBudget * 1.14)} {cur}</b></div>}
                  </div>
                </>
              )}

              {step === 5 && (
                <div className="card" style={{ gap: 8 }}>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">البراند</span><b>{selectedBrand?.name}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">اسم الحملة</span><b>{wiz.name}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">الهدف</span><b>{wiz.objective}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">المنصات</span><b>{wiz.placements.join("، ")}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">الميزانية</span><b dir="ltr">{fmt(wiz.dailyBudget)} {cur}/يوم × {wiz.days} يوم = {fmt(totalBudget)} {cur}</b></div>
                </div>
              )}
            </div>

            <div className="ads-wiz-foot">
              <button type="button" className="btn sm" disabled={step === 0 || !!busy} onClick={() => setStep((s) => Math.max(0, s - 1) as WizardStep)}>
                <ArrowRightIcon size={14} /><span>السابق</span>
              </button>
              <div className="row" style={{ gap: 8 }}>
                {step < 5 ? (
                  <button type="button" className="btn primary sm" onClick={() => setStep((s) => Math.min(5, s + 1) as WizardStep)}>
                    <span>متابعة</span><ArrowLeftIcon size={14} />
                  </button>
                ) : (
                  <>
                    <button type="button" className="btn sm" disabled={!!busy} onClick={() => saveCampaign(false)}>حفظ كمسودة</button>
                    <button type="button" className="btn primary sm" disabled={!!busy || !adAccount} onClick={() => saveCampaign(true)}>إنشاء في Meta (PAUSED)</button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
