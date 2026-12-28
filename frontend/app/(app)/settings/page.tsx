"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMe } from "@/components/Shell";
import {
  AlertIcon,
  ArrowRightIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  LinkIcon,
  PlatformIcon,
  RefreshIcon,
  ShieldCheckIcon,
} from "@/components/UiIcons";
import { api } from "@/lib/api";
import { PLATFORMS } from "@/lib/catalog";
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
type TabId = "channels" | "advanced";

const META_RESULT: Record<string, string> = {
  connected: "تم الاتصال بـ Facebook بنجاح. اختر الصفحات اللي عايز تشغّلها.",
  ig_connected: "تم ربط حساب Instagram بنجاح.",
  cancelled: "تم إلغاء الربط.",
  expired: "انتهت مهلة جلسة الربط، اضغط «ربط» وجرّب تاني.",
  error: "Meta رفضت الربط",
};

const CHANNEL_DESC: Record<string, string> = {
  facebook: "نشر وجدولة البوستات والريلز وسحب التفاعل من صفحتك.",
  instagram: "نشر الصور والريلز والستوريز تلقائياً عبر صفحة Facebook المرتبطة.",
  meta_ads: "إنشاء حملات إعلانية موقوفة (PAUSED) وقراءة النتائج والعائد.",
  tiktok: "جدولة الفيديوهات القصيرة ومتابعة المشاهدات.",
  snapchat: "نشر الستوريز والحملات السريعة في مصر والخليج.",
  x: "جدولة التغريدات ومتابعة التريندات اليومية.",
};

const ALL_CARDS = [
  ...PLATFORMS.slice(0, 2),
  { id: "meta_ads", label: "Meta Ads Manager", color: "#8A069C", ab: "ADS" },
  ...PLATFORMS.slice(2),
];

