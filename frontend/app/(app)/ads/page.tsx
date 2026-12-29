"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChartIcon,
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

type MetaMetrics = {
  spend: number | null;
  impressions: number | null;
  reach: number | null;
  clicks: number | null;
  cpm: number | null;
  cpc: number | null;
  ctr: number | null;
  conversions: number | null;
};

type MetaCampaignRow = {
  id: string;
  name: string;
  objective: string;
  status: string;
  effective_status: string;
  strategy: string;
  daily_budget: number | null;
  lifetime_budget: number | null;
  currency: string;
  created_time: string;
  metrics: MetaMetrics;
};

type MetaAdSetRow = {
  id: string;
  campaign_id: string;
  name: string;
  status: string;
  effective_status: string;
  daily_budget: number | null;
  lifetime_budget: number | null;
  optimization_goal: string;
  currency: string;
  metrics: MetaMetrics;
};

type MetaAdRow = {
  id: string;
  adset_id: string;
  campaign_id: string;
  name: string;
  status: string;
  effective_status: string;
  title: string;
  body: string;
  thumbnail_url: string;
  currency: string;
  metrics: MetaMetrics;
};

type MetaOverview = {
  connected: boolean;
  simulated: boolean;
  account: { id: string; name: string; currency: string; amount_spent: number } | null;
  date_preset: string;
  totals: { spend: number; impressions: number; reach: number; clicks: number; conversions: number; ctr: number; cpc: number; cpm: number };
  campaigns: MetaCampaignRow[];
  adsets: MetaAdSetRow[];
  ads: MetaAdRow[];
};

const STEPS = ["الإعدادات", "الموقع", "التقسيم", "الجمهور", "التصميم", "الميزانية", "الملخص"] as const;

const DATE_PRESETS: [string, string][] = [
  ["last_7d", "آخر 7 أيام"],
  ["last_30d", "آخر 30 يوم"],
  ["last_90d", "آخر 90 يوم"],
  ["maximum", "كل الوقت"],
];

const OBJECTIVE_AR: Record<string, string> = {
  OUTCOME_TRAFFIC: "زيارات للمتجر أو الموقع",
  OUTCOME_ENGAGEMENT: "تفاعل ورسائل",
  OUTCOME_AWARENESS: "وعي بالبراند",
  OUTCOME_SALES: "مبيعات وتحويلات",
  OUTCOME_LEADS: "جمع عملاء محتملين",
};

const LOCATION_COORDS: Record<string, { lat: number; lon: number; span: number; country: string }> = {
  "مصر": { lat: 26.82, lon: 30.8, span: 5.5, country: "EG" },
  "القاهرة": { lat: 30.0444, lon: 31.2357, span: 0.35, country: "EG" },
  "الجيزة": { lat: 30.0131, lon: 31.2089, span: 0.3, country: "EG" },
  "الإسكندرية": { lat: 31.2001, lon: 29.9187, span: 0.35, country: "EG" },
  "المنصورة": { lat: 31.0409, lon: 31.3785, span: 0.22, country: "EG" },
  "طنطا": { lat: 30.7865, lon: 31.0004, span: 0.22, country: "EG" },
  "الدلتا": { lat: 30.85, lon: 31.1, span: 1.2, country: "EG" },
  "الصعيد": { lat: 27.18, lon: 31.18, span: 2.4, country: "EG" },
  "السعودية": { lat: 23.8859, lon: 45.0792, span: 9.0, country: "SA" },
  "الرياض": { lat: 24.7136, lon: 46.6753, span: 0.45, country: "SA" },
  "جدة": { lat: 21.4858, lon: 39.1925, span: 0.4, country: "SA" },
  "الدمام": { lat: 26.4207, lon: 50.0888, span: 0.4, country: "SA" },
  "مكة": { lat: 21.3891, lon: 39.8579, span: 0.35, country: "SA" },
  "المدينة": { lat: 24.5247, lon: 39.5692, span: 0.35, country: "SA" },
  "الإمارات": { lat: 23.4241, lon: 53.8478, span: 3.5, country: "AE" },
  "دبي": { lat: 25.2048, lon: 55.2708, span: 0.35, country: "AE" },
  "أبوظبي": { lat: 24.4539, lon: 54.3773, span: 0.4, country: "AE" },
  "الشارقة": { lat: 25.3463, lon: 55.4209, span: 0.3, country: "AE" },
  "الكويت": { lat: 29.3759, lon: 47.9774, span: 0.9, country: "KW" },
  "قطر": { lat: 25.2854, lon: 51.531, span: 0.9, country: "QA" },
  "البحرين": { lat: 26.0667, lon: 50.5577, span: 0.5, country: "BH" },
  "الأردن": { lat: 31.9539, lon: 35.9106, span: 1.8, country: "JO" },
};

