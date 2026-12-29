"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMe } from "@/components/Shell";
import {
  AlertIcon,
  ArrowRightIcon,
  ChartIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  PlatformIcon,
  RefreshIcon,
  ShieldCheckIcon,
  SparkIcon,
} from "@/components/UiIcons";
import { api } from "@/lib/api";
import type { SocialAccount } from "@/lib/types";

type Status = {
  live: boolean;
  meta_configured: boolean;
  instagram_direct_configured?: boolean;
  has_env_token?: boolean;
  redirect_uri?: string;
  instagram_redirect_uri?: string;
  platforms: string[];
  live_platforms: string[];
};
type IntegrationItem = { id: string; name: string; mode: string; provider: string; detail: string; env_keys: string[] };
type MetaPageOption = { id: string; name: string; has_instagram: boolean; instagram_username: string };
type MetaAdOption = { id: string; name: string; currency: string };
type SelectedKey = "summary" | "instagram" | "facebook" | "meta_ads" | "tiktok" | "snapchat" | "x" | "admin";

type ChannelSpec = {
  id: Exclude<SelectedKey, "summary" | "admin">;
  label: string;
  color: string;
  supported: boolean;
  bannerTitle: string;
  bannerDesc: string;
  ctaLabel: string;
  features: { title: string; desc: string; metric: string; metricLabel: string }[];
};

const CHANNELS: ChannelSpec[] = [
  {
    id: "instagram",
    label: "Instagram",
    color: "linear-gradient(135deg,#F58529,#DD2A7B,#8134AF)",
    supported: true,
    bannerTitle: "اربط حساب Instagram",
    bannerDesc: "اكتشف إزاي جمهورك بيكبر، وأنهي بوستات وريلز بتجيب أعلى تفاعل، وانشر مباشرة من Seet.",
    ctaLabel: "ربط Instagram",
    features: [
      { title: "افهم جمهورك", desc: "تابع نمو المتابعين والتفاعل على كل بوست وريل أول بأول.", metric: "أرقامك", metricLabel: "من Meta مباشرة" },
      { title: "حلّل كل نوع محتوى", desc: "قارن أداء البوستات والريلز والستوريز في شاشة واحدة واضحة.", metric: "3 أنواع", metricLabel: "بوست وريل وستوري" },
      { title: "جدول وانشر تلقائي", desc: "اعتمد البوست في Seet وهينزل في أفضل وقت للجمهور بدون تدخل يدوي.", metric: "24/7", metricLabel: "نشر تلقائي" },
    ],
  },
  {
    id: "facebook",
    label: "Facebook",
    color: "#1877F2",
    supported: true,
    bannerTitle: "اربط صفحة Facebook",
    bannerDesc: "انشر وجدول على صفحتك تلقائياً، واسحب أرقام الإعجابات والتعليقات والمشاركات.",
    ctaLabel: "ربط Facebook",
    features: [
      { title: "إدارة الصفحة بالكامل", desc: "اربط صفحتك بضغطة واحدة وبدّل بين صفحاتك في أي وقت.", metric: "1-Click", metricLabel: "ربط مباشر" },
      { title: "جدولة في أفضل الأوقات", desc: "انشر الصور والفيديوهات في مواعيد نشاط جمهورك في مصر والخليج.", metric: "30 يوم", metricLabel: "خطة محتوى" },
      { title: "متابعة الأداء الحقيقي", desc: "اسحب نتائج التفاعل والوصول وحدث استراتيجيتك الشهرية تلقائياً.", metric: "مباشر", metricLabel: "تحديث الأرقام" },
    ],
  },
  {
    id: "meta_ads",
    label: "Meta Ads Manager",
    color: "#8A069C",
    supported: true,
    bannerTitle: "اربط حساب إعلانات Meta",
    bannerDesc: "أنشئ حملاتك الإعلانية من خطة الـ AI وهي موقوفة (PAUSED) لحد ما تراجعها وتشغّلها بنفسك.",
    ctaLabel: "ربط Meta Ads",
    features: [
      { title: "أمان كامل للميزانية", desc: "مفيش أي جنيه بيتصرف تلقائياً — كل حملة بتنزل موقوفة (PAUSED).", metric: "PAUSED", metricLabel: "حماية تلقائية" },
      { title: "تقدير العائد ROAS", desc: "احسب المشاهدات والطلبات والعائد المتوقع قبل إطلاق الحملة.", metric: "تقديري", metricLabel: "قبل ما تصرف" },
      { title: "نتائج واضحة", desc: "شوف الصرف والنقرات وCTR ووقف أو شغّل الحملة من داخل Seet.", metric: "فوري", metricLabel: "تحكم كامل" },
    ],
  },
  {
    id: "tiktok",
    label: "TikTok",
    color: "#111111",
    supported: false,
    bannerTitle: "ربط حساب TikTok (قريباً)",
    bannerDesc: "نجهّز حالياً الربط الرسمي بـ TikTok لنشر الريلز القصيرة ومزامنة المشاهدات مباشرة.",
    ctaLabel: "قريباً",
    features: [
      { title: "نشر الريلز العمودية", desc: "فيديوهات 9:16 بصوت مصري أو سعودي جاهزة مباشرة لـ TikTok.", metric: "9:16", metricLabel: "مقاس أصلي" },
      { title: "تحليل المشاهدات", desc: "تابع أكثر الهوكات والمواضيع اللي بتحقق انتشار أعلى.", metric: "قريباً", metricLabel: "تحديث قادم" },
      { title: "رادار التريند", desc: "حول تريندات TikTok اليومية لسكريبت ريل بضغطة زر.", metric: "48h", metricLabel: "سرعة المواكبة" },
    ],
  },
  {
    id: "snapchat",
    label: "Snapchat",
    color: "#D4B800",
    supported: false,
    bannerTitle: "ربط حساب Snapchat (قريباً)",
    bannerDesc: "نجهّز حالياً الربط الرسمي لـ Snapchat للستوريز والحملات السريعة في الخليج ومصر.",
    ctaLabel: "قريباً",
    features: [
      { title: "محتوى يناسب الخليج", desc: "صياغة بلهجة سعودية وخليجية أصيلة وتصاميم ستوري جذابة.", metric: "KSA", metricLabel: "دعم السوق" },
      { title: "جدولة الستوريز", desc: "جهّز ستوريز الأسبوع كامل وراجعها قبل النشر.", metric: "قريباً", metricLabel: "تحديث قادم" },
      { title: "تقارير موحّدة", desc: "كل نتائج منصاتك في تقرير شهري واحد لبراندك.", metric: "PDF", metricLabel: "تقرير جاهز" },
    ],
  },
  {
    id: "x",
    label: "X",
    color: "#1C1920",
    supported: false,
    bannerTitle: "ربط حساب X (قريباً)",
    bannerDesc: "نجهّز حالياً الربط الرسمي لـ X لجدولة التغريدات ومتابعة التريندات اليومية.",
    ctaLabel: "قريباً",
    features: [
      { title: "تغريدات سريعة", desc: "حوّل أفكار المحتوى لثريدات وتغريدات جاهزة بصوت براندك.", metric: "Thread", metricLabel: "تنسيق ذكي" },
      { title: "متابعة التريند", desc: "اكتشف المواضيع المتداولة في مصر والسعودية أول بأول.", metric: "يومي", metricLabel: "رصد مستمر" },
      { title: "جدولة وتقارير", desc: "كل المنصات في لوحة واحدة واضحة ومريحة.", metric: "قريباً", metricLabel: "تحديث قادم" },
    ],
  },
];