export default function SettingsPage() {
  const me = useMe();
  const isAdmin = Boolean(me?.is_admin);
  const popupRef = useRef<Window | null>(null);

  const [tab, setTab] = useState<TabId>("channels");
  const [status, setStatus] = useState<Status | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [verifyMsg, setVerifyMsg] = useState<Record<string, { ok: boolean; text: string }>>({});

  // Buffer-style Channel Picker modal state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [igMethodOpen, setIgMethodOpen] = useState(false);
  const [metaPages, setMetaPages] = useState<MetaPageOption[]>([]);
  const [metaAds, setMetaAds] = useState<MetaAdOption[]>([]);
  const [selPage, setSelPage] = useState("");
  const [selAd, setSelAd] = useState("");

  // Advanced / Developer settings
  const [appId, setAppId] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [showTokenForm, setShowTokenForm] = useState(false);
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
      setSelPage(curFb?.external_id || res.pages?.[0]?.id || "");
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

  // Handle return from Meta OAuth (both popup & full-page redirect)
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
      // Clean URL params so refresh doesn't re-trigger modal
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
        setMsg("تم تسجيل الدخول عبر Facebook. اختر الصفحات اللي عايز تربطها بـ Seet.");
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
    const popup = window.open(
      url,
      name,
      `width=${w},height=${h},left=${left},top=${top},status=no,toolbar=no,menubar=no`,
    );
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

  // Buffer/Metricool one-click popup OAuth with seamless full-redirect fallback
  async function connectMeta() {
    setError("");
    setMsg("");
    setIgMethodOpen(false);
    if (!status?.meta_configured) {
      if (isAdmin) {
        setTab("advanced");
        setMsg("يلزم إدخال Meta App ID و App Secret مرة واحدة فقط في إعدادات الأدمن.");
      } else {
        setError("ربط Facebook قيد التفعيل حالياً. تواصل مع الدعم أو جرّب لاحقاً.");
      }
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
      // Never dump end users into developer settings — seamlessly fall back to Facebook Login!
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

  const openPicker = async () => {
    setError("");
    setPickerOpen(true);
    await fetchMetaAssets();
  };

  const confirmSelectedAssets = () => run("switch-meta", async () => {
    if (!selPage) return;
    await api("/api/social/meta/select", { body: { page_id: selPage, ad_account_id: selAd } });
    setPickerOpen(false);
    setMsg("تم حفظ وربط الصفحات المختارة بنجاح.");
    await load(false);
  });

  async function saveMetaConfig(e: React.FormEvent) {
    e.preventDefault();
    await run("cfg", async () => {
      const r = await api<{ message: string }>(
        "/api/social/meta/configure",
        { body: { app_id: appId.trim(), app_secret: appSecret.trim() } },
      );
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
      setShowTokenForm(false);
      setMsg(`تم ربط ${saved.length} قناة بنجاح.`);
      await load(true);
      setTab("channels");
    });
  }

  const connectEnvToken = () => run("env-token", async () => {
    const saved = await api<SocialAccount[]>("/api/social/meta/connect-env", { method: "POST" });
    setMsg(`تم ربط ${saved.length} قناة بنجاح.`);
    await load(true);
  });

  const connectMockAll = () => run("all", async () => {
    await api("/api/social/mock/connect-all", { method: "POST" });
    await load(false);
    setMsg("تم تفعيل الحسابات التجريبية للمعاينة.");
  });

  const connectMock = (platform: string) => run(`mock-${platform}`, async () => {
    await api("/api/social/mock/connect", { body: { platform } });
    await load(false);
    setMsg("تم ربط الحساب التجريبي.");
  });

  const disconnect = (id: string) => run(`del-${id}`, async () => {
    await api(`/api/social/accounts/${id}`, { method: "DELETE" });
    await load(false);
    setMsg("تم فصل القناة.");
  });

  const verify = (id: string) => run(`ver-${id}`, async () => {
    const r = await api<{ ok: boolean; message: string }>(`/api/social/accounts/${id}/verify`, { method: "POST" });
    setVerifyMsg((prev) => ({ ...prev, [id]: { ok: r.ok, text: r.message } }));
  });

  async function copyVal(val: string, key: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1800);
    } catch {}
  }

  const byPlatform = (p: string) => accounts.find((a) => a.platform === p);
  const hasMeta = accounts.some((a) => a.provider === "meta");
  const liveSysCount = integrations.filter((i) => i.mode === "live").length;
  const redirectUri = status?.redirect_uri || "https://seet-api.vercel.app/api/social/meta/callback";
  const igRedirectUri = status?.instagram_redirect_uri || "https://seet-api.vercel.app/api/social/instagram/callback";
  const apiHost = (() => { try { return new URL(redirectUri).host; } catch { return "seet-api.vercel.app"; } })();
  const appHost = typeof window !== "undefined" ? window.location.host : "seet-app-gamma.vercel.app";

  return (
    <div className="brands-page">
      {/* Clean Header */}
      <section className="brands-hero">
        <div className="brands-hero-copy">
          <p className="eyebrow">القنوات المتصلة</p>
          <h1>ربط حسابات السوشيال ميديا</h1>
          <p className="muted">
            اربط صفحتك مرة واحدة واختار القنوات اللي عايز Seet تنشر وتقيس عليها — بنفس سهولة Buffer و Metricool.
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

      {/* Connected Channels Strip (Buffer-style top rail) */}
      <div className="sc-connected-strip">
        <span className="small muted" style={{ fontWeight: 600, flex: "none" }}>
          القنوات النشطة ({accounts.length})
        </span>
        {accounts.length === 0 ? (
          <span className="small muted">مفيش قنوات مربوطة لسه — اضغط «ربط عبر Facebook» للبدء في ثوانٍ.</span>
        ) : (
          <div className="sc-connected-list">
            {accounts.map((a) => {
              const pl = ALL_CARDS.find((c) => c.id === a.platform);
              return (
                <div key={a.id} className="sc-connected-chip">
                  <span className="sc-chip-dot" style={{ background: a.provider === "meta" ? "var(--ok)" : "var(--warn)" }} />
                  <span className="sc-chip-ic" style={{ background: pl?.color || "var(--brand)" }}>
                    <PlatformIcon platform={a.platform} size={12} />
                  </span>
                  <span className="sc-chip-name">{a.name || pl?.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Minimal Tab Navigation (Developer tab visible to admins ONLY) */}
      {isAdmin && (
        <nav className="tabs app-tabs" aria-label="أقسام الربط">
          <button type="button" className={`tab ${tab === "channels" ? "on" : ""}`} onClick={() => setTab("channels")}>
            <LinkIcon size={14} />
            <span>القنوات ({accounts.length}/{ALL_CARDS.length})</span>
          </button>
          <button type="button" className={`tab ${tab === "advanced" ? "on" : ""}`} onClick={() => setTab("advanced")}>
            <ShieldCheckIcon size={14} />
            <span>إعدادات الربط والنظام (أدمن)</span>
          </button>
        </nav>
      )}

      {msg && <p className="note" style={{ color: "var(--ok-text)", borderColor: "var(--ok)" }}>{msg}</p>}
      {error && <p className="status err">{error}</p>}

      {/* TAB 1: Clean Buffer × Metricool Channel Directory */}
      {tab === "channels" && (
        <>
          <section className="panel agent sc-connect-bar">
            <div className="sc-connect-info">
              <div className="sc-connect-badges">
                <span className="sc-badge-ic" style={{ background: "#1877F2" }}><PlatformIcon platform="facebook" size={16} /></span>
                <span className="sc-badge-ic" style={{ background: "linear-gradient(135deg,#F58529,#DD2A7B,#8134AF)" }}><PlatformIcon platform="instagram" size={16} /></span>
                <span className="sc-badge-ic" style={{ background: "#8A069C" }}><PlatformIcon platform="meta_ads" size={16} /></span>
              </div>
              <div>
                <h2>اربط Facebook و Instagram و Ads Manager في خطوة واحدة</h2>
                <p className="small muted">
                  هتفتح نافذة تسجيل دخول Facebook الرسمية — تختار صفحتك ونربط لك Instagram وحساب الإعلانات تلقائياً.
                </p>
              </div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn primary" type="button" disabled={!!busy} onClick={connectMeta}>
                <PlatformIcon platform="facebook" size={16} />
                <span>{busy === "oauth" ? "جاري الفتح..." : hasMeta ? "إعادة الربط / إضافة صفحة" : "ربط عبر Facebook"}</span>
              </button>
              {status?.has_env_token && !hasMeta && (
                <button className="btn outline-brand" type="button" disabled={!!busy} onClick={connectEnvToken}>
                  {busy === "env-token" ? "جاري الربط..." : "ربط فوري"}
                </button>
              )}
              {!status?.live && (
                <button className="btn sm" type="button" disabled={!!busy} onClick={connectMockAll}>
                  {busy === "all" ? "..." : "وضع تجريبي"}
                </button>
              )}
            </div>
          </section>

          <section className="sc-grid">
            {ALL_CARDS.map((pl) => {
              const a = byPlatform(pl.id);
              const isMeta = pl.id === "facebook" || pl.id === "instagram" || pl.id === "meta_ads";
              const canMock = status && !status.live;
              const v = a ? verifyMsg[a.id] : null;
              return (
                <article key={pl.id} className={`sc-card ${a ? "connected" : ""}`}>
                  <div className="sc-card-head">
                    <span className="sc-card-ic" style={{ background: pl.color }}>
                      <PlatformIcon platform={pl.id} size={20} />
                    </span>
                    <div className="sc-card-title">
                      <h3>{pl.label}</h3>
                      <p className="small muted">{a ? a.name : isMeta ? "غير متصل" : "قريباً"}</p>
                    </div>
                    {a ? (
                      <span className={`tag ${a.provider === "meta" ? "ok" : "gold"}`}>
                        {a.provider === "meta" ? "متصل" : "تجريبي"}
                      </span>
                    ) : isMeta ? (
                      <span className="tag">جاهز</span>
                    ) : (
                      <span className="tag">قريباً</span>
                    )}
                  </div>

                  <p className="small muted sc-card-desc">{CHANNEL_DESC[pl.id]}</p>

                  {v && (
                    <p className="small" style={{ color: v.ok ? "var(--ok-text)" : "var(--bad-text)", display: "flex", alignItems: "center", gap: 6 }}>
                      {v.ok ? <CheckIcon size={14} /> : <AlertIcon size={14} />}
                      <span>{v.text}</span>
                    </p>
                  )}

                  <div className="sc-card-foot">
                    {a ? (
                      <>
                        <button className="btn sm" type="button" disabled={!!busy} onClick={() => verify(a.id)}>
                          <RefreshIcon size={13} />
                          <span>فحص</span>
                        </button>
                        <button className="btn sm danger" type="button" disabled={!!busy} onClick={() => disconnect(a.id)}>
                          فصل
                        </button>
                      </>
                    ) : isMeta ? (
                      <>
                        <button
                          className="btn sm primary"
                          type="button"
                          disabled={!!busy}
                          onClick={() => (pl.id === "instagram" ? setIgMethodOpen(true) : connectMeta())}
                          style={{ flex: 1 }}
                        >
                          ربط الآن
                        </button>
                        {canMock && (
                          <button className="btn sm" type="button" disabled={!!busy} onClick={() => connectMock(pl.id)}>
                            تجريبي
                          </button>
                        )}
                      </>
                    ) : canMock ? (
                      <button className="btn sm" type="button" disabled={!!busy} onClick={() => connectMock(pl.id)} style={{ flex: 1 }}>
                        تفعيل تجريبي
                      </button>
                    ) : (
                      <span className="small muted">متاح قريباً</span>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        </>
      )}

      {/* TAB 2: Admin-Only Developer / OAuth Setup (completely hidden from normal users) */}
      {tab === "advanced" && isAdmin && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="panel">
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h3>الربط السريع بالتوكن المباشر</h3>
                <p className="small muted">مناسب للحالات اللي فيها قيود على تسجيل الدخول أو أثناء التجربة في Development Mode. التوكن بيتشفّر بـ Fernet.</p>
              </div>
              <button type="button" className="btn sm outline-brand" onClick={() => setShowTokenForm((v) => !v)}>
                {showTokenForm ? "إخفاء" : "إدخال توكن"}
              </button>
            </div>
            {showTokenForm && (
              <form className="row" onSubmit={connectToken} style={{ marginTop: 6 }}>
                <input
                  type="password"
                  dir="ltr"
                  value={token}
                  onChange={(e) => setTokenText(e.target.value)}
                  placeholder="EAA..."
                  style={{ flex: 1 }}
                  aria-label="توكن Meta"
                  autoComplete="off"
                />
                <button className="btn primary sm" type="submit" disabled={!!busy || token.trim().length < 20}>
                  {busy === "token" ? "جاري الربط..." : "ربط"}
                </button>
              </form>
            )}
          </section>

          <section className="panel">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <h3>إعداد تطبيق Meta OAuth</h3>
                <p className="small muted">أضف الدومينات ورابط الـ Redirect في Meta for Developers مرة واحدة فقط.</p>
              </div>
              <span className={`tag ${status?.meta_configured ? "ok" : "warn"}`}>
                {status?.meta_configured ? "مفعّل" : "غير مضبوط"}
              </span>
            </div>

            <div className="card" style={{ gap: 8 }}>
              <b className="small">App Domains (Settings → Basic)</b>
              {[
                { key: "api", val: apiHost },
                ...(appHost !== apiHost ? [{ key: "app", val: appHost }] : []),
              ].map((item) => (
                <div key={item.key} className="row" style={{ gap: 8, background: "var(--panel2)", padding: "8px 12px", borderRadius: 10, border: "1px solid var(--line)" }}>
                  <code dir="ltr" style={{ flex: 1, fontSize: 13 }}>{item.val}</code>
                  <button type="button" className="btn sm" onClick={() => copyVal(item.val, item.key)}>
                    {copiedKey === item.key ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                    <span>{copiedKey === item.key ? "اتنسخ" : "نسخ"}</span>
                  </button>
                </div>
              ))}
            </div>

            <div className="card" style={{ gap: 8 }}>
              <b className="small">Valid OAuth Redirect URIs (Facebook Login → Settings)</b>
              <div className="row" style={{ gap: 8, background: "var(--panel2)", padding: "8px 12px", borderRadius: 10, border: "1px solid var(--line)" }}>
                <code dir="ltr" style={{ flex: 1, fontSize: 13, overflowX: "auto" }}>{redirectUri}</code>
                <button type="button" className="btn sm" onClick={() => copyVal(redirectUri, "uri")}>
                  {copiedKey === "uri" ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                  <span>{copiedKey === "uri" ? "اتنسخ" : "نسخ"}</span>
                </button>
              </div>
            </div>

            <form onSubmit={saveMetaConfig} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="grid2">
                <label className="f">
                  Meta App ID
                  <input type="text" dir="ltr" required value={appId} onChange={(e) => setAppId(e.target.value)} placeholder="123456789012345" />
                </label>
                <label className="f">
                  Meta App Secret
                  <input type="password" dir="ltr" required value={appSecret} onChange={(e) => setAppSecret(e.target.value)} placeholder="••••••••••••••" autoComplete="off" />
                </label>
              </div>
              <div className="row">
                <button className="btn primary sm" type="submit" disabled={!!busy || appId.trim().length < 6 || appSecret.trim().length < 12}>
                  {busy === "cfg" ? "جاري الحفظ..." : "حفظ وتفعيل"}
                </button>
              </div>
            </form>
          </section>

          <section className="panel">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <h3>إعداد الربط المباشر بـ Instagram (اختياري)</h3>
                <p className="small muted">عشان زرار «ربط عبر Instagram» يفتح نافذة تسجيل دخول instagram.com مباشرة من غير صفحة Facebook.</p>
              </div>
              <span className={`tag ${status?.instagram_direct_configured ? "ok" : "warn"}`}>
                {status?.instagram_direct_configured ? "مفعّل" : "غير مضبوط"}
              </span>
            </div>
            <div className="card" style={{ gap: 8 }}>
              <b className="small">Valid OAuth Redirect URI (Meta → Instagram → API setup with Instagram login)</b>
              <div className="row" style={{ gap: 8, background: "var(--panel2)", padding: "8px 12px", borderRadius: 10, border: "1px solid var(--line)" }}>
                <code dir="ltr" style={{ flex: 1, fontSize: 13, overflowX: "auto" }}>{igRedirectUri}</code>
                <button type="button" className="btn sm" onClick={() => copyVal(igRedirectUri, "ig-uri")}>
                  {copiedKey === "ig-uri" ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                  <span>{copiedKey === "ig-uri" ? "اتنسخ" : "نسخ"}</span>
                </button>
              </div>
              <p className="small muted" style={{ marginTop: 4 }}>
                أضف <code dir="ltr">INSTAGRAM_APP_ID</code> و <code dir="ltr">INSTAGRAM_APP_SECRET</code> في Vercel لـ <code dir="ltr">seet-api</code> ثم اعمل Redeploy.
              </p>
            </div>
          </section>

          <section className="panel">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <h3>حالة التكاملات الخارجية</h3>
                <p className="small muted">متابعة حالة الخدمات المتصلة على السيرفر.</p>
              </div>
              <span className="tag ok">{liveSysCount} / {integrations.length} مفعّل</span>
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
                  <button
                    type="button"
                    className="btn sm outline-brand"
                    style={{ width: "100%" }}
                    disabled={!!busy}
                    onClick={connectInstagramDirect}
                  >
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
                  <button
                    type="button"
                    className="btn sm primary"
                    style={{ width: "100%" }}
                    disabled={!!busy}
                    onClick={connectMeta}
                  >
                    ربط عبر Facebook
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Buffer-Style Asset Picker Modal */}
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
                  const selected = selPage === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`sc-pick-item ${selected ? "selected" : ""}`}
                      onClick={() => setSelPage(p.id)}
                    >
                      <span className="sc-card-ic" style={{ background: "#1877F2", width: 38, height: 38 }}>
                        <PlatformIcon platform="facebook" size={18} />
                      </span>
                      <div style={{ flex: 1, textAlign: "start" }}>
                        <b>{p.name}</b>
                        <p className="small muted">
                          {p.has_instagram ? `مرتبط بإنستجرام: @${p.instagram_username}` : "صفحة Facebook فقط"}
                        </p>
                      </div>
                      <span className={`sc-pick-check ${selected ? "on" : ""}`}>
                        {selected && <CheckIcon size={14} />}
                      </span>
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
              <button
                type="button"
                className="btn primary sm"
                disabled={!!busy || !selPage}
                onClick={confirmSelectedAssets}
              >
                {busy === "switch-meta" ? "جاري الحفظ..." : "تأكيد الربط"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