const ALL_LOCATIONS = Object.keys(LOCATION_COORDS);
const AGE_BUCKETS = ["18–24", "25–34", "35–44", "45–54", "55–65", "65+"];
const LANGUAGES = ["العربية", "الإنجليزية", "الفرنسية", "الألمانية", "التركية", "أخرى"];
const DEFAULT_INTERESTS = ["تسوق أونلاين", "ريادة الأعمال", "عروض وخصومات", "أسلوب حياة", "تقنية", "عناية وجمال"];
const CTAS = ["اعرف المزيد", "اطلب الآن", "تواصل عبر واتساب", "سجّل الآن", "تسوّق الآن"];

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const fmtDec = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function osmEmbedUrl(locName: string): string {
  const c = LOCATION_COORDS[locName] || LOCATION_COORDS["مصر"];
  const left = (c.lon - c.span).toFixed(4);
  const bottom = (c.lat - c.span * 0.72).toFixed(4);
  const right = (c.lon + c.span).toFixed(4);
  const top = (c.lat + c.span * 0.72).toFixed(4);
  return `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${c.lat}%2C${c.lon}`;
}

function statusPill(status: string): [string, string] {
  const s = (status || "").toUpperCase();
  if (s === "ACTIVE") return ["نشطة", "ok"];
  if (s === "PAUSED" || s === "CAMPAIGN_PAUSED" || s === "ADSET_PAUSED") return ["موقوفة", "gold"];
  if (s === "WITH_ISSUES" || s === "DISAPPROVED" || s === "FAILED") return ["مشكلة", "bad"];
  if (s === "ARCHIVED" || s === "DELETED") return ["مؤرشفة", ""];
  return [status || "مسودة", ""];
}