const META_RESULT: Record<string, string> = {
  connected: "تم الاتصال بـ Facebook بنجاح. اختر الصفحات اللي عايز تشغّلها.",
  ig_connected: "تم ربط حساب Instagram بنجاح.",
  cancelled: "تم إلغاء الربط.",
  expired: "انتهت مهلة جلسة الربط، اضغط «ربط» وجرّب تاني.",
  error: "Meta رفضت الربط",
};

export default function SettingsPage() {
  const me = useMe();
  const isAdmin = Boolean(me?.is_admin);
  const popupRef = useRef<Window | null>(null);

  const [selected, setSelected] = useState<SelectedKey>("instagram");
  const [status, setStatus] = useState<Status | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [verifyMsg, setVerifyMsg] = useState<Record<string, { ok: boolean; text: string }>>({});

  // Modals
  const [igMethodOpen, setIgMethodOpen] = useState(false);
  const [igUsernameOpen, setIgUsernameOpen] = useState(false);
  const [igUsernameInput, setIgUsernameInput] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [metaPages, setMetaPages] = useState<MetaPageOption[]>([]);
  const [metaAds, setMetaAds] = useState<MetaAdOption[]>([]);
  const [selPage, setSelPage] = useState("");
  const [selAd, setSelAd] = useState("");

  // Admin-only setup state
  const [appId, setAppId] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [token, setTokenText] = useState("");

  const fetchMetaAssets = useCallback(async (currentAccounts?: SocialAccount[]) => {
    setPickerLoading(true);
    try {
      const res = await api<{ connected: boolean; pages: MetaPageOption[]; ad_accounts: MetaAdOption[] }>("/api/social/meta/assets");
      const list = currentAccounts || accounts;
      setMetaPages(res.pages || []);
      setMetaAds(res.ad_accounts || []);
      const curFb = list.find((x) => x.provider === "meta" && x.platform === "facebook");
      const curAd = list.find((x) => x.provider === "meta" && x.platform === "meta_ads");
      let pendingIg = "";
      try {
        pendingIg = (sessionStorage.getItem("seet_pending_ig_user") || "").trim().toLowerCase().replace(/^@/, "");
        if (pendingIg) sessionStorage.removeItem("seet_pending_ig_user");
      } catch {}
      const matchedPage = pendingIg
        ? res.pages?.find((p) => (p.instagram_username || "").toLowerCase() === pendingIg)
        : undefined;
      setSelPage(matchedPage?.id || curFb?.external_id || res.pages?.[0]?.id || "");
      setSelAd(curAd?.external_id || res.ad_accounts?.[0]?.id || "");
      return res;
    } catch {
      return null;
    } finally {
      setPickerLoading(false);
    }
  }, [accounts]);

  const load = useCallback(async (openPickerIfMulti = false) => {
    const [s, a, ints] = await Promise.all([
      api<Status>("/api/social/status"),
      api<SocialAccount[]>("/api/social/accounts"),
      api<{ items: IntegrationItem[] }>("/api/integrations/status").catch(() => ({ items: [] })),
    ]);
    setStatus(s);
    setAccounts(a);
    setIntegrations(ints.items || []);
    if (a.some((x) => x.provider === "meta")) {
      const res = await fetchMetaAssets(a);
      if (openPickerIfMulti && res && ((res.pages?.length || 0) > 0 || (res.ad_accounts?.length || 0) > 0)) {
        setPickerOpen(true);
      }
    } else {
      setMetaPages([]);
      setMetaAds([]);
    }
  }, [fetchMetaAssets]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const metaResult = q.get("meta");
    const reason = q.get("reason") || "";
    const shouldPick = q.get("pick") === "1";

    if (metaResult && typeof window !== "undefined" && window.opener && !window.opener.closed) {
      window.opener.postMessage({ type: "seet_meta_oauth", result: metaResult, reason }, window.location.origin);
      window.close();
      return;
    }

    load(shouldPick).catch((e) => setError(e.message));
    if (metaResult) {
      const text = `${META_RESULT[metaResult] || metaResult}${reason ? `: ${reason}` : ""}`;
      if (metaResult === "error" || metaResult === "expired") setError(text);
      else setMsg(text);
      try {
        window.history.replaceState({}, "", "/settings");
      } catch {}
    }

    const onMsg = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.data?.type !== "seet_meta_oauth") return;
      const r = String(ev.data.result || "");
      const rsn = String(ev.data.reason || "");
      setBusy("");
      if (r === "connected") {
        setMsg("تم تسجيل الدخول عبر Facebook. اختر الصفحات اللي عايز تربطها.");
        load(true).catch((e) => setError(e.message));
      } else if (r === "ig_connected") {
        setMsg("تم ربط حساب Instagram بنجاح.");
        setIgMethodOpen(false);
        load(false).catch((e) => setError(e.message));
      } else if (r === "cancelled") {
        setMsg("تم إلغاء الربط.");
      } else {
        setError(`${META_RESULT[r] || r}${rsn ? `: ${rsn}` : ""}`);
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setError("");
    setMsg("");
    try {
      await fn();
    } catch (e: any) {
      setError(e.message || "حدث خطأ غير متوقع");
    } finally {
      setBusy("");
    }
  }

  function openOAuthPopup(url: string, name: string) {
    const w = 620;
    const h = 720;
    const left = Math.max(0, window.screenX + (window.outerWidth - w) / 2);
    const top = Math.max(0, window.screenY + (window.outerHeight - h) / 2);
    const popup = window.open(url, name, `width=${w},height=${h},left=${left},top=${top},status=no,toolbar=no,menubar=no`);
    if (!popup) {
      window.location.href = url;
      return;
    }
    popupRef.current = popup;
    const timer = window.setInterval(() => {
      if (popup.closed) {
        window.clearInterval(timer);
        setBusy((cur) => (cur === "oauth" ? "" : cur));
      }
    }, 600);
  }

  async function connectMeta() {
    setError("");
    setMsg("");
    setIgMethodOpen(false);
    if (!status?.meta_configured) {
      setError(isAdmin ? "أضف META_APP_ID و META_APP_SECRET من إعدادات الأدمن أولاً." : "ربط Facebook قيد التفعيل حالياً.");
      return;
    }
    setBusy("oauth");
    try {
      const r = await api<{ url: string }>("/api/social/meta/login-url");
      openOAuthPopup(r.url, "seet_meta_connect");
    } catch (e: any) {
      setError(e.message || "تعذّر بدء الربط بـ Facebook");
      setBusy("");
    }
  }

  async function connectInstagramDirect() {
    setError("");
    setMsg("");
    if (!status?.instagram_direct_configured) {
      await connectMeta();
      return;
    }
    setIgMethodOpen(false);
    setBusy("oauth");
    try {
      const r = await api<{ url: string }>("/api/social/instagram/login-url");
      openOAuthPopup(r.url, "seet_ig_connect");
    } catch (e: any) {
      setError(e.message || "تعذّر بدء الربط بـ Instagram");
      setBusy("");
    }
  }

  function startIgViaFacebookStep() {
    setIgMethodOpen(false);
    setIgUsernameOpen(true);
  }

  async function submitIgUsernameAndConnect(e: React.FormEvent) {
    e.preventDefault();
    const clean = igUsernameInput.trim().replace(/^@/, "");
    if (!clean) return;
    try { sessionStorage.setItem("seet_pending_ig_user", clean); } catch {}
    setIgUsernameOpen(false);
    setIgUsernameInput("");
    await connectMeta();
  }

  const openPicker = async () => {
    setError("");
    setPickerOpen(true);
    await fetchMetaAssets();
  };

  const confirmSelectedAssets = () => run("switch-meta", async () => {
    if (!selPage) return;
    await api("/api/social/meta/select", { body: { page_id: selPage, ad_account_id: selAd } });
    setPickerOpen(false);
    setMsg("تم حفظ وربط القنوات المختارة بنجاح.");
    await load(false);
  });

  const verify = (id: string) => run(`ver-${id}`, async () => {
    const r = await api<{ ok: boolean; message: string }>(`/api/social/accounts/${id}/verify`, { method: "POST" });
    setVerifyMsg((prev) => ({ ...prev, [id]: { ok: r.ok, text: r.message } }));
  });

  const disconnect = (id: string) => run(`del-${id}`, async () => {
    await api(`/api/social/accounts/${id}`, { method: "DELETE" });
    await load(false);
    setMsg("تم فصل القناة.");
  });

  async function saveMetaConfig(e: React.FormEvent) {
    e.preventDefault();
    await run("cfg", async () => {
      const r = await api<{ message: string }>("/api/social/meta/configure", { body: { app_id: appId.trim(), app_secret: appSecret.trim() } });
      setMsg(r.message);
      setAppSecret("");
      await load(false);
    });
  }

  async function connectToken(e: React.FormEvent) {
    e.preventDefault();
    await run("token", async () => {
      const saved = await api<SocialAccount[]>("/api/social/meta/token", { body: { token } });
      setTokenText("");
      setMsg(`تم ربط ${saved.length} قناة بنجاح.`);
      await load(true);
    });
  }

  async function copyVal(val: string, key: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1800);
    } catch {}
  }

  const byPlatform = (p: string) => accounts.find((a) => a.platform === p);
  const currentChannel = CHANNELS.find((c) => c.id === selected) || CHANNELS[0];
  const currentAccount = selected !== "summary" && selected !== "admin" ? byPlatform(selected) : undefined;
  const hasMeta = accounts.some((a) => a.provider === "meta");
  const liveSysCount = integrations.filter((i) => i.mode === "live").length;
  const redirectUri = status?.redirect_uri || "https://seet-api.vercel.app/api/social/meta/callback";
  const igRedirectUri = status?.instagram_redirect_uri || "https://seet-api.vercel.app/api/social/instagram/callback";
  const apiHost = (() => { try { return new URL(redirectUri).host; } catch { return "seet-api.vercel.app"; } })();
  const appHost = typeof window !== "undefined" ? window.location.host : "seet-app-gamma.vercel.app";

  const triggerChannelConnect = (id: ChannelSpec["id"]) => {
    if (id === "instagram") setIgMethodOpen(true);
    else if (id === "facebook" || id === "meta_ads") connectMeta();
  };

  const connectedPct = Math.round((accounts.length / CHANNELS.length) * 100);
  const liveAccountsCount = accounts.filter((a) => a.provider === "meta" || a.provider === "instagram").length;

  return (
    <div className="brands-page">
      {/* Seet Unified Executive Hero (matches /usage & /brands) */}
      <section className="brands-hero">
        <div className="brands-hero-copy">
          <p className="eyebrow">القنوات المتصلة</p>
          <h1>ربط السوشيال ميديا والإعلانات</h1>
          <p className="muted">
            اربط حساباتك مرة واحدة واختار القنوات اللي عايز Seet تنشر وتقيس عليها بكل سهولة.
          </p>
        </div>
        <div className="brands-hero-actions">
          {hasMeta && (
            <button type="button" className="btn sm outline-brand" disabled={!!busy} onClick={openPicker}>
              <RefreshIcon size={14} />
              <span>تغيير الصفحة</span>
            </button>
          )}
          <Link href="/brands" className="btn sm">
            <ArrowRightIcon size={14} />
            <span>البراندات</span>
          </Link>
        </div>
      </section>

      {/* 3 Seet Unified KPI Cards (exact match with /usage) */}
      <div className="brands-stats">
        <div className="brands-stat" style={{ animationDelay: "40ms" }}>
          <div className="brands-stat-ic mint"><ChartIcon size={19} /></div>
          <div style={{ flex: 1 }}>
            <div className="brands-stat-val"><span dir="ltr">{accounts.length} / {CHANNELS.length}</span></div>
            <div className="brands-stat-lbl">القنوات المربوطة حالياً ({connectedPct}٪)</div>
            <div className="usage-bar" aria-hidden="true">
              <i style={{ width: `${Math.max(connectedPct, 4)}%`, background: "linear-gradient(90deg, #38D39F, #65E7BC)" }} />
            </div>
          </div>
        </div>

        <div className="brands-stat" style={{ animationDelay: "90ms" }}>
          <div className="brands-stat-ic lilac"><SparkIcon size={19} /></div>
          <div>
            <div className="brands-stat-val">{liveAccountsCount}</div>
            <div className="brands-stat-lbl">حساب حقيقي متصل بالنشر والتحليلات</div>
          </div>
        </div>

        <div className="brands-stat" style={{ animationDelay: "140ms" }}>
          <div className="brands-stat-ic"><ShieldCheckIcon size={19} /></div>
          <div>
            <div className="brands-stat-val">{status?.meta_configured ? "مفعّل" : "جاهز"}</div>
            <div className="brands-stat-lbl">حالة الربط الرسمي بـ Meta و Instagram</div>
          </div>
        </div>
      </div>

      {/* Metricool-Style Sidebar + Channel Detail Layout */}
      <div className="mc-layout">
        {/* Right Sidebar (RTL) */}
        <aside className="mc-sidebar" aria-label="قائمة المنصات">
        <button
          type="button"
          className={`mc-rail-item ${selected === "summary" ? "on" : ""}`}
          onClick={() => setSelected("summary")}
        >
          <span className="mc-rail-ic summary"><ChartIcon size={16} /></span>
          <span className="mc-rail-label">ملخص القنوات</span>
          <span className="mc-rail-count">{accounts.length}</span>
        </button>

        <div className="mc-rail-divider" />

        {CHANNELS.map((ch) => {
          const acct = byPlatform(ch.id);
          const isActive = selected === ch.id;
          return (
            <button
              key={ch.id}
              type="button"
              className={`mc-rail-item ${isActive ? "on" : ""}`}
              onClick={() => setSelected(ch.id)}
            >
              <span className="mc-rail-ic" style={{ background: ch.color }}>
                <PlatformIcon platform={ch.id} size={15} />
              </span>
              <span className="mc-rail-label">{ch.label}</span>
              {acct ? (
                <span className="mc-rail-dot" style={{ background: acct.provider === "meta" ? "var(--ok)" : "var(--warn)" }} title="متصل" />
              ) : ch.supported ? (
                <span className="mc-rail-plus" aria-hidden="true">+</span>
              ) : (
                <span className="mc-rail-soon">قريباً</span>
              )}
            </button>
          );
        })}

        {isAdmin && (
          <>
            <div className="mc-rail-divider" />
            <button
              type="button"
              className={`mc-rail-item ${selected === "admin" ? "on" : ""}`}
              onClick={() => setSelected("admin")}
            >
              <span className="mc-rail-ic summary"><ShieldCheckIcon size={16} /></span>
              <span className="mc-rail-label">إعدادات الأدمن</span>
            </button>
          </>
        )}
      </aside>

      {/* Main Content Area (exact Metricool layout) */}
      <div className="mc-main">
        {msg && <p className="note" style={{ color: "var(--ok-text)", borderColor: "var(--ok)" }}>{msg}</p>}
        {error && <p className="status err">{error}</p>}

        {/* VIEW 1: Summary of all connected channels */}
        {selected === "summary" && (
          <>
            <div className="mc-banner">
              <div>
                <h2>{accounts.length > 0 ? `عندك ${accounts.length} قنوات مربوطة ونشطة` : "ابدأ بربط أول قناة سوشيال"}</h2>
                <p className="small muted">اختار أي منصة من القائمة الجانبية واضغط «ربط» لتسجيل الدخول في ثوانٍ.</p>
              </div>
              <div className="row" style={{ gap: 8 }}>
                {hasMeta && (
                  <button type="button" className="btn sm outline-brand" disabled={!!busy} onClick={openPicker}>
                    تغيير الصفحة
                  </button>
                )}
                <button type="button" className="btn primary sm" disabled={!!busy} onClick={() => setSelected("instagram")}>
                  ربط قناة جديدة
                </button>
              </div>
            </div>

            <div className="sc-grid">
              {CHANNELS.map((ch) => {
                const a = byPlatform(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`sc-card ${a ? "connected" : ""}`}
                    style={{ textAlign: "start", cursor: "pointer" }}
                    onClick={() => setSelected(ch.id)}
                  >
                    <div className="sc-card-head">
                      <span className="sc-card-ic" style={{ background: ch.color }}>
                        <PlatformIcon platform={ch.id} size={19} />
                      </span>
                      <div className="sc-card-title">
                        <h3>{ch.label}</h3>
                        <p className="small muted">{a ? a.name : ch.supported ? "اضغط للربط" : "قريباً"}</p>
                      </div>
                      <span className={`tag ${a ? "ok" : ""}`}>
                        {a ? "متصل" : ch.supported ? "غير متصل" : "قريباً"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* VIEW 2: Exact Metricool Channel View (Connect Banner + 3 Preview Cards) */}
        {selected !== "summary" && selected !== "admin" && (
          <>
            {currentAccount ? (
              <div className="mc-banner connected">
                <div className="row" style={{ gap: 12, alignItems: "center" }}>
                  <span className="sc-card-ic" style={{ background: currentChannel.color }}>
                    <PlatformIcon platform={currentChannel.id} size={20} />
                  </span>
                  <div>
                    <div className="row" style={{ gap: 8 }}>
                      <h2>{currentAccount.name}</h2>
                      <span className={`tag ${currentAccount.provider === "meta" ? "ok" : "gold"}`}>
                        {currentAccount.provider === "meta" ? "متصل بنجاح" : "تجريبي"}
                      </span>
                    </div>
                    <p className="small muted">جاهز للنشر والجدولة وسحب النتائج من {currentChannel.label}.</p>
                  </div>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn sm" type="button" disabled={!!busy} onClick={() => verify(currentAccount.id)}>
                    <RefreshIcon size={13} />
                    <span>فحص الاتصال</span>
                  </button>
                  {hasMeta && (
                    <button className="btn sm outline-brand" type="button" disabled={!!busy} onClick={openPicker}>
                      تغيير الصفحة
                    </button>
                  )}
                  <button className="btn sm danger" type="button" disabled={!!busy} onClick={() => disconnect(currentAccount.id)}>
                    فصل
                  </button>
                </div>
              </div>
            ) : (
              <div className="mc-banner">
                <div>
                  <h2>{currentChannel.bannerTitle}</h2>
                  <p className="small muted">{currentChannel.bannerDesc}</p>
                </div>
                {currentChannel.supported ? (
                  <button
                    type="button"
                    className="btn primary"
                    disabled={!!busy}
                    onClick={() => triggerChannelConnect(currentChannel.id)}
                  >
                    {busy === "oauth" ? "جاري الفتح..." : currentChannel.ctaLabel}
                  </button>
                ) : (
                  <span className="tag">قريباً</span>
                )}
              </div>
            )}

            {currentAccount && verifyMsg[currentAccount.id] && (
              <p className="small" style={{ color: verifyMsg[currentAccount.id].ok ? "var(--ok-text)" : "var(--bad-text)", display: "flex", alignItems: "center", gap: 6 }}>
                {verifyMsg[currentAccount.id].ok ? <CheckIcon size={14} /> : <AlertIcon size={14} />}
                <span>{verifyMsg[currentAccount.id].text}</span>
              </p>
            )}

            {/* 3 Metricool-style Feature Preview Cards */}
            <div className="mc-feat-grid">
              {currentChannel.features.map((f) => (
                <article key={f.title} className="mc-feat-card">
                  <div className="mc-feat-head">
                    <h3>{f.title}</h3>
                    <span className="mc-feat-ic"><SparkIcon size={15} /></span>
                  </div>
                  <p className="small muted">{f.desc}</p>
                  <div className="mc-feat-preview">
                    <div className="mc-feat-metric">{f.metric}</div>
                    <div className="small muted">{f.metricLabel}</div>
                    <div className="mc-feat-bars" aria-hidden="true">
                      <span style={{ width: "42%" }} />
                      <span style={{ width: "74%" }} />
                      <span style={{ width: "92%" }} />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {/* VIEW 3: Admin-Only Setup (hidden from all regular users) */}
        {selected === "admin" && isAdmin && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <section className="panel">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div>
                  <h3>إعداد تطبيق Meta OAuth</h3>
                  <p className="small muted">مفعّل مرة واحدة على السيرفر لجميع المستخدمين.</p>
                </div>
                <span className={`tag ${status?.meta_configured ? "ok" : "warn"}`}>{status?.meta_configured ? "مفعّل" : "غير مضبوط"}</span>
              </div>
              <div className="card" style={{ gap: 8 }}>
                <b className="small">App Domains</b>
                {[apiHost, ...(appHost !== apiHost ? [appHost] : [])].map((host) => (
                  <div key={host} className="row" style={{ gap: 8, background: "var(--panel2)", padding: "8px 12px", borderRadius: 10 }}>
                    <code dir="ltr" style={{ flex: 1, fontSize: 13 }}>{host}</code>
                    <button type="button" className="btn sm" onClick={() => copyVal(host, host)}>
                      {copiedKey === host ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                      <span>{copiedKey === host ? "اتنسخ" : "نسخ"}</span>
                    </button>
                  </div>
                ))}
                <b className="small" style={{ marginTop: 6 }}>Facebook Redirect URI</b>
                <div className="row" style={{ gap: 8, background: "var(--panel2)", padding: "8px 12px", borderRadius: 10 }}>
                  <code dir="ltr" style={{ flex: 1, fontSize: 13, overflowX: "auto" }}>{redirectUri}</code>
                  <button type="button" className="btn sm" onClick={() => copyVal(redirectUri, "fb-uri")}>
                    {copiedKey === "fb-uri" ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                    <span>{copiedKey === "fb-uri" ? "اتنسخ" : "نسخ"}</span>
                  </button>
                </div>
                <b className="small" style={{ marginTop: 6 }}>Instagram Direct Redirect URI</b>
                <div className="row" style={{ gap: 8, background: "var(--panel2)", padding: "8px 12px", borderRadius: 10 }}>
                  <code dir="ltr" style={{ flex: 1, fontSize: 13, overflowX: "auto" }}>{igRedirectUri}</code>
                  <button type="button" className="btn sm" onClick={() => copyVal(igRedirectUri, "ig-uri")}>
                    {copiedKey === "ig-uri" ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                    <span>{copiedKey === "ig-uri" ? "اتنسخ" : "نسخ"}</span>
                  </button>
                </div>
              </div>
              <form onSubmit={saveMetaConfig} className="grid2">
                <label className="f">Meta App ID<input type="text" dir="ltr" required value={appId} onChange={(e) => setAppId(e.target.value)} /></label>
                <label className="f">Meta App Secret<input type="password" dir="ltr" required value={appSecret} onChange={(e) => setAppSecret(e.target.value)} autoComplete="off" /></label>
                <div><button className="btn primary sm" type="submit" disabled={!!busy}>حفظ وتفعيل</button></div>
              </form>
            </section>

            <section className="panel">
              <h3>ربط بالتوكن المباشر (للأدمن)</h3>
              <form className="row" onSubmit={connectToken}>
                <input type="password" dir="ltr" value={token} onChange={(e) => setTokenText(e.target.value)} placeholder="EAA..." style={{ flex: 1 }} autoComplete="off" />
                <button className="btn primary sm" type="submit" disabled={!!busy || token.trim().length < 20}>ربط</button>
              </form>
            </section>

            <section className="panel">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h3>حالة التكاملات ({liveSysCount}/{integrations.length})</h3>
              </div>
              <div className="grid2">
                {integrations.map((it) => (
                  <div key={it.id} className="card" style={{ gap: 6 }}>
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <b className="small">{it.name}</b>
                      <span className={`tag ${it.mode === "live" ? "ok" : it.mode === "local" ? "gold" : "warn"}`}>
                        {it.mode === "live" ? "متصل" : it.mode === "local" ? "محلي" : "تجريبي"}
                      </span>
                    </div>
                    <p className="small muted">{it.detail}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Metricool-Style Instagram Connection Method Modal */}
      {igMethodOpen && (
        <div className="sc-picker-backdrop" role="dialog" aria-modal="true" aria-label="ربط حساب Instagram" onClick={() => setIgMethodOpen(false)}>
          <div className="sc-picker-modal" style={{ width: "min(100%, 640px)" }} onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <h3>ربط حساب Instagram</h3>
                <p className="small muted">اختار الطريقة اللي تريحك لتوصيل حسابك بـ Seet.</p>
              </div>
              <button type="button" className="brand-del-btn" onClick={() => setIgMethodOpen(false)} aria-label="إغلاق">
                <CloseIcon size={16} />
              </button>
            </div>

            <div className="sc-method-grid">
              <div className="sc-method-card">
                <div className="sc-method-icons">
                  <span className="sc-card-ic" style={{ background: "linear-gradient(135deg,#F58529,#DD2A7B,#8134AF)", width: 38, height: 38 }}>
                    <PlatformIcon platform="instagram" size={18} />
                  </span>
                </div>
                <div>
                  <h3 style={{ fontSize: 16 }}>ربط مباشر عبر Instagram</h3>
                  <p className="small muted" style={{ marginTop: 3 }}>وصول أساسي — من غير الحاجة لصفحة Facebook</p>
                </div>
                <ul className="sc-method-list">
                  <li><CheckIcon size={13} /> نشر البوستات والريلز مباشرة</li>
                  <li><CheckIcon size={13} /> قراءة التحليلات الأساسية</li>
                  <li><CheckIcon size={13} /> تسجيل دخول فوري من Instagram</li>
                </ul>
                <div style={{ marginTop: "auto" }}>
                  <button type="button" className="btn sm outline-brand" style={{ width: "100%" }} disabled={!!busy} onClick={connectInstagramDirect}>
                    {status?.instagram_direct_configured ? "ربط عبر Instagram" : "ربط فوري (عبر Facebook)"}
                  </button>
                </div>
              </div>

              <div className="sc-method-card rec">
                <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                  <div className="sc-method-icons">
                    <span className="sc-card-ic" style={{ background: "#1877F2", width: 34, height: 34 }}>
                      <PlatformIcon platform="facebook" size={16} />
                    </span>
                    <span className="sc-card-ic" style={{ background: "linear-gradient(135deg,#F58529,#DD2A7B,#8134AF)", width: 34, height: 34 }}>
                      <PlatformIcon platform="instagram" size={16} />
                    </span>
                  </div>
                  <span className="sc-method-badge">موصى به</span>
                </div>
                <div>
                  <h3 style={{ fontSize: 16 }}>ربط عبر Facebook</h3>
                  <p className="small muted" style={{ marginTop: 3 }}>وصول كامل لكل مميزات النشر والإعلانات</p>
                </div>
                <ul className="sc-method-list">
                  <li><CheckIcon size={13} /> نشر البوستات والريلز والستوريز</li>
                  <li><CheckIcon size={13} /> ربط Facebook و Ads Manager معاً</li>
                  <li><CheckIcon size={13} /> تحليلات وصول وتفاعل شاملة</li>
                </ul>
                <div style={{ marginTop: "auto" }}>
                  <button type="button" className="btn sm primary" style={{ width: "100%" }} disabled={!!busy} onClick={startIgViaFacebookStep}>
                    ربط عبر Facebook
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Metricool Step 3: Instagram @username prompt before Facebook OAuth */}
      {igUsernameOpen && (
        <div className="sc-picker-backdrop" role="dialog" aria-modal="true" aria-label="ربط حساب Instagram الخاص بك" onClick={() => setIgUsernameOpen(false)}>
          <form className="sc-picker-modal" style={{ width: "min(100%, 460px)" }} onSubmit={submitIgUsernameAndConnect} onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <div className="row" style={{ gap: 10, alignItems: "center" }}>
                <span className="sc-card-ic" style={{ background: "linear-gradient(135deg,#F58529,#DD2A7B,#8134AF)", width: 32, height: 32 }}>
                  <PlatformIcon platform="instagram" size={16} />
                </span>
                <h3 style={{ margin: 0 }}>ربط حساب Instagram الخاص بك</h3>
              </div>
              <button type="button" className="brand-del-btn" onClick={() => setIgUsernameOpen(false)} aria-label="إغلاق">
                <CloseIcon size={16} />
              </button>
            </div>

            <label className="f">
              اسم مستخدم Instagram *
              <input
                type="text"
                dir="ltr"
                required
                autoFocus
                value={igUsernameInput}
                onChange={(e) => setIgUsernameInput(e.target.value)}
                placeholder="@yourbrand"
              />
            </label>

            <div
              className="small"
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                padding: "11px 13px",
                borderRadius: 12,
                background: "var(--brand-soft)",
                border: "1px solid var(--line-strong)",
                color: "var(--fg)",
                lineHeight: 1.6,
              }}
            >
              <AlertIcon size={16} />
              <span>لربط Instagram، تشترط Meta أن يكون الحساب Business أو Creator ومربوطاً بصفحة Facebook.</span>
            </div>

            <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
              <button type="button" className="btn sm" onClick={() => { setIgUsernameOpen(false); setIgMethodOpen(true); }}>رجوع</button>
              <button type="submit" className="btn primary sm" disabled={!!busy || !igUsernameInput.trim()}>
                ربط
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Buffer/Metricool Asset Picker Modal */}
      {pickerOpen && (
        <div className="sc-picker-backdrop" role="dialog" aria-modal="true" aria-label="اختر الصفحات والحسابات" onClick={() => setPickerOpen(false)}>
          <div className="sc-picker-modal" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h3>اختر القنوات اللي عايز تربطها</h3>
                <p className="small muted">اضغط على الصفحة وهيتربط معها حساب Instagram تلقائياً لو مربوط بها.</p>
              </div>
              <button type="button" className="brand-del-btn" onClick={() => setPickerOpen(false)} aria-label="إغلاق">
                <CloseIcon size={16} />
              </button>
            </div>

            {pickerLoading ? (
              <div className="skeleton" style={{ height: 140 }} />
            ) : metaPages.length === 0 ? (
              <div className="empty" style={{ padding: 24 }}>
                <p>مفيش صفحات Facebook ظاهرة في الحساب ده.</p>
                <p className="small muted">اتأكد إنك اخترت صفحتك وإنت بتوافق في نافذة Facebook.</p>
              </div>
            ) : (
              <div className="sc-pick-list">
                {metaPages.map((p) => {
                  const isSel = selPage === p.id;
                  return (
                    <button key={p.id} type="button" className={`sc-pick-item ${isSel ? "selected" : ""}`} onClick={() => setSelPage(p.id)}>
                      <span className="sc-card-ic" style={{ background: "#1877F2", width: 38, height: 38 }}>
                        <PlatformIcon platform="facebook" size={18} />
                      </span>
                      <div style={{ flex: 1, textAlign: "start" }}>
                        <b>{p.name}</b>
                        <p className="small muted">{p.has_instagram ? `مرتبط بإنستجرام: @${p.instagram_username}` : "صفحة Facebook فقط"}</p>
                      </div>
                      <span className={`sc-pick-check ${isSel ? "on" : ""}`}>{isSel && <CheckIcon size={14} />}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {metaAds.length > 0 && (
              <label className="f">
                حساب الإعلانات (Meta Ads Manager)
                <select value={selAd} onChange={(e) => setSelAd(e.target.value)}>
                  {metaAds.map((ad) => (
                    <option key={ad.id} value={ad.id}>{ad.name} ({ad.currency || ad.id})</option>
                  ))}
                </select>
              </label>
            )}

            <div className="row" style={{ justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
              <button type="button" className="btn sm" onClick={() => setPickerOpen(false)}>إلغاء</button>
              <button type="button" className="btn primary sm" disabled={!!busy || !selPage} onClick={confirmSelectedAssets}>
                {busy === "switch-meta" ? "جاري الحفظ..." : "تأكيد الربط"}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
