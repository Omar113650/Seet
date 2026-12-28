"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
type WizardStep = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const STEPS = [
  "الإعدادات",
  "الموقع",
  "التقسيم",
  "الجمهور",
  "التصميم",
  "الميزانية",
  "الملخص",
] as const;

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const fmtDec = (n: number) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const CAMPAIGN_STATUS: Record<string, [string, string]> = {
  draft: ["مسودة", ""],
  ready: ["جاهزة للربط", "warn"],
  created_paused: ["موقوفة (PAUSED)", "ok"],
  active: ["نشطة (ACTIVE)", "ok"],
  failed: ["فشلت", "bad"],
};

const ALL_LOCATIONS = [
  "مصر", "القاهرة", "الجيزة", "الإسكندرية", "المنصورة", "طنطا", "الدلتا", "الصعيد",
  "السعودية", "الرياض", "جدة", "الدمام", "مكة", "المدينة",
  "الإمارات", "دبي", "أبوظبي", "الشارقة", "عجمان",
  "الكويت", "قطر", "البحرين", "الأردن",
];

const AGE_BUCKETS = ["18–24", "25–34", "35–44", "45–54", "55–65", "65+"];
const LANGUAGES = ["العربية", "الإنجليزية", "الفرنسية", "الألمانية", "التركية", "أخرى"];
const DEFAULT_INTERESTS = ["تسوق أونلاين", "ريادة الأعمال", "عروض وخصومات", "أسلوب حياة", "تقنية", "عناية وجمال"];
const CTAS = ["اعرف المزيد", "اطلب الآن", "تواصل عبر واتساب", "سجّل الآن", "تسوّق الآن"];

