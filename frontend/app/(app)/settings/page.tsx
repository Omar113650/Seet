"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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
  SparkIcon,
} from "@/components/UiIcons";
import { api } from "@/lib/api";
import { PLATFORMS } from "@/lib/catalog";
import type { SocialAccount } from "@/lib/types";

type Status = {
  live: boolean;
  meta_configured: boolean;
  has_env_token?: boolean;
  redirect_uri?: string;
  platforms: string[];
  live_platforms: string[];
};
type IntegrationItem = { id: string; name: string; mode: string; provider: string; detail: string; env_keys: string[] };
type MetaPageOption = { id: string; name: string; has_instagram: boolean; instagram_username: string };
type MetaAdOption = { id: string; name: string; currency: string };
type TabId = "accounts" | "meta-setup" | "system";

const META_RESULT: Record<string, string> = {
  connected: "اتربطت صفحتك على Facebook وحساب Instagram بنجاح.",
  cancelled: "تم إلغاء الربط.",
  expired: "رابط الربط انتهى، اضغط ربط وجرّب تاني.",
  error: "Meta رفضت الربط",
};

const PLATFORM_META: Record<string, { emoji: string; desc: string }> = {
  instagram: { emoji: "📸", desc: "نشر بوستات وريلز وستوريز وجلب التفاعل تلقائياً" },
  facebook: { emoji: "📘", desc: "نشر وجدولة على صفحتك وقراءة الإعجابات والتعليقات" },
  meta_ads: { emoji: "🎯", desc: "إنشاء حملات موقوفة (PAUSED) ومتابعة الأداء والعائد" },
  tiktok: { emoji: "🎵", desc: "نشر الريلز القصيرة ومزامنة المشاهدات" },
  snapchat: { emoji: "👻", desc: "ستوريز وحملات سريعة لجمهور الخليج ومصر" },
  x: { emoji: "𝕏", desc: "تغريدات سريعة ومتابعة التريندات اليومية" },
};

const ALL_CARDS = [
  ...PLATFORMS.slice(0, 2),
  { id: "meta_ads", label: "Meta Ads Manager", color: "#8A069C", ab: "ADS" },
  ...PLATFORMS.slice(2),
];