export default function TopLevelAdsPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [brands, setBrands] = useState<Brand[] | null>(null);
  const [localCampaigns, setLocalCampaigns] = useState<Campaign[]>([]);
  const [adAccount, setAdAccount] = useState<SocialAccount | null>(null);
  const [metaData, setMetaData] = useState<MetaOverview | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [datePreset, setDatePreset] = useState("last_30d");

  const [tab, setTab] = useState<AdsTab>("campaigns");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  // 7-Step Wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState<WizardStep>(0);
  const [wizBrandId, setWizBrandId] = useState("");
  const [locSelect, setLocSelect] = useState("مصر");
  const [activeMapLoc, setActiveMapLoc] = useState("مصر");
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

  const loadAll = useCallback(async (preset = datePreset) => {
    setMetaLoading(true);
    setError("");
    try {
      const [bList, camps, accts, ov] = await Promise.all([
        api<Brand[]>("/api/brands"),
        api<Campaign[]>("/api/ads/campaigns"),
        api<SocialAccount[]>("/api/social/accounts"),
        api<MetaOverview>(`/api/ads/meta/overview?date_preset=${encodeURIComponent(preset)}`).catch((e) => {
          setError(e.message || "تعذّر سحب حملات Meta Ads");
          return null;
        }),
      ]);
      setBrands(bList);
      setLocalCampaigns(camps);
      setAdAccount(accts.find((a) => a.platform === "meta_ads") || null);
      if (ov) setMetaData(ov);
      if (!wizBrandId && bList.length > 0) setWizBrandId(bList[0].id);
    } catch (e: any) {
      setError(e.message || "تعذّر تحميل بيانات الإعلانات");
    } finally {
      setMetaLoading(false);
    }
  }, [datePreset, wizBrandId]);

  useEffect(() => {
    loadAll(datePreset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datePreset]);

  const brandMap = useMemo(() => {
    const m: Record<string, Brand> = {};
    for (const b of brands || []) m[b.id] = b;
    return m;
  }, [brands]);

  const selectedBrand = brandMap[wizBrandId] || brands?.[0] || null;
  const market = selectedBrand?.brief.market || "EG";
  const cur = metaData?.account?.currency || MARKETS[market]?.cur || "EGP";
  const totalBudget = wiz.dailyBudget * Math.max(1, wiz.days);

  // Deduplicate local drafts that are already live in Meta Ads Manager
  const syncedMetaIds = useMemo(
    () => new Set((metaData?.campaigns || []).map((c) => c.id)),
    [metaData],
  );
  const localOnlyDrafts = useMemo(
    () => localCampaigns.filter((c) => !c.external_ids?.meta_campaign_id || !syncedMetaIds.has(c.external_ids.meta_campaign_id)),
    [localCampaigns, syncedMetaIds],
  );

  const q = search.trim().toLowerCase();
  const filteredMetaCamps = useMemo(() => {
    const rows = metaData?.campaigns || [];
    if (!q) return rows;
    return rows.filter((c) => `${c.name} ${c.objective} ${OBJECTIVE_AR[c.objective] || ""}`.toLowerCase().includes(q));
  }, [metaData, q]);

  const filteredDrafts = useMemo(() => {
    if (!q) return localOnlyDrafts;
    return localOnlyDrafts.filter((c) => `${c.objective} ${c.plan?.campaign_name || ""} ${c.plan?.ads?.[0]?.headline || ""}`.toLowerCase().includes(q));
  }, [localOnlyDrafts, q]);

  const filteredAdSets = useMemo(() => {
    const rows = metaData?.adsets || [];
    if (!q) return rows;
    return rows.filter((s) => `${s.name} ${s.optimization_goal}`.toLowerCase().includes(q));
  }, [metaData, q]);

  const filteredAds = useMemo(() => {
    const rows = metaData?.ads || [];
    if (!q) return rows;
    return rows.filter((a) => `${a.name} ${a.title} ${a.body}`.toLowerCase().includes(q));
  }, [metaData, q]);

  const selectedPlacements = [
    ...(wiz.fbFeed || wiz.fbStories ? ["Facebook"] : []),
    ...(wiz.igFeed || wiz.igStories ? ["Instagram"] : []),
  ];

  const ageRangeLabel = () => {
    if (!wiz.ageBuckets.length) return "18-55";
    const nums = wiz.ageBuckets.flatMap((b) => b.replace("+", "–65").split("–").map(Number));
    return `${Math.min(...nums)}-${Math.max(...nums)}`;
  };

  const estImpressions = Math.round((Math.max(100, roasCfg.budget) / Math.max(1, roasCfg.cpm)) * 1000);
  const estClicks = Math.round(estImpressions * (Math.max(0.1, roasCfg.ctr) / 100));
  const estOrders = Math.round(estClicks * (Math.max(0.1, roasCfg.conv) / 100));
  const estRevenue = estOrders * Math.max(1, roasCfg.aov);
  const estRoas = roasCfg.budget > 0 ? estRevenue / roasCfg.budget : 0;

  function openWizard() {
    const b = brands?.[0] || null;
    const bMarket = b?.brief.market || "EG";
    const defLoc = bMarket === "SA" ? "السعودية" : bMarket === "AE" ? "الإمارات" : "مصر";
    if (b) setWizBrandId(b.id);
    setWiz((prev) => ({
      ...prev,
      name: `حملة ${b?.name || "جديدة"}`,
      businessName: b?.name || "",
      adName: `إعلان ${b?.name || "1"}`,
      locations: [defLoc],
      dailyBudget: cur === "SAR" || cur === "AED" ? 100 : cur === "USD" ? 20 : 300,
    }));
    setLocSelect(defLoc);
    setActiveMapLoc(defLoc);
    setStep(0);
    setError("");
    setMsg("");
    setWizardOpen(true);
  }

  function toggleArr(arr: string[], val: string) {
    return arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
  }

  function addLocation(loc: string) {
    if (!loc) return;
    setActiveMapLoc(loc);
    if (!wiz.locations.includes(loc)) {
      setWiz((p) => ({ ...p, locations: [...p.locations, loc] }));
    }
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
    if (!selectedBrand) {
      setError("اعمل براند واحد أولاً لاستخدام كاتب الإعلانات بالـ AI، أو اكتب النص يدوياً.");
      return;
    }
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
    setBusy(launchNow ? "launch-new" : "save-new");
    setError("");
    const activePlatforms = selectedPlacements.length ? selectedPlacements : ["Facebook", "Instagram"];
    const pct = Math.round(100 / activePlatforms.length);
    const planPayload: AdPlan = {
      campaign_name: wiz.name || `حملة ${selectedBrand?.name || "Seet"}`,
      daily_budget: wiz.dailyBudget,
      target_url: wiz.targetUrl,
      image_data_url: wiz.mediaUrl,
      placements: {
        fb_feed: wiz.fbFeed,
        fb_stories: wiz.fbStories,
        ig_feed: wiz.igFeed,
        ig_stories: wiz.igStories,
      },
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
          headline: wiz.adName || wiz.name || `${selectedBrand?.name || "إعلان"} — ${wiz.objective}`,
          primary_text: wiz.description || `${selectedBrand?.dna?.tagline_ar || selectedBrand?.brief.idea || ""}${wiz.targetUrl ? `\n${wiz.targetUrl}` : ""}`,
          cta: wiz.cta || CTAS[0],
        },
      ],
      kpis: ["CTR", "CPC", "الطلبات / الرسايل"],
      tips: ["الحملة بتنزل موقوفة (PAUSED) لحين مراجعتك وتشغيلها بنفسك."],
    };
    try {
      const created = await api<Campaign>("/api/ads/campaigns", {
        body: { brand_id: selectedBrand?.id || "", plan: planPayload },
      });
      if (launchNow) {
        const launched = await api<Campaign>(`/api/ads/campaigns/${created.id}/launch`, { method: "POST" });
        const ext = launched.external_ids || {};
        const warns = [ext.adset_warning, ext.ad_warning].filter(Boolean);
        if (launched.status === "failed") {
          setError(launched.error || "Meta رفضت إنشاء الحملة");
        } else if (ext.meta_ad_id) {
          setMsg("تم إنشاء الحملة كاملة في Meta (Campaign + Ad Set + الإعلان بالصورة والنص) وهي موقوفة (PAUSED) جاهزة للتشغيل.");
        } else if (warns.length) {
          setMsg(`تم إنشاء الحملة في Meta (PAUSED) — ملاحظة: ${warns.join(" · ")}`);
        } else {
          setMsg("تم إنشاء الحملة ومجموعة الإعلانات في Meta Ads Manager (موقوفة PAUSED).");
        }
      } else {
        setMsg("تم حفظ الحملة كمسودة بنجاح.");
      }
      setWizardOpen(false);
      setTab("campaigns");
      await loadAll(datePreset);
    } catch (e: any) {
      setError(e.message || "تعذّر حفظ الحملة");
    } finally {
      setBusy("");
    }
  }

  async function toggleMetaObject(metaId: string, makeActive: boolean) {
    if (makeActive && !window.confirm("التشغيل هيبدأ صرف فلوس حقيقية من حساب Meta بتاعك. تأكد؟")) return;
    setBusy(`meta-tgl-${metaId}`);
    setError("");
    setMsg("");
    try {
      await api(`/api/ads/meta/object/${metaId}/toggle`, { method: "PATCH", body: { active: makeActive, confirm_spend: makeActive } });
      setMsg(makeActive ? "تم تشغيل الحملة في Meta Ads Manager." : "تم إيقاف الحملة مؤقتاً (PAUSED).");
      await loadAll(datePreset);
    } catch (e: any) {
      setError(e.message || "تعذّر تغيير الحالة في Meta");
    } finally {
      setBusy("");
    }
  }

  async function launchDraft(id: string) {
    setBusy(`launch-${id}`);
    setError("");
    setMsg("");
    try {
      const launched = await api<Campaign>(`/api/ads/campaigns/${id}/launch`, { method: "POST" });
      if (launched.status === "failed") {
        setError(launched.error || "Meta رفضت إنشاء الحملة");
      } else {
        setMsg("تم رفع الحملة إلى Meta Ads Manager (موقوفة PAUSED).");
      }
      await loadAll(datePreset);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function removeDraft(id: string) {
    setBusy(`del-${id}`);
    setError("");
    try {
      await api(`/api/ads/campaigns/${id}`, { method: "DELETE" });
      await loadAll(datePreset);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  const totalCampCount = (metaData?.campaigns.length || 0) + localOnlyDrafts.length;
  const activeMetaCount = (metaData?.campaigns || []).filter((c) => c.status === "ACTIVE").length;
  const totals = metaData?.totals || { spend: 0, impressions: 0, reach: 0, clicks: 0, conversions: 0, ctr: 0, cpc: 0, cpm: 0 };
  const numericAdActId = (metaData?.account?.id || adAccount?.external_id || "").replace(/^act_/, "");
  const metaBillingUrl = numericAdActId
    ? `https://adsmanager.facebook.com/ads/manager/account_settings/account_billing/?act=${encodeURIComponent(numericAdActId)}`
    : "https://adsmanager.facebook.com/ads/manager/account_settings/account_billing/";
  const metaAdsMgrUrl = numericAdActId
    ? `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${encodeURIComponent(numericAdActId)}`
    : "https://adsmanager.facebook.com/adsmanager/manage/campaigns";

  return (
    <div className="brands-page">
      {/* Unified Executive Hero */}
      <section className="brands-hero">
        <div className="brands-hero-copy">
          <p className="eyebrow">مدير الإعلانات · Meta Ads</p>
          <h1>الحملات الإعلانية</h1>
          <p className="muted">
            مزامنة مباشرة مع حساب Meta Ads Manager بتاعك — كل حملاتك ومجموعاتك وإعلاناتك وأرقامها الفعلية في مكان واحد.
          </p>
        </div>
        <div className="brands-hero-actions">
          {adAccount && (
            <a href={metaBillingUrl} target="_blank" rel="noreferrer" className="btn sm">
              <span>إعدادات الدفع في Meta</span>
            </a>
          )}
          <Link href="/settings" className="btn sm outline-brand">
            <LinkIcon size={14} />
            <span>{adAccount ? `${adAccount.name} (${cur})` : "ربط Meta Ads"}</span>
          </Link>
          <button type="button" className="btn primary btn-sheen" onClick={openWizard}>
            <PlusIcon size={15} />
            <span>إنشاء حملة</span>
          </button>
        </div>
      </section>

      {/* Live Synced Account KPIs (like Metricool Meta Ads) */}
      <div className="brands-stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))" }}>
        <div className="brands-stat">
          <div className="brands-stat-ic"><ChartIcon size={18} /></div>
          <div>
            <div className="brands-stat-val"><span dir="ltr">{fmtDec(totals.spend)} {cur}</span></div>
            <div className="brands-stat-lbl">إجمالي الصرف · {DATE_PRESETS.find((d) => d[0] === datePreset)?.[1]}</div>
          </div>
        </div>
        <div className="brands-stat">
          <div className="brands-stat-ic lilac"><SparkIcon size={18} /></div>
          <div>
            <div className="brands-stat-val"><span dir="ltr">{fmt(totals.impressions)}</span></div>
            <div className="brands-stat-lbl">المشاهدات · CPM {fmtDec(totals.cpm)} {cur}</div>
          </div>
        </div>
        <div className="brands-stat">
          <div className="brands-stat-ic mint"><ChartIcon size={18} /></div>
          <div>
            <div className="brands-stat-val"><span dir="ltr">{fmt(totals.clicks)}</span></div>
            <div className="brands-stat-lbl">النقرات · CTR {totals.ctr}% · CPC {fmtDec(totals.cpc)}</div>
          </div>
        </div>
        <div className="brands-stat">
          <div className="brands-stat-ic"><ShieldCheckIcon size={18} /></div>
          <div>
            <div className="brands-stat-val">{totalCampCount}</div>
            <div className="brands-stat-lbl">الحملات ({activeMetaCount} نشطة · {(metaData?.adsets.length || 0)} مجموعة)</div>
          </div>
        </div>
      </div>

      {/* Metricool-style Sub-Nav */}
      <div className="ads-subnav">
        <nav className="tabs app-tabs" aria-label="أقسام الإعلانات" style={{ borderBottom: 0 }}>
          <button type="button" className={`tab ${tab === "campaigns" ? "on" : ""}`} onClick={() => setTab("campaigns")}>
            الحملات ({totalCampCount})
          </button>
          <button type="button" className={`tab ${tab === "groups" ? "on" : ""}`} onClick={() => setTab("groups")}>
            مجموعات الإعلانات ({metaData?.adsets.length || 0})
          </button>
          <button type="button" className={`tab ${tab === "ads" ? "on" : ""}`} onClick={() => setTab("ads")}>
            الإعلانات ({metaData?.ads.length || 0})
          </button>
          <button type="button" className={`tab ${tab === "roas" ? "on" : ""}`} onClick={() => setTab("roas")}>
            حاسبة العائد ROAS
          </button>
        </nav>

        <div className="row" style={{ gap: 8, marginBottom: 6 }}>
          <select value={datePreset} onChange={(e) => setDatePreset(e.target.value)} aria-label="الفترة الزمنية" style={{ width: 145 }}>
            {DATE_PRESETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <button type="button" className="btn sm" disabled={metaLoading || !!busy} onClick={() => loadAll(datePreset)}>
            <RefreshIcon size={14} />
            <span>{metaLoading ? "جاري المزامنة..." : "مزامنة"}</span>
          </button>
        </div>
      </div>

      {tab !== "roas" && (
        <div className="ads-toolbar">
          <div className="brands-search ads-search">
            <span className="brands-search-ic"><SearchIcon size={15} /></span>
            <input type="text" placeholder="ابحث باسم الحملة أو المجموعة أو الهدف..." value={search} onChange={(e) => setSearch(e.target.value)} aria-label="بحث في الحملات" />
          </div>
          {!adAccount && (
            <Link href="/settings" className="btn sm outline-brand">
              <LinkIcon size={14} />
              <span>اربط حساب Meta Ads لسحب كل حملاتك</span>
            </Link>
          )}
        </div>
      )}

      {msg && <p className="note" style={{ color: "var(--ok-text)", borderColor: "var(--ok)" }}>{msg}</p>}
      {error && <p className="status err">{error}</p>}

      {/* TAB 1: ALL REAL SYNCED META CAMPAIGNS + LOCAL DRAFTS */}
      {tab === "campaigns" && (
        <section className="panel" style={{ padding: 0, overflow: "hidden" }}>
          {metaLoading && !metaData ? (
            <div style={{ padding: 24 }}><div className="skeleton" style={{ height: 180 }} /></div>
          ) : filteredMetaCamps.length === 0 && filteredDrafts.length === 0 ? (
            <div className="empty" style={{ padding: 48 }}>
              <h3>{adAccount ? "مفيش حملات في حساب الإعلانات ده لسه" : "اربط حساب Meta Ads لعرض حملاتك"}</h3>
              <p className="small muted">اضغط «إنشاء حملة» لبناء حملتك في 7 خطوات كاملة ورفعها موقوفة (PAUSED).</p>
              <button type="button" className="btn primary sm" onClick={openWizard}><PlusIcon size={15} /><span>إنشاء أول حملة</span></button>
            </div>
          ) : (
            <div className="tbl">
              <table className="ads-table">
                <thead>
                  <tr>
                    <th>الحملة</th>
                    <th>المنصة</th>
                    <th>الهدف</th>
                    <th className="num">الميزانية اليومية</th>
                    <th className="num">الميزانية الكلية</th>
                    <th className="num">الصرف</th>
                    <th className="num">المشاهدات</th>
                    <th className="num">النقرات</th>
                    <th className="num">CPM</th>
                    <th className="num">CPC</th>
                    <th className="num">CTR</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMetaCamps.map((c) => {
                    const isActive = c.status === "ACTIVE";
                    const [stLabel, stCls] = statusPill(c.effective_status || c.status);
                    return (
                      <tr key={c.id}>
                        <td style={{ minWidth: 250 }}>
                          <div className="row" style={{ gap: 10, flexWrap: "nowrap", alignItems: "center" }}>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isActive}
                              disabled={busy === `meta-tgl-${c.id}`}
                              className={`ads-switch ${isActive ? "on" : ""}`}
                              title={isActive ? "إيقاف الحملة (PAUSED)" : "تشغيل الحملة (ACTIVE)"}
                              onClick={() => toggleMetaObject(c.id, !isActive)}
                            >
                              <span />
                            </button>
                            <div style={{ minWidth: 0 }}>
                              <b className="ads-row-title" title={c.name}>{c.name}</b>
                              <p className="small muted" dir="ltr" style={{ fontSize: 11 }}>{c.id}</p>
                            </div>
                          </div>
                        </td>
                        <td><span className="ads-plat-badge"><PlatformIcon platform="meta_ads" size={14} /></span></td>
                        <td className="small">{OBJECTIVE_AR[c.objective] || c.objective || "—"}</td>
                        <td className="num" dir="ltr">{c.daily_budget !== null ? `${fmtDec(c.daily_budget)} ${c.currency}` : "—"}</td>
                        <td className="num" dir="ltr">{c.lifetime_budget !== null ? `${fmtDec(c.lifetime_budget)} ${c.currency}` : "—"}</td>
                        <td className="num" dir="ltr">{c.metrics.spend !== null ? `${fmtDec(c.metrics.spend)} ${c.currency}` : "0.00"}</td>
                        <td className="num" dir="ltr">{c.metrics.impressions !== null ? fmt(c.metrics.impressions) : "0"}</td>
                        <td className="num" dir="ltr">{c.metrics.clicks !== null ? fmt(c.metrics.clicks) : "0"}</td>
                        <td className="num" dir="ltr">{fmtDec(c.metrics.cpm)}</td>
                        <td className="num" dir="ltr">{fmtDec(c.metrics.cpc)}</td>
                        <td className="num" dir="ltr">{c.metrics.ctr !== null ? `${c.metrics.ctr}%` : "0%"}</td>
                        <td><span className={`tag ${stCls}`}>{stLabel}</span></td>
                      </tr>
                    );
                  })}

                  {/* Local drafts not yet pushed to Meta */}
                  {filteredDrafts.map((c) => {
                    const daily = c.plan?.daily_budget || c.budget / Math.max(1, c.days);
                    const title = c.plan?.campaign_name || c.plan?.ads?.[0]?.headline || c.objective;
                    return (
                      <tr key={c.id}>
                        <td style={{ minWidth: 250 }}>
                          <div className="row" style={{ gap: 10, flexWrap: "nowrap", alignItems: "center" }}>
                            <span className="tag">مسودة</span>
                            <div style={{ minWidth: 0 }}>
                              <b className="ads-row-title">{title}</b>
                              {c.error && <p className="small err">{c.error}</p>}
                            </div>
                          </div>
                        </td>
                        <td><span className="ads-plat-badge"><PlatformIcon platform="meta_ads" size={14} /></span></td>
                        <td className="small">{c.objective}</td>
                        <td className="num" dir="ltr">{fmtDec(daily)} {c.currency}</td>
                        <td className="num" dir="ltr">{fmtDec(c.budget)} {c.currency}</td>
                        <td className="num">—</td>
                        <td className="num">—</td>
                        <td className="num">—</td>
                        <td className="num">—</td>
                        <td className="num">—</td>
                        <td className="num">—</td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                            <button className="btn sm primary" type="button" disabled={!!busy} onClick={() => launchDraft(c.id)}>
                              {busy === `launch-${c.id}` ? "..." : "رفع لـ Meta"}
                            </button>
                            <button className="brand-del-btn" type="button" disabled={!!busy} onClick={() => removeDraft(c.id)} aria-label="حذف">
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
              <span>كل الحملات الجديدة بتنزل موقوفة (PAUSED) لحماية ميزانيتك — ويمكنك تشغيل أو إيقاف أي حملة من الجدول مباشرة.</span>
            </span>
            <div className="row" style={{ gap: 12 }}>
              {adAccount && (
                <a href={metaAdsMgrUrl} target="_blank" rel="noreferrer" className="small" style={{ color: "var(--brand-text)", fontWeight: 600 }}>
                  فتح في Meta Ads Manager
                </a>
              )}
              <span className="small muted">{filteredMetaCamps.length + filteredDrafts.length} حملة</span>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: REAL SYNCED META AD SETS (GROUPS) */}
      {tab === "groups" && (
        <section className="panel" style={{ padding: 0, overflow: "hidden" }}>
          {filteredAdSets.length === 0 ? (
            <div className="empty" style={{ padding: 48 }}>
              <h3>مفيش مجموعات إعلانات (Ad Sets) في حساب Meta</h3>
              <p className="small muted">عند إنشاء حملة جديدة من «إنشاء حملة»، بيتعمل معاها مجموعة إعلانات بالميزانية اليومية والاستهداف تلقائياً.</p>
            </div>
          ) : (
            <div className="tbl">
              <table className="ads-table">
                <thead>
                  <tr>
                    <th>مجموعة الإعلانات (Ad Set)</th>
                    <th>المنصة</th>
                    <th className="num">الميزانية اليومية</th>
                    <th className="num">الميزانية الكلية</th>
                    <th className="num">الصرف</th>
                    <th className="num">المشاهدات</th>
                    <th className="num">النقرات</th>
                    <th className="num">CPM</th>
                    <th className="num">CPC</th>
                    <th className="num">CTR</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAdSets.map((s) => {
                    const isActive = s.status === "ACTIVE";
                    const [stLabel, stCls] = statusPill(s.effective_status || s.status);
                    return (
                      <tr key={s.id}>
                        <td style={{ minWidth: 250 }}>
                          <div className="row" style={{ gap: 10, flexWrap: "nowrap", alignItems: "center" }}>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isActive}
                              disabled={busy === `meta-tgl-${s.id}`}
                              className={`ads-switch ${isActive ? "on" : ""}`}
                              onClick={() => toggleMetaObject(s.id, !isActive)}
                            >
                              <span />
                            </button>
                            <div style={{ minWidth: 0 }}>
                              <b className="ads-row-title" title={s.name}>{s.name}</b>
                              <p className="small muted" dir="ltr" style={{ fontSize: 11 }}>{s.optimization_goal || s.id}</p>
                            </div>
                          </div>
                        </td>
                        <td><span className="ads-plat-badge"><PlatformIcon platform="meta_ads" size={14} /></span></td>
                        <td className="num" dir="ltr">{s.daily_budget !== null ? `${fmtDec(s.daily_budget)} ${s.currency}` : "—"}</td>
                        <td className="num" dir="ltr">{s.lifetime_budget !== null ? `${fmtDec(s.lifetime_budget)} ${s.currency}` : "—"}</td>
                        <td className="num" dir="ltr">{s.metrics.spend !== null ? `${fmtDec(s.metrics.spend)} ${s.currency}` : "0.00"}</td>
                        <td className="num" dir="ltr">{s.metrics.impressions !== null ? fmt(s.metrics.impressions) : "0"}</td>
                        <td className="num" dir="ltr">{s.metrics.clicks !== null ? fmt(s.metrics.clicks) : "0"}</td>
                        <td className="num" dir="ltr">{fmtDec(s.metrics.cpm)}</td>
                        <td className="num" dir="ltr">{fmtDec(s.metrics.cpc)}</td>
                        <td className="num" dir="ltr">{s.metrics.ctr !== null ? `${s.metrics.ctr}%` : "0%"}</td>
                        <td><span className={`tag ${stCls}`}>{stLabel}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: REAL SYNCED META ADS */}
      {tab === "ads" && (
        <section className="grid3">
          {filteredAds.map((ad) => {
            const isActive = ad.status === "ACTIVE";
            const [stLabel, stCls] = statusPill(ad.effective_status || ad.status);
            return (
              <article key={ad.id} className="panel" style={{ gap: 10 }}>
                <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                  <div className="row" style={{ gap: 8 }}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isActive}
                      disabled={busy === `meta-tgl-${ad.id}`}
                      className={`ads-switch ${isActive ? "on" : ""}`}
                      onClick={() => toggleMetaObject(ad.id, !isActive)}
                    >
                      <span />
                    </button>
                    <span className={`tag ${stCls}`}>{stLabel}</span>
                  </div>
                  <span className="small muted" dir="ltr">{ad.metrics.spend !== null ? `${fmtDec(ad.metrics.spend)} ${ad.currency}` : "0.00"}</span>
                </div>
                {ad.thumbnail_url && (
                  <img src={ad.thumbnail_url} alt={ad.name} style={{ width: "100%", height: 150, objectFit: "cover", borderRadius: 12 }} />
                )}
                <h3 style={{ fontSize: 15.5 }}>{ad.title || ad.name}</h3>
                {ad.body && <p className="small muted" style={{ lineHeight: 1.6 }}>{ad.body}</p>}
                <div className="row small muted" style={{ justifyContent: "space-between", marginTop: "auto", paddingTop: 8, borderTop: "1px solid var(--line)" }} dir="ltr">
                  <span>Imp: {ad.metrics.impressions ?? 0}</span>
                  <span>Clicks: {ad.metrics.clicks ?? 0}</span>
                  <span>CTR: {ad.metrics.ctr ?? 0}%</span>
                </div>
              </article>
            );
          })}
          {filteredAds.length === 0 && (
            <div className="empty" style={{ gridColumn: "1 / -1" }}>
              <p>مفيش إعلانات منشورة في حساب Meta Ads لسه.</p>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: ROAS Calculator */}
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

      {/* Full Metricool 7-Step Create Campaign Wizard with REAL Interactive Map */}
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
              {/* STEP 0: CONFIGURATION */}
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
                          <p className="small muted">{adAccount ? `مربوط: ${adAccount.name} (${cur})` : "اربط حساب الإعلانات من «ربط السوشيال»"}</p>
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

              {/* STEP 1: LOCATION WITH REAL INTERACTIVE MAP */}
              {step === 1 && (
                <div className="ads-location-split">
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <label className="f">الموقع (Location)
                      <div className="row" style={{ gap: 8 }}>
                        <select
                          value={locSelect}
                          onChange={(e) => { setLocSelect(e.target.value); addLocation(e.target.value); }}
                          style={{ flex: 1 }}
                        >
                          {ALL_LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
                        </select>
                        <button type="button" className="btn sm primary" onClick={() => addLocation(locSelect)}>إضافة</button>
                      </div>
                    </label>
                    <p className="small muted">اضغط على أي منطقة مضافة لعرضها على الخريطة أو اضغط × لإزالتها:</p>
                    <div className="row" style={{ gap: 8 }}>
                      {wiz.locations.map((loc) => (
                        <div key={loc} className={`ads-loc-chip ${activeMapLoc === loc ? "on" : ""}`}>
                          <button type="button" className="ads-loc-chip-lbl" onClick={() => setActiveMapLoc(loc)}>{loc}</button>
                          <button
                            type="button"
                            className="ads-loc-chip-x"
                            aria-label={`حذف ${loc}`}
                            onClick={() => {
                              const next = wiz.locations.filter((x) => x !== loc);
                              setWiz({ ...wiz, locations: next });
                              if (activeMapLoc === loc && next[0]) setActiveMapLoc(next[0]);
                            }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="ads-osm-wrap">
                    <iframe
                      title={`خريطة ${activeMapLoc}`}
                      src={osmEmbedUrl(activeMapLoc)}
                      className="ads-osm-frame"
                      loading="lazy"
                    />
                    <div className="ads-osm-caption">
                      <b>{activeMapLoc}</b>
                      <span className="small muted" dir="ltr">{LOCATION_COORDS[activeMapLoc]?.country || "EG"}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: SEGMENTATION */}
              {step === 2 && (
                <>
                  <div>
                    <h4 className="ads-wiz-sub">النوع (Gender)</h4>
                    <div className="ads-place-grid">
                      {["الكل", "نساء", "رجال"].map((g) => (
                        <button key={g} type="button" className={`ads-place-card ${wiz.gender === g ? "on" : ""}`} onClick={() => setWiz({ ...wiz, gender: g })}><b>{g}</b></button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="ads-wiz-sub">العمر (Age)</h4>
                    <div className="ads-age-grid">
                      {AGE_BUCKETS.map((b) => (
                        <button key={b} type="button" className="chip" aria-pressed={wiz.ageBuckets.includes(b)} onClick={() => setWiz({ ...wiz, ageBuckets: toggleArr(wiz.ageBuckets, b) })}>{b}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="ads-wiz-sub">اللغة (Language)</h4>
                    <div className="ads-place-grid">
                      {LANGUAGES.map((lang) => (
                        <button key={lang} type="button" className={`ads-place-card ${wiz.language === lang ? "on" : ""}`} onClick={() => setWiz({ ...wiz, language: lang })}><b>{lang}</b></button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* STEP 3: AUDIENCE */}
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

              {/* STEP 4: DESIGN + LIVE PREVIEW */}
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
                      <label className="f">اسم البراند / النشاط *<input type="text" value={wiz.businessName} onChange={(e) => setWiz({ ...wiz, businessName: e.target.value })} /></label>
                    </div>
                    <label className="f">رابط الموقع / واتساب *<input type="text" dir="ltr" value={wiz.targetUrl} onChange={(e) => setWiz({ ...wiz, targetUrl: e.target.value })} placeholder="https://yourbrand.com" /></label>
                    <label className="f">الوصف / نص الإعلان *<textarea rows={3} value={wiz.description} onChange={(e) => setWiz({ ...wiz, description: e.target.value })} placeholder="اكتب العرض الجذاب لعميلك..." /></label>
                    <label className="f">زر الدعوة لإجراء (CTA)<select value={wiz.cta} onChange={(e) => setWiz({ ...wiz, cta: e.target.value })}>{CTAS.map((c) => <option key={c}>{c}</option>)}</select></label>
                    <div>
                      <span className="small muted" style={{ display: "block", marginBottom: 6 }}>الوسائط (صورة الإعلان)</span>
                      <div className="row" style={{ gap: 10 }}>
                        <button type="button" className="ads-upload-btn" onClick={() => fileRef.current?.click()} aria-label="إضافة صورة"><PlusIcon size={20} /></button>
                        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onPickMedia(e.target.files?.[0])} />
                        {wiz.mediaUrl && (
                          <div className="ads-media-thumb">
                            <img src={wiz.mediaUrl} alt="معاينة" />
                            <button type="button" onClick={() => setWiz({ ...wiz, mediaUrl: "" })} aria-label="حذف">×</button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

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
                    <div><span className="small muted">الميزانية اليومية</span><b>{fmtDec(wiz.dailyBudget)} {cur}</b></div>
                    <div><span className="small muted">إجمالي الحملة</span><b>{fmtDec(totalBudget)} {cur}</b></div>
                    {cur === "EGP" && <div><span className="small muted">شامل ضريبة 14%</span><b>{fmtDec(totalBudget * 1.14)} {cur}</b></div>}
                  </div>
                </>
              )}

              {/* STEP 6: SUMMARY */}
              {step === 6 && (
                <div className="card" style={{ gap: 9 }}>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">حساب الإعلانات</span><b>{adAccount ? `${adAccount.name} (${cur})` : "غير مربوط"}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">اسم الحملة</span><b>{wiz.name}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">الهدف</span><b>{wiz.objective}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">المواقع</span><b>{wiz.locations.join("، ")}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">التقسيم</span><b>{wiz.gender} · {ageRangeLabel()} سنة · {wiz.language}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">أماكن الظهور</span><b>{selectedPlacements.join("، ") || "Facebook"}</b></div>
                  <div className="row" style={{ justifyContent: "space-between" }}><span className="muted small">الميزانية الفعلية في Meta</span><b dir="ltr">{fmtDec(wiz.dailyBudget)} {cur}/يوم × {wiz.days} يوم = {fmtDec(totalBudget)} {cur}</b></div>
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
                    <button type="button" className="btn sm" disabled={!!busy} onClick={() => saveCampaign(false)}>
                      {busy === "save-new" ? "جاري الحفظ..." : "حفظ كمسودة"}
                    </button>
                    <button type="button" className="btn primary sm" disabled={!!busy || !adAccount} onClick={() => saveCampaign(true)}>
                      {busy === "launch-new" ? "جاري الإنشاء في Meta..." : "إنشاء في Meta (PAUSED)"}
                    </button>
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