export default function TopLevelAdsPage() {
  const fileRef = useRef<HTMLInputElement>(null);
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

  // Metricool 7-step Wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState<WizardStep>(0);
  const [wizBrandId, setWizBrandId] = useState("");
  const [locSelect, setLocSelect] = useState("مصر");
  const [previewNet, setPreviewNet] = useState<"facebook" | "instagram">("facebook");
  const [previewFmt, setPreviewFmt] = useState<"feed" | "stories">("feed");

  const [wiz, setWiz] = useState({
    name: "",
    targetUrl: "",
    metaEnabled: true,
    objective: AD_OBJECTIVES[0],
    fbFeed: true,
    fbStories: true,
    igFeed: true,
    igStories: false,
    locations: ["مصر"] as string[],
    gender: "الكل",
    ageBuckets: ["18–24", "25–34", "35–44"] as string[],
    language: "العربية",
    interests: DEFAULT_INTERESTS.slice(0, 3) as string[],
    interestInput: "",
    adName: "",
    businessName: "",
    description: "",
    cta: CTAS[0],
    mediaUrl: "",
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

  const selectedPlacements = [
    ...(wiz.fbFeed || wiz.fbStories ? ["Facebook"] : []),
    ...(wiz.igFeed || wiz.igStories ? ["Instagram"] : []),
  ];

  const ageRangeLabel = () => {
    if (!wiz.ageBuckets.length) return "18-65";
    const nums = wiz.ageBuckets.flatMap((b) => b.replace("+", "–65").split("–").map(Number));
    return `${Math.min(...nums)}-${Math.max(...nums)}`;
  };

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
    const defLoc = bMarket === "SA" ? "السعودية" : bMarket === "AE" ? "الإمارات" : "مصر";
    setWizBrandId(targetB?.id || brands[0].id);
    setWiz((prev) => ({
      ...prev,
      name: `حملة ${targetB?.name || "جديدة"}`,
      businessName: targetB?.name || "",
      adName: `إعلان ${targetB?.name || "1"}`,
      locations: [defLoc],
      dailyBudget: bMarket === "SA" ? 100 : 300,
    }));
    setLocSelect(defLoc);
    setStep(0);
    setError("");
    setMsg("");
    setWizardOpen(true);
  }

  function toggleArr(arr: string[], val: string) {
    return arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
  }

  function addLocation(loc: string) {
    if (!loc || wiz.locations.includes(loc)) return;
    setWiz((p) => ({ ...p, locations: [...p.locations, loc] }));
  }

  function addInterest() {
    const v = wiz.interestInput.trim();
    if (!v || wiz.interests.includes(v)) return;
    setWiz({ ...wiz, interests: [...wiz.interests, v], interestInput: "" });
  }

  function onPickMedia(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setWiz((p) => ({ ...p, mediaUrl: String(reader.result || "") }));
    reader.readAsDataURL(file);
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
            platforms: selectedPlacements.length ? selectedPlacements : ["Facebook", "Instagram"],
          },
        }),
      );
      const plan: AdPlan | undefined = job.result?.plan;
      if (plan) {
        const firstAd = plan.ads?.[0];
        setWiz((prev) => ({
          ...prev,
          adName: firstAd?.headline || prev.adName,
          description: firstAd?.primary_text || prev.description,
          cta: firstAd?.cta || prev.cta,
          interests: plan.audience?.interests?.length ? plan.audience.interests : prev.interests,
        }));
        setMsg("تم توليد نص الإعلان والجمهور بالذكاء الاصطناعي.");
      }
    } catch (e: any) {
      setError(e.message || "تعذّر توليد الإعلان بالـ AI");
    } finally {
      setBusy("");
    }
  }

  async function saveCampaign(launchNow: boolean) {
    if (!selectedBrand) return;
    setBusy(launchNow ? "launch-new" : "save-new");
    setError("");
    const activePlatforms = selectedPlacements.length ? selectedPlacements : ["Facebook", "Instagram"];
    const pct = Math.round(100 / activePlatforms.length);
    const planPayload: AdPlan = {
      objective: wiz.objective,
      budget: totalBudget,
      days: wiz.days,
      currency: cur,
      platforms: activePlatforms,
      audience: {
        age: ageRangeLabel(),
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
          headline: wiz.adName || wiz.name || `${selectedBrand.name} — ${wiz.objective}`,
          primary_text: wiz.description || `${selectedBrand.dna?.tagline_ar || selectedBrand.brief.idea}${wiz.targetUrl ? `\n${wiz.targetUrl}` : ""}`,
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
      {/* Unified Executive Hero */}
      <section className="brands-hero">
        <div className="brands-hero-copy">
          <p className="eyebrow">مدير الإعلانات</p>
          <h1>الحملات الإعلانية</h1>
          <p className="muted">
            أنشئ حملاتك الإعلانية في 7 خطوات كاملة وارفعها مباشرة إلى Meta Ads Manager وهي موقوفة (PAUSED) لحماية ميزانيتك.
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
          <select value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)} aria-label="تصفية حسب البراند" style={{ width: 190, marginBottom: 6 }}>
            <option value="all">كل البراندات ({brands.length})</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name || "براند"}</option>)}
          </select>
        )}
      </div>

      {tab !== "roas" && (
        <div className="ads-toolbar">
          <div className="brands-search ads-search">
            <span className="brands-search-ic"><SearchIcon size={15} /></span>
            <input type="text" placeholder="ابحث باسم الحملة أو البراند أو الهدف..." value={search} onChange={(e) => setSearch(e.target.value)} aria-label="بحث في الحملات" />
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
              <p className="small muted">اضغط «إنشاء حملة» وابني أول حملة في 7 خطوات كاملة (بتنزل موقوفة PAUSED).</p>
              <button type="button" className="btn primary sm" onClick={openWizard}><PlusIcon size={15} /><span>إنشاء أول حملة</span></button>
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
                            <button type="button" role="switch" aria-checked={isActive} disabled={!isMetaLive || busy === `tgl-${c.id}`} className={`ads-switch ${isActive ? "on" : ""}`} onClick={() => isMetaLive && toggle(c.id, !isActive)}><span /></button>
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
                              <button className="btn sm primary" type="button" disabled={!!busy} onClick={() => launch(c.id)}>{busy === `launch-${c.id}` ? "..." : "رفع لـ Meta"}</button>
                            ) : (
                              <button className="btn sm" type="button" disabled={!!busy} onClick={() => loadInsights(c.id)}>النتائج</button>
                            )}
                            <button className="brand-del-btn" type="button" disabled={!!busy} onClick={() => remove(c.id)} aria-label="حذف"><TrashIcon size={15} /></button>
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
            <span className="small muted" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><ShieldCheckIcon size={14} /><span>كل الحملات بتنزل موقوفة (PAUSED) لحماية ميزانيتك.</span></span>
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
            <span className={`tag ${estRoas >= 3 ? "ok" : estRoas >= 1.5 ? "gold" : "bad"}`} dir="ltr" style={{ fontSize: 14, padding: "6px 14px" }}>ROAS {estRoas.toFixed(2)}x</span>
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

      {/* Full Metricool 7-Step Create Campaign Wizard */}
      {wizardOpen && (
        <div className="sc-picker-backdrop" role="dialog" aria-modal="true" aria-label="إنشاء حملة إعلانية" onClick={() => setWizardOpen(false)}>
          <div className="ads-wizard" style={{ width: "min(100%, 920px)" }} onClick={(e) => e.stopPropagation()}>
            <div className="ads-wiz-head">
              <h3>إنشاء حملة</h3>
              <div className="ads-stepper" role="tablist">
                {STEPS.map((sLabel, idx) => (
                  <button key={sLabel} type="button" className={`ads-step ${step === idx ? "on" : idx < step ? "done" : ""}`} onClick={() => setStep(idx as WizardStep)}>
                    <span>{sLabel}</span>
                    {idx < STEPS.length - 1 && <i aria-hidden="true">›</i>}
                  </button>
                ))}
              </div>
              <button type="button" className="brand-del-btn" onClick={() => setWizardOpen(false)} aria-label="إغلاق"><CloseIcon size={16} /></button>
            </div>
            <div className="ads-wiz-bar"><i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>

            <div className="ads-wiz-body">
              {/* STEP 0: CONFIGURATION (exact Metricool layout) */}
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
                      <input type="text" value={wiz.name} onChange={(e) => setWiz({ ...wiz, name: e.target.value })} placeholder="مثلاً: حملة إطلاق الصيف" />
                    </label>
                    <label className="f">الرابط المستهدف (Target URL) *
                      <input type="text" dir="ltr" value={wiz.targetUrl} onChange={(e) => setWiz({ ...wiz, targetUrl: e.target.value })} placeholder="https://yourbrand.com" />
                    </label>
                  </div>

                  <div>
                    <h4 className="ads-wiz-sub">المزود والهدف (Provider & Objective)</h4>
                    <div className="ads-provider-row">
                      <div className="row" style={{ gap: 10 }}>
                        <span className="ads-plat-badge"><PlatformIcon platform="meta_ads" size={16} /></span>
                        <div>
                          <b>Meta Ads</b>
                          <p className="small muted">{adAccount ? `مربوط: ${adAccount.name}` : "اربط حساب الإعلانات من «ربط السوشيال»"}</p>
                        </div>
                      </div>
                      <button type="button" role="switch" aria-checked={wiz.metaEnabled} className={`ads-switch ${wiz.metaEnabled ? "on" : ""}`} onClick={() => setWiz({ ...wiz, metaEnabled: !wiz.metaEnabled })}><span /></button>
                    </div>
                    {wiz.metaEnabled && (
                      <label className="f" style={{ marginTop: 10 }}>الهدف
                        <select value={wiz.objective} onChange={(e) => setWiz({ ...wiz, objective: e.target.value })}>
                          {AD_OBJECTIVES.map((o) => <option key={o}>{o}</option>)}
                        </select>
                      </label>
                    )}
                  </div>

                  <div>
                    <h4 className="ads-wiz-sub">مكان ظهور الإعلان (Ad location)</h4>
                    <div className="ads-place-grid">
                      {/* Facebook Card with Feed/Stories checkboxes */}
                      <div className={`ads-loc-card ${wiz.fbFeed || wiz.fbStories ? "on" : ""}`}>
                        <div className="ads-loc-head">
                          <span className="ads-place-ic" style={{ background: "#1877F2" }}><PlatformIcon platform="facebook" size={14} /></span>
                          <b>Facebook</b>
                        </div>
                        <div className="ads-loc-checks">
                          <label><input type="checkbox" checked={wiz.fbFeed} onChange={(e) => setWiz({ ...wiz, fbFeed: e.target.checked })} /> Feed</label>
                          <label><input type="checkbox" checked={wiz.fbStories} onChange={(e) => setWiz({ ...wiz, fbStories: e.target.checked })} /> Stories</label>
                        </div>
                      </div>
                      {/* Instagram Card with Feed/Stories checkboxes */}
                      <div className={`ads-loc-card ${wiz.igFeed || wiz.igStories ? "on" : ""}`}>
                        <div className="ads-loc-head">
                          <span className="ads-place-ic" style={{ background: "#E1306C" }}><PlatformIcon platform="instagram" size={14} /></span>
                          <b>Instagram</b>
                        </div>
                        <div className="ads-loc-checks">
                          <label><input type="checkbox" checked={wiz.igFeed} onChange={(e) => setWiz({ ...wiz, igFeed: e.target.checked })} /> Feed</label>
                          <label><input type="checkbox" checked={wiz.igStories} onChange={(e) => setWiz({ ...wiz, igStories: e.target.checked })} /> Stories</label>
                        </div>
                      </div>
                      {/* Google Ads placeholder */}
                      <div className="ads-loc-card disabled">
                        <div className="ads-loc-head">
                          <b className="muted">Google Ads</b>
                          <span className="tag" style={{ fontSize: 10 }}>قريباً</span>
                        </div>
                        <p className="small muted" style={{ margin: 0 }}>Search · YouTube</p>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* STEP 1: LOCATION (exact dropdown + removable chips) */}
              {step === 1 && (
                <div className="grid2" style={{ alignItems: "start" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <label className="f">الموقع (Location)
                      <div className="row" style={{ gap: 8 }}>
                        <select value={locSelect} onChange={(e) => { setLocSelect(e.target.value); addLocation(e.target.value); }} style={{ flex: 1 }}>
                          {ALL_LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
                        </select>
                        <button type="button" className="btn sm primary" onClick={() => addLocation(locSelect)}>إضافة</button>
                      </div>
                    </label>
                    <div className="row" style={{ gap: 8 }}>
                      {wiz.locations.map((loc) => (
                        <button key={loc} type="button" className="chip" aria-pressed="true" onClick={() => setWiz({ ...wiz, locations: wiz.locations.filter((x) => x !== loc) })}>
                          <span>{loc}</span> ×
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="ads-map-box">
                    <b>نطاق الاستهداف الجغرافي</b>
                    <p className="small muted">{wiz.locations.length ? wiz.locations.join(" · ") : "اختر دولة أو مدينة"}</p>
                    <div className="ads-map-visual" aria-hidden="true">
                      <span className="ads-map-pin" />
                      <span className="ads-map-ring" />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: SEGMENTATION (Gender cards + Age buckets + Language cards) */}
              {step === 2 && (
                <>
                  <div>
                    <h4 className="ads-wiz-sub">النوع (Gender)</h4>
                    <div className="ads-place-grid">
                      {["الكل", "نساء", "رجال"].map((g) => (
                        <button key={g} type="button" className={`ads-place-card ${wiz.gender === g ? "on" : ""}`} onClick={() => setWiz({ ...wiz, gender: g })}>
                          <b>{g}</b>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="ads-wiz-sub">العمر (Age)</h4>
                    <div className="ads-age-grid">
                      {AGE_BUCKETS.map((b) => (
                        <button key={b} type="button" className={`chip ${wiz.ageBuckets.includes(b) ? "on" : ""}`} aria-pressed={wiz.ageBuckets.includes(b)} onClick={() => setWiz({ ...wiz, ageBuckets: toggleArr(wiz.ageBuckets, b) })}>
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="ads-wiz-sub">اللغة (Language)</h4>
                    <div className="ads-place-grid">
                      {LANGUAGES.map((lang) => (
                        <button key={lang} type="button" className={`ads-place-card ${wiz.language === lang ? "on" : ""}`} onClick={() => setWiz({ ...wiz, language: lang })}>
                          <b>{lang}</b>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* STEP 3: AUDIENCE (Interests) */}
              {step === 3 && (
                <div>
                  <h4 className="ads-wiz-sub">الاهتمامات (Interests)</h4>
                  <div className="row" style={{ gap: 8 }}>
                    <input type="text" value={wiz.interestInput} onChange={(e) => setWiz({ ...wiz, interestInput: e.target.value })} placeholder="أضف اهتمام أو مجال..." style={{ flex: 1 }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addInterest(); } }} />
                    <button type="button" className="btn sm primary" onClick={addInterest}>إضافة</button>
                  </div>
                  <div className="row" style={{ gap: 8, marginTop: 12 }}>
                    {Array.from(new Set([...DEFAULT_INTERESTS, ...wiz.interests])).map((it) => (
                      <button key={it} type="button" className="chip" aria-pressed={wiz.interests.includes(it)} onClick={() => setWiz({ ...wiz, interests: toggleArr(wiz.interests, it) })}>{it}</button>
                    ))}
                  </div>
                </div>
              )}

              {/* STEP 4: DESIGN (Exact Metricool split form + LIVE Feed/Stories Preview!) */}
              {step === 4 && (
                <div className="ads-design-split">
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                      <h4 className="ads-wiz-sub" style={{ margin: 0 }}>تفاصيل الإعلان</h4>
                      <button type="button" className="btn sm outline-brand" disabled={!!busy} onClick={generateWithAi}>
                        <SparkIcon size={14} />
                        <span>{busy === "ai" ? "جاري التوليد..." : "اكتب بالـ AI"}</span>
                      </button>
                    </div>
                    <div className="grid2">
                      <label className="f">اسم الإعلان *<input type="text" value={wiz.adName} onChange={(e) => setWiz({ ...wiz, adName: e.target.value })} placeholder="إعلان الصيف" /></label>
                      <label className="f">اسم البراند / النشاط *<input type="text" value={wiz.businessName} onChange={(e) => setWiz({ ...wiz, businessName: e.target.value })} placeholder={selectedBrand?.name || ""} /></label>
                    </div>
                    <label className="f">رابط الموقع / واتساب *<input type="text" dir="ltr" value={wiz.targetUrl} onChange={(e) => setWiz({ ...wiz, targetUrl: e.target.value })} placeholder="https://yourbrand.com" /></label>
                    <label className="f">الوصف / نص الإعلان *<textarea rows={3} value={wiz.description} onChange={(e) => setWiz({ ...wiz, description: e.target.value })} placeholder="اكتب العرض الجذاب لعميلك..." /></label>
                    <label className="f">زر الدعوة لإجراء (CTA)
                      <select value={wiz.cta} onChange={(e) => setWiz({ ...wiz, cta: e.target.value })}>{CTAS.map((c) => <option key={c}>{c}</option>)}</select>
                    </label>
                    <div>
                      <span className="small muted" style={{ display: "block", marginBottom: 6 }}>الوسائط (صورة الإعلان)</span>
                      <div className="row" style={{ gap: 10 }}>
                        <button type="button" className="ads-upload-btn" onClick={() => fileRef.current?.click()} aria-label="إضافة صورة">
                          <PlusIcon size={20} />
                        </button>
                        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onPickMedia(e.target.files?.[0])} />
                        {wiz.mediaUrl && (
                          <div className="ads-media-thumb">
                            <img src={wiz.mediaUrl} alt="معاينة الصورة" />
                            <button type="button" onClick={() => setWiz({ ...wiz, mediaUrl: "" })} aria-label="حذف الصورة">×</button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* LIVE Feed / Stories Preview Panel */}
                  <div className="ads-preview-pane">
                    <div className="row" style={{ justifyContent: "center", gap: 6 }}>
                      <button type="button" className={`btn sm ${previewNet === "facebook" ? "primary" : ""}`} onClick={() => setPreviewNet("facebook")}>Facebook</button>
                      <button type="button" className={`btn sm ${previewNet === "instagram" ? "primary" : ""}`} onClick={() => setPreviewNet("instagram")}>Instagram</button>
                    </div>
                    <div className="row" style={{ justifyContent: "center", gap: 6 }}>
                      <button type="button" className="chip" aria-pressed={previewFmt === "feed"} onClick={() => setPreviewFmt("feed")}>Feed</button>
                      <button type="button" className="chip" aria-pressed={previewFmt === "stories"} onClick={() => setPreviewFmt("stories")}>Stories</button>
                    </div>
                    <div className={`ads-mock-card ${previewFmt}`}>
                      <div className="ads-mock-head">
                        <span className="ads-mock-av">{(wiz.businessName || selectedBrand?.name || "S").slice(0, 1)}</span>
                        <div>
                          <b>{wiz.businessName || selectedBrand?.name || "براندك"}</b>
                          <small className="muted">مُموّل · {previewNet === "facebook" ? "Facebook" : "Instagram"}</small>
                        </div>
                      </div>
                      <p className="ads-mock-txt">{wiz.description || "هنا هيظهر نص الإعلان بتاعك لجمهورك مباشرة..."}</p>
                      <div className="ads-mock-img">
                        {wiz.mediaUrl ? <img src={wiz.mediaUrl} alt="" /> : <span className="small muted">أضف صورة لمعاينتها هنا</span>}
                      </div>
                      <div className="ads-mock-cta">
                        <span className="small" style={{ fontWeight: 700 }}>{wiz.adName || wiz.name || "عنوان الإعلان"}</span>
                        <span className="tag gold">{wiz.cta}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 5: BUDGET */}
              {step === 5 && (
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

              {/* STEP 6: SUMMARY */}
              {step === 6 && (
                <div className="card" style={{ gap: 9 }}>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">البراند</span><b>{selectedBrand?.name}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">اسم الحملة</span><b>{wiz.name}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">الهدف</span><b>{wiz.objective}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">المواقع</span><b>{wiz.locations.join("، ")}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">التقسيم</span><b>{wiz.gender} · {ageRangeLabel()} سنة · {wiz.language}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">أماكن الظهور</span><b>{selectedPlacements.join("، ") || "Facebook"}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">الميزانية</span><b dir="ltr">{fmt(wiz.dailyBudget)} {cur}/يوم × {wiz.days} يوم = {fmt(totalBudget)} {cur}</b></div>
                </div>
              )}
            </div>

            <div className="ads-wiz-foot">
              <button type="button" className="btn sm" disabled={step === 0 || !!busy} onClick={() => setStep((s) => Math.max(0, s - 1) as WizardStep)}>
                <ArrowRightIcon size={14} /><span>السابق</span>
              </button>
              <div className="row" style={{ gap: 8 }}>
                {step < 6 ? (
                  <button type="button" className="btn primary sm" onClick={() => setStep((s) => Math.min(6, s + 1) as WizardStep)}>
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