export default function SettingsPage() {
  const [tab, setTab] = useState<TabId>("accounts");
  const [status, setStatus] = useState<Status | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationItem[]>([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [verifyMsg, setVerifyMsg] = useState<Record<string, { ok: boolean; text: string }>>({});

  // Meta OAuth App Setup form
  const [appId, setAppId] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  // Quick Token Connect toggle right inside Tab 1 (works immediately even before Meta App Domains!)
  const [showQuickToken, setShowQuickToken] = useState(false);
  const [token, setTokenText] = useState("");

  // Multi-page & Ad Account selector when connected via Meta
  const [metaPages, setMetaPages] = useState<MetaPageOption[]>([]);
  const [metaAds, setMetaAds] = useState<MetaAdOption[]>([]);
  const [selPage, setSelPage] = useState("");
  const [selAd, setSelAd] = useState("");

  const load = useCallback(async () => {
    const [s, a, ints] = await Promise.all([
      api<Status>("/api/social/status"),
      api<SocialAccount[]>("/api/social/accounts"),
      api<{ items: IntegrationItem[] }>("/api/integrations/status").catch(() => ({ items: [] })),
    ]);
    setStatus(s);
    setAccounts(a);
    setIntegrations(ints.items || []);
    if (a.some((x) => x.provider === "meta")) {
      api<{ connected: boolean; pages: MetaPageOption[]; ad_accounts: MetaAdOption[] }>("/api/social/meta/assets")
        .then((res) => {
          setMetaPages(res.pages || []);
          setMetaAds(res.ad_accounts || []);
          const curFb = a.find((x) => x.provider === "meta" && x.platform === "facebook");
          const curAd = a.find((x) => x.provider === "meta" && x.platform === "meta_ads");
          setSelPage(curFb?.external_id || res.pages?.[0]?.id || "");
          setSelAd(curAd?.external_id || res.ad_accounts?.[0]?.id || "");
        })
        .catch(() => {});
    } else {
      setMetaPages([]);
      setMetaAds([]);
    }
  }, []);

  const switchMetaAssets = () => run("switch-meta", async () => {
    if (!selPage) return;
    await api("/api/social/meta/select", { body: { page_id: selPage, ad_account_id: selAd } });
    setMsg("✅ تم تحديث الصفحة وحساب الإعلانات المربوطين بنجاح.");
    await load();
  });

  useEffect(() => {
    load().catch((e) => setError(e.message));
    const q = new URLSearchParams(window.location.search);
    const r = q.get("meta");
    if (r) setMsg(`${META_RESULT[r] || r}${q.get("reason") ? `: ${q.get("reason")}` : ""}`);
  }, [load]);

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label); setError(""); setMsg("");
    try { await fn(); } catch (e: any) { setError(e.message || "حدث خطأ غير متوقع"); } finally { setBusy(""); }
  }

  async function connectMeta() {
    setError("");
    if (!status?.meta_configured) {
      setTab("meta-setup");
      setMsg("أدخل App ID و App Secret مرة واحدة بس، وبعدها زر الربط بـ Facebook يفتح حسابك وصفحاتك تلقائياً بدون أي توكن.");
      return;
    }
    try {
      const r = await api<{ url: string }>("/api/social/meta/login-url");
      window.location.href = r.url;
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function saveMetaConfig(e: React.FormEvent) {
    e.preventDefault();
    await run("cfg", async () => {
      const r = await api<{ message: string; live: boolean; meta_configured: boolean; redirect_uri: string }>(
        "/api/social/meta/configure",
        { body: { app_id: appId.trim(), app_secret: appSecret.trim() } },
      );
      setMsg(r.message);
      setAppSecret("");
      await load();
      setTab("accounts");
    });
  }

  async function connectToken(e: React.FormEvent) {
    e.preventDefault();
    await run("token", async () => {
      const saved = await api<SocialAccount[]>("/api/social/meta/token", { body: { token } });
      const labels = saved.map((a) => `${a.platform === "instagram" ? "📸 Instagram" : a.platform === "meta_ads" ? "🎯 Meta Ads" : "📘 Facebook"} (${a.name})`);
      setMsg(`✅ تم الربط الحقيقي بنجاح: ${labels.join(" · ")}`);
      setTokenText("");
      setShowQuickToken(false);
      await load();
      setTab("accounts");
    });
  }

  const connectEnvToken = () => run("env-token", async () => {
    const saved = await api<SocialAccount[]>("/api/social/meta/connect-env", { method: "POST" });
    const labels = saved.map((a) => `${a.platform === "instagram" ? "📸 Instagram" : a.platform === "meta_ads" ? "🎯 Meta Ads" : "📘 Facebook"} (${a.name})`);
    setMsg(`✅ تم الربط الفوري بنجاح: ${labels.join(" · ")}`);
    await load();
  });

  const connectMockAll = () => run("all", async () => {
    await api("/api/social/mock/connect-all", { method: "POST" });
    await load();
    setMsg("✅ اتربطت حسابات Facebook و Instagram و Meta Ads التجريبية!");
  });

  const connectMock = (platform: string) => run(`mock-${platform}`, async () => {
    await api("/api/social/mock/connect", { body: { platform } });
    await load();
    setMsg("✅ تم ربط الحساب التجريبي.");
  });

  const disconnect = (id: string) => run(`del-${id}`, async () => {
    await api(`/api/social/accounts/${id}`, { method: "DELETE" });
    await load();
    setMsg("تم فصل الحساب.");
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
  const liveCount = accounts.filter((a) => a.provider === "meta").length;
  const liveSysCount = integrations.filter((i) => i.mode === "live").length;
  const redirectUri = status?.redirect_uri || "https://seet-api.vercel.app/api/social/meta/callback";
  const apiHost = (() => { try { return new URL(redirectUri).host; } catch { return "seet-api.vercel.app"; } })();
  const appHost = typeof window !== "undefined" ? window.location.host : "seet-app-gamma.vercel.app";

  return (
    <div className="brands-page">
      {/* Executive Header */}
      <section className="brands-hero">
        <div className="brands-hero-copy">
          <p className="eyebrow">🔗 الحسابات والربط · <bdi>Seet Connect</bdi></p>
          <h1>ربط السوشيال ميديا والإعلانات</h1>
          <p className="muted">
            اربط صفحتك على Facebook وحساب Instagram و Meta Ads Manager للنشر التلقائي وسحب النتائج الحقيقية.
          </p>
        </div>
        <div className="brands-hero-actions">
          <Link href="/brands" className="btn sm">
            <ArrowRightIcon size={14} />
            <span>البراندات</span>
          </Link>
        </div>
      </section>

      {/* Quick KPI Strip */}
      <div className="brands-stats">
        <div className="brands-stat" style={{ animationDelay: "40ms" }}>
          <div className="brands-stat-ic"><LinkIcon size={19} /></div>
          <div>
            <div className="brands-stat-val"><span dir="ltr">{accounts.length} / {ALL_CARDS.length}</span></div>
            <div className="brands-stat-lbl">🔗 المنصات المربوطة حالياً</div>
          </div>
        </div>
        <div className="brands-stat" style={{ animationDelay: "90ms" }}>
          <div className="brands-stat-ic mint"><ShieldCheckIcon size={19} /></div>
          <div>
            <div className="brands-stat-val">{status?.meta_configured ? "مفعّل ✓" : "محتاج إعداد"}</div>
            <div className="brands-stat-lbl">📘 حالة تطبيق Meta OAuth</div>
          </div>
        </div>
        <div className="brands-stat" style={{ animationDelay: "140ms" }}>
          <div className="brands-stat-ic lilac"><SparkIcon size={19} /></div>
          <div>
            <div className="brands-stat-val"><span dir="ltr">{liveSysCount} / {integrations.length || 8}</span></div>
            <div className="brands-stat-lbl">⚡ خدمات الذكاء والربط الحية</div>
          </div>
        </div>
      </div>

      {/* Clean 3-Tab Navigation */}
      <nav className="tabs" aria-label="أقسام الربط">
        <button type="button" className={`tab ${tab === "accounts" ? "on" : ""}`} onClick={() => setTab("accounts")}>
          <LinkIcon size={14} />
          <span>🔗 الحسابات ({accounts.length})</span>
        </button>
        <button type="button" className={`tab ${tab === "meta-setup" ? "on" : ""}`} onClick={() => setTab("meta-setup")}>
          <ShieldCheckIcon size={14} />
          <span>⚙️ إعداد ربط Facebook {status?.meta_configured ? "✓" : ""}</span>
        </button>
        <button type="button" className={`tab ${tab === "system" ? "on" : ""}`} onClick={() => setTab("system")}>
          <RefreshIcon size={14} />
          <span>📡 حالة النظام ({liveSysCount}/{integrations.length || 8})</span>
        </button>
      </nav>

      {msg && <p className="note" style={{ color: "var(--ok-text)", borderColor: "var(--ok)" }}>{msg}</p>}
      {error && <p className="status err">{error}</p>}

      {/* TAB 1: Clean User-Facing Accounts Hub */}
      {tab === "accounts" && (
        <>
          <section className="panel agent connect-hero">
            <div className="row" style={{ justifyContent: "space-between", alignItems: "center", gap: 18 }}>
              <div style={{ maxWidth: 620 }}>
                <div className="row" style={{ gap: 8, marginBottom: 8 }}>
                  <span className={`tag ${status?.meta_configured ? "ok" : "gold"}`}>
                    {status?.meta_configured ? "🟢 ربط رسمي مفعّل" : "⚙️ OAuth جاهز للتفعيل"}
                  </span>
                  {liveCount > 0 && <span className="tag ok">✅ {liveCount} حساب حقيقي متصل</span>}
                </div>
                <h2 style={{ fontSize: 22 }}>🚀 اربط صفحات Facebook و Instagram بضغطة واحدة</h2>
                <p className="small muted" style={{ marginTop: 6 }}>
                  {status?.meta_configured
                    ? "اضغط «اربط بحساب Facebook» لتسجيل الدخول الرسمي، أو استخدم «ربط سريع بالتوكن» للربط الفوري فوراً."
                    : "فعّل تطبيق Meta مرة واحدة بس من تبويب «إعداد ربط Facebook»، أو اربط فوراً بالتوكن."}
                </p>
              </div>
              <div className="row" style={{ gap: 10 }}>
                <button className="btn primary lg btn-sheen" type="button" disabled={!!busy} onClick={connectMeta}>
                  <PlatformIcon platform="facebook" size={16} />
                  <span>{status?.meta_configured ? "اربط بحساب Facebook الآن" : "تفعيل الربط الرسمي بـ Facebook"}</span>
                </button>
                {status?.has_env_token && (
                  <button className="btn outline-brand" type="button" disabled={!!busy} onClick={connectEnvToken}>
                    <span>{busy === "env-token" ? "جاري الربط..." : "⚡ ربط فوري بالتوكن المحفوظ"}</span>
                  </button>
                )}
                <button
                  className="btn sm"
                  type="button"
                  disabled={!!busy}
                  onClick={() => setShowQuickToken(!showQuickToken)}
                >
                  <span>🔑 ربط بتوكن آخر</span>
                </button>
                {!status?.live && (
                  <button className="btn sm" type="button" disabled={!!busy} onClick={connectMockAll}>
                    {busy === "all" ? "جاري الربط..." : "تجربة بربط تجريبي"}
                  </button>
                )}
              </div>
            </div>

            {showQuickToken && (
              <form className="connect-token-box" onSubmit={connectToken}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <b className="small">🔐 ربط فوري بتوكن Meta (مشفّر بـ Fernet — بيجيب صفحتك و Instagram و Meta Ads تلقائياً)</b>
                  <button type="button" className="brand-del-btn" onClick={() => setShowQuickToken(false)} aria-label="إغلاق">
                    <CloseIcon size={14} />
                  </button>
                </div>
                <div className="row" style={{ gap: 10 }}>
                  <input
                    type="password"
                    dir="ltr"
                    value={token}
                    onChange={(e) => setTokenText(e.target.value)}
                    placeholder="الصق توكن Meta هنا (EAA...)"
                    style={{ flex: 1 }}
                    aria-label="توكن Meta"
                    autoComplete="off"
                  />
                  <button className="btn primary" type="submit" disabled={!!busy || token.trim().length < 20}>
                    {busy === "token" ? "جاري الربط..." : "ربط الصفحة الآن ✓"}
                  </button>
                </div>
              </form>
            )}
          </section>

          {(metaPages.length > 1 || metaAds.length > 1) && (
            <section className="panel">
              <div>
                <p className="eyebrow">🎛️ اختيار الأصول المربوطة · Meta Assets</p>
                <h3>اختر الصفحة وحساب الإعلانات النشطين</h3>
                <p className="small muted">حساب Facebook بتاعك عنده أكتر من صفحة أو حساب إعلانات — حدد اللي عايز Seet تنشر وتقيس عليه.</p>
              </div>
              <div className="grid2">
                {metaPages.length > 0 && (
                  <label className="f">📘 صفحة Facebook (+ Instagram المرتبط بها)
                    <select value={selPage} onChange={(e) => setSelPage(e.target.value)}>
                      {metaPages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}{p.has_instagram ? ` · IG: @${p.instagram_username}` : " (بدون Instagram مرتبط)"}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {metaAds.length > 0 && (
                  <label className="f">🎯 حساب الإعلانات (Meta Ads)
                    <select value={selAd} onChange={(e) => setSelAd(e.target.value)}>
                      {metaAds.map((ad) => (
                        <option key={ad.id} value={ad.id}>{ad.name} ({ad.currency || ad.id})</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <div className="row">
                <button className="btn primary sm" type="button" disabled={!!busy || !selPage} onClick={switchMetaAssets}>
                  {busy === "switch-meta" ? "جاري التحديث..." : "حفظ الصفحة المختارة"}
                </button>
              </div>
            </section>
          )}

          <section className="panel">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <h3>🌐 المنصات والحسابات</h3>
                <p className="small muted">النشر المباشر والإعلانات شغّالين بالكامل على Facebook و Instagram و Meta Ads Manager.</p>
              </div>
              <span className="tag gold">{accounts.length} من {ALL_CARDS.length} متصلة</span>
            </div>
            <div className="grid3">
              {ALL_CARDS.map((pl) => {
                const a = byPlatform(pl.id);
                const metaInfo = PLATFORM_META[pl.id] || { emoji: "🔗", desc: "" };
                const canMock = status && !status.live;
                const isMetaPlatform = pl.id === "facebook" || pl.id === "instagram" || pl.id === "meta_ads";
                const v = a ? verifyMsg[a.id] : null;
                return (
                  <div key={pl.id} className={`acct connect-card ${a ? "connected" : ""}`}>
                    <div className="row" style={{ flexWrap: "nowrap", gap: 11 }}>
                      <span className="ic" style={{ background: pl.color }}>
                        <PlatformIcon platform={pl.id} size={18} />
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <b style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <span>{metaInfo.emoji}</span>
                          <span>{pl.label}</span>
                        </b>
                        <p className="small muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {a ? a.name : "مش متصل بعد"}
                        </p>
                      </div>
                      {a ? (
                        <span className={`tag ${a.provider === "meta" ? "ok" : "gold"}`}>
                          {a.provider === "meta" ? "متصل ✓" : "تجريبي"}
                        </span>
                      ) : isMetaPlatform ? (
                        <span className="tag">جاهز للربط</span>
                      ) : (
                        <span className="tag">قريباً</span>
                      )}
                    </div>

                    <p className="small muted" style={{ fontSize: 12.5, lineHeight: 1.6 }}>
                      {metaInfo.desc}
                    </p>

                    {v && (
                      <p className="small" style={{ color: v.ok ? "var(--ok-text)" : "var(--bad-text)", display: "flex", alignItems: "center", gap: 6 }}>
                        {v.ok ? <CheckIcon size={14} /> : <AlertIcon size={14} />}
                        <span>{v.text}</span>
                      </p>
                    )}

                    <div className="row" style={{ justifyContent: "flex-end", gap: 6, marginTop: "auto", paddingTop: 6, borderTop: "1px solid var(--line)" }}>
                      {a ? (
                        <>
                          <button className="btn sm outline-brand" type="button" disabled={!!busy} onClick={() => verify(a.id)}>
                            <RefreshIcon size={13} />
                            <span>فحص الاتصال</span>
                          </button>
                          <button className="btn sm danger" type="button" disabled={!!busy} onClick={() => disconnect(a.id)}>
                            فصل
                          </button>
                        </>
                      ) : isMetaPlatform ? (
                        <>
                          <button className="btn sm primary" type="button" disabled={!!busy} onClick={connectMeta}>
                            🔗 اربط
                          </button>
                          <button className="btn sm" type="button" disabled={!!busy} onClick={() => setShowQuickToken(true)}>
                            ⚡ بالتوكن
                          </button>
                          {canMock && (
                            <button className="btn sm" type="button" disabled={!!busy} onClick={() => connectMock(pl.id)}>
                              تجريبي
                            </button>
                          )}
                        </>
                      ) : canMock ? (
                        <button className="btn sm" type="button" disabled={!!busy} onClick={() => connectMock(pl.id)}>
                          تجريبي
                        </button>
                      ) : (
                        <span className="small muted">🔜 قريباً في التحديث القادم</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* TAB 2: One-Time Meta App OAuth Setup (Solves "Can't load URL / App Domains") */}
      {tab === "meta-setup" && (
        <section className="panel" style={{ maxWidth: 820 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <h2>⚙️ تفعيل تسجيل الدخول الرسمي بـ Facebook (OAuth)</h2>
              <p className="small muted" style={{ marginTop: 4 }}>
                لو ظهرت رسالة <b>«Can&apos;t load URL: The domain isn&apos;t included in the app&apos;s domains»</b> — أضف الدومينين ورابط الـ Redirect دول في تطبيق Meta مرة واحدة بس.
              </p>
            </div>
            <span className={`tag ${status?.meta_configured ? "ok" : "warn"}`}>
              {status?.meta_configured ? "مفعّل ✓" : "غير مضبوط"}
            </span>
          </div>

          <div className="card" style={{ gap: 10 }}>
            <b className="small">1️⃣ في Meta for Developers → Settings → Basic → App Domains (انسخ واضيف الدومينين):</b>
            <div className="row" style={{ gap: 8, background: "var(--panel2)", padding: "9px 12px", borderRadius: 12, border: "1px solid var(--line)" }}>
              <code dir="ltr" style={{ flex: 1, fontSize: 13 }}>{apiHost}</code>
              <button type="button" className="btn sm" onClick={() => copyVal(apiHost, "api")}>
                {copiedKey === "api" ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                <span>{copiedKey === "api" ? "اتنسخ ✓" : "نسخ"}</span>
              </button>
            </div>
            {appHost !== apiHost && (
              <div className="row" style={{ gap: 8, background: "var(--panel2)", padding: "9px 12px", borderRadius: 12, border: "1px solid var(--line)" }}>
                <code dir="ltr" style={{ flex: 1, fontSize: 13 }}>{appHost}</code>
                <button type="button" className="btn sm" onClick={() => copyVal(appHost, "app")}>
                  {copiedKey === "app" ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                  <span>{copiedKey === "app" ? "اتنسخ ✓" : "نسخ"}</span>
                </button>
              </div>
            )}
          </div>

          <div className="card" style={{ gap: 10 }}>
            <b className="small">2️⃣ في Facebook Login → Settings → Valid OAuth Redirect URIs:</b>
            <div className="row" style={{ gap: 8, background: "var(--panel2)", padding: "9px 12px", borderRadius: 12, border: "1px solid var(--line)" }}>
              <code dir="ltr" style={{ flex: 1, fontSize: 13, overflowX: "auto" }}>{redirectUri}</code>
              <button type="button" className="btn sm" onClick={() => copyVal(redirectUri, "uri")}>
                {copiedKey === "uri" ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                <span>{copiedKey === "uri" ? "اتنسخ ✓" : "نسخ الرابط"}</span>
              </button>
            </div>
          </div>

          <form onSubmit={saveMetaConfig} style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 4 }}>
            <div className="grid2">
              <label className="f">
                Meta App ID
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  placeholder="123456789012345"
                />
              </label>
              <label className="f">
                Meta App Secret
                <input
                  type="password"
                  dir="ltr"
                  required
                  value={appSecret}
                  onChange={(e) => setAppSecret(e.target.value)}
                  placeholder="••••••••••••••••••••"
                  autoComplete="off"
                />
              </label>
            </div>
            <div className="row" style={{ gap: 10 }}>
              <button className="btn primary" type="submit" disabled={!!busy || appId.trim().length < 6 || appSecret.trim().length < 12}>
                {busy === "cfg" ? "جاري الحفظ..." : "حفظ وتفعيل الربط الرسمي"}
              </button>
              {status?.meta_configured && (
                <button className="btn outline-brand" type="button" onClick={connectMeta}>
                  جرّب الربط بـ Facebook الآن
                </button>
              )}
            </div>
          </form>

          <details style={{ marginTop: 12, borderTop: "1px solid var(--line)", paddingTop: 14 }}>
            <summary>⚡ خيار الربط السريع بتوكن Meta مباشرة</summary>
            <form className="row" onSubmit={connectToken} style={{ marginTop: 12 }}>
              <input
                type="password"
                dir="ltr"
                value={token}
                onChange={(e) => setTokenText(e.target.value)}
                placeholder="الصق توكن Meta (EAA...)"
                style={{ flex: 1 }}
                aria-label="توكن Meta"
                autoComplete="off"
              />
              <button className="btn sm primary" type="submit" disabled={!!busy || token.trim().length < 20}>
                {busy === "token" ? "بنربط..." : "ربط الآن"}
              </button>
            </form>
          </details>
        </section>
      )}

      {/* TAB 3: External System Integrations & Health */}
      {tab === "system" && (
        <section className="panel">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <h2>📡 حالة التكاملات والربط الخارجي</h2>
              <p className="small muted">متابعة كل الخدمات الخارجية في <bdi>Seet</bdi> والمفاتيح المفعّلة على السيرفر.</p>
            </div>
            <span className="tag ok">
              {liveSysCount} / {integrations.length} مفعّل
            </span>
          </div>
          <div className="grid2">
            {integrations.map((it) => (
              <div key={it.id} className="card" style={{ gap: 8 }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <b>{it.name}</b>
                  <span className={`tag ${it.mode === "live" ? "ok" : it.mode === "local" ? "gold" : "warn"}`}>
                    {it.mode === "live" ? "حي ✓" : it.mode === "local" ? "محلي" : "تجريبي"}
                  </span>
                </div>
                <p className="small muted">{it.detail}</p>
                {it.env_keys.length > 0 && (
                  <div className="row" style={{ gap: 6 }}>
                    {it.env_keys.map((k) => (
                      <code key={k} dir="ltr" style={{ fontSize: 11, padding: "2px 6px", borderRadius: 6, background: "var(--panel2)", border: "1px solid var(--line)" }}>
                        {k}
                      </code>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
