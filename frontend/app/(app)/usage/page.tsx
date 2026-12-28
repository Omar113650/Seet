"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useMe } from "@/components/Shell";
import { ArrowRightIcon, ChartIcon, LayersIcon, RefreshIcon, SparkIcon } from "@/components/UiIcons";
import { api } from "@/lib/api";
import { FEATURE_LABEL } from "@/lib/catalog";

type Summary = {
  company_name: string;
  spent_usd: number;
  budget_usd: number;
  calls: number;
  by_feature: { feature: string; calls: number; input_tokens: number; output_tokens: number; cost_usd: number }[];
};
type Event = {
  id: string;
  feature: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  latency_ms: number;
  ok: boolean;
  created_at: string;
};
type Economics = {
  per_call: Record<string, { input_tokens: number; output_tokens: number; cost_usd: number; measured_calls: number }>;
  setup_cost_usd: number;
  monthly_ai_usd: number;
  monthly_images_usd: number;
  monthly_cost_usd: number;
  markets: {
    market: string;
    price: number;
    currency: string;
    price_usd: number;
    payment_fee_usd: number;
    ai_cost_usd: number;
    gross_profit_usd: number;
    gross_margin_pct: number;
  }[];
};

type UsageTab = "overview" | "logs" | "admin";

const usd = (n: number) => "$" + (n > 0 && n < 0.01 ? n.toFixed(4) : n.toFixed(n < 1 ? 3 : 2));
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const fmtLocal = (iso: string) => {
  const s = iso && !/[zZ]|[+-]\d{2}:\d{2}$/.test(iso) ? `${iso}Z` : iso;
  return new Date(s).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" });
};

const MARKET_META: Record<string, { label: string; flag: string }> = {
  EG: { label: "مصر", flag: "🇪🇬" },
  SA: { label: "السعودية", flag: "🇸🇦" },
  AE: { label: "الإمارات", flag: "🇦🇪" },
};

const ASSUMPTIONS: [string, string][] = [
  ["price_egp", "الاشتراك في مصر (جنيه)"],
  ["price_sar", "الاشتراك في السعودية (ريال)"],
  ["price_aed", "الاشتراك في الإمارات (درهم)"],
  ["in_per_m", "سعر 1M توكن داخل ($)"],
  ["out_per_m", "سعر 1M توكن خارج ($)"],
  ["image_cost", "تكلفة الصورة ($)"],
  ["images_per_month", "صور مولّدة / شهر"],
  ["regens_per_month", "إعادات صياغة / شهر"],
  ["ads_plans_per_month", "خطط إعلانية / شهر"],
  ["fee_pct", "رسوم الدفع (٪)"],
  ["fx_egp", "جنيه لكل دولار"],
  ["fx_sar", "ريال لكل دولار"],
  ["fx_aed", "درهم لكل دولار"],
];

export default function UsagePage() {
  const me = useMe();
  const isAdmin = Boolean(me?.is_admin);
  const [tab, setTab] = useState<UsageTab>("overview");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [all, setAll] = useState<Summary[] | null>(null);
  const [inputs, setInputs] = useState<Record<string, number>>({
    in_per_m: 3, out_per_m: 15, image_cost: 0.003, images_per_month: 12, regens_per_month: 20, ads_plans_per_month: 1,
    price_egp: 600, price_sar: 99, price_aed: 99, fee_pct: 3, fx_egp: 54, fx_sar: 3.75, fx_aed: 3.67,
  });
  const [econ, setEcon] = useState<Economics | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api<Summary>("/api/usage/summary"), api<Event[]>("/api/usage/events")])
      .then(([s, e]) => { setSummary(s); setEvents(e); })
      .catch((e) => setError(e.message));
    if (isAdmin) {
      api<Summary[]>("/api/usage/admin/companies").then(setAll).catch(() => {});
    }
  }, [isAdmin]);

  const calc = useCallback(() => {
    if (!isAdmin) return;
    api<Economics>("/api/usage/economics", { body: inputs }).then(setEcon).catch((e) => setError(e.message));
  }, [inputs, isAdmin]);

  useEffect(() => { calc(); }, [calc]);

  const budgetPct = summary && summary.budget_usd > 0
    ? Math.min(100, Math.round((summary.spent_usd / summary.budget_usd) * 100))
    : 0;
  const remainingPct = Math.max(0, 100 - budgetPct);
  const remainingUsd = summary ? Math.max(0, summary.budget_usd - summary.spent_usd) : 5;
  const activeFeaturesCount = summary?.by_feature.length || 0;

  return (
    <div className="brands-page">
      {/* Clean User-Facing Hero */}
      <section className="brands-hero">
        <div className="brands-hero-copy">
          <p className="eyebrow">📊 الاستهلاك والرصيد · <bdi>Seet</bdi></p>
          <h1>استهلاك الذكاء الاصطناعي</h1>
          <p className="muted">
            تابع رصيدك الشهري وعدد العمليات اللي نفّذها فريق الوكلاء لمشاريعك أول بأول.
          </p>
        </div>
        <div className="brands-hero-actions">
          <Link href="/brands" className="btn sm">
            <ArrowRightIcon size={14} />
            <span>البراندات</span>
          </Link>
        </div>
      </section>

      {error && <p className="status err">{error}</p>}

      {/* 3 User-Friendly KPI Cards (zero internal profit/cost leaks!) */}
      <div className="brands-stats">
        <div className="brands-stat" style={{ animationDelay: "40ms" }}>
          <div className="brands-stat-ic mint"><ChartIcon size={19} /></div>
          <div style={{ flex: 1 }}>
            <div className="brands-stat-val">{remainingPct}٪</div>
            <div className="brands-stat-lbl">
              المتبقي من رصيدك الشهري · <bdi dir="ltr">{usd(remainingUsd)}</bdi> من <bdi dir="ltr">{summary ? usd(summary.budget_usd) : "$5.00"}</bdi>
            </div>
            <div className="usage-bar" aria-hidden="true">
              <i style={{ width: `${Math.max(remainingPct, 4)}%`, background: "linear-gradient(90deg, #38D39F, #65E7BC)" }} />
            </div>
          </div>
        </div>

        <div className="brands-stat" style={{ animationDelay: "90ms" }}>
          <div className="brands-stat-ic lilac"><SparkIcon size={19} /></div>
          <div>
            <div className="brands-stat-val">{summary ? num(summary.calls) : "—"}</div>
            <div className="brands-stat-lbl">
              عملية AI منجزة هذا الشهر · {summary?.company_name || "مساحة عملك"}
            </div>
          </div>
        </div>

        <div className="brands-stat" style={{ animationDelay: "140ms" }}>
          <div className="brands-stat-ic"><LayersIcon size={19} /></div>
          <div>
            <div className="brands-stat-val">{activeFeaturesCount}</div>
            <div className="brands-stat-lbl">
              وكيل شغال على برانداتك الشهر ده
            </div>
          </div>
        </div>
      </div>

      {/* Clean Tab Bar */}
      <nav className="tabs" aria-label="أقسام الاستهلاك">
        <button type="button" className={`tab ${tab === "overview" ? "on" : ""}`} onClick={() => setTab("overview")}>
          <ChartIcon size={14} />
          <span>📊 ملخص الاستهلاك</span>
        </button>
        <button type="button" className={`tab ${tab === "logs" ? "on" : ""}`} onClick={() => setTab("logs")}>
          <RefreshIcon size={14} />
          <span>🕒 سجل العمليات ({events.length})</span>
        </button>
        {isAdmin && (
          <button type="button" className={`tab ${tab === "admin" ? "on" : ""}`} onClick={() => setTab("admin")}>
            <LayersIcon size={14} />
            <span>💼 اقتصاديات الأدمن</span>
          </button>
        )}
      </nav>

      {/* TAB 1: Clean Customer Overview */}
      {tab === "overview" && summary && (
        <section className="panel">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <h3>⚡ استهلاكك حسب الوكيل · {summary.company_name}</h3>
              <p className="small muted">كل عملية بتنفّذها في الاستراتيجية أو الهوية أو المحتوى أو الريلز بتتسجّل هنا تلقائياً.</p>
            </div>
            <span className="tag ok">الاستهلاك الحالي: <bdi dir="ltr">{usd(summary.spent_usd)}</bdi></span>
          </div>

          {summary.by_feature.length > 0 ? (
            <div className="tbl">
              <table>
                <thead>
                  <tr>
                    <th>العملية / الوكيل</th>
                    <th className="num">عدد المرات</th>
                    <th className="num">الاستهلاك</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.by_feature.map((f) => (
                    <tr key={f.feature}>
                      <td><b>{FEATURE_LABEL[f.feature] || f.feature}</b></td>
                      <td className="num">{num(f.calls)}</td>
                      <td className="num"><bdi dir="ltr">{usd(f.cost_usd)}</bdi></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="brands-empty-filter">
              <p><strong>لسه مفيش عمليات AI متسجّلة الشهر ده</strong></p>
              <p className="small muted">ابدأ بأول براند وولّد الاستراتيجية والهوية والمحتوى، وكل نشاطك هيظهر هنا تلقائياً.</p>
              <Link href="/brands" className="btn sm primary">افتح البراندات</Link>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Clean Activity History */}
      {tab === "logs" && (
        <section className="panel">
          <h3>🕒 سجل عمليات الذكاء الاصطناعي</h3>
          {events.length ? (
            <div className="tbl">
              <table>
                <thead>
                  <tr>
                    <th>الوقت</th>
                    <th>العملية</th>
                    <th className="num">مدة التنفيذ</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id}>
                      <td className="small">{fmtLocal(e.created_at)}</td>
                      <td><b>{FEATURE_LABEL[e.feature] || e.feature}</b></td>
                      <td className="num">{(e.latency_ms / 1000).toFixed(1)} ث</td>
                      <td>
                        <span className={`tag ${e.ok ? "ok" : "bad"}`}>
                          {e.ok ? "تم بنجاح ✓" : "فشل"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="small muted">لسه مفيش عمليات متسجّلة.</p>
          )}
        </section>
      )}

      {/* TAB 3: Admin-Only Unit Economics & Margins (hidden from normal customers) */}
      {tab === "admin" && isAdmin && (
        <>
          {econ && (
            <section className="panel">
              <h3>💰 هامش الربح حسب السوق (خاص بالأدمن)</h3>
              <p className="small muted">
                تكلفة شهرية لكل عميل <bdi dir="ltr">{usd(econ.monthly_cost_usd)}</bdi> (نصوص <bdi dir="ltr">{usd(econ.monthly_ai_usd)}</bdi> + صور <bdi dir="ltr">{usd(econ.monthly_images_usd)}</bdi>) · إعداد <bdi dir="ltr">{usd(econ.setup_cost_usd)}</bdi>.
              </p>
              <div className="grid3">
                {econ.markets.map((m) => {
                  const meta = MARKET_META[m.market] || { label: m.market, flag: "🌍" };
                  const pct = Math.round(m.gross_margin_pct);
                  return (
                    <div key={m.market} className="usage-market-card">
                      <div className="row" style={{ justifyContent: "space-between" }}>
                        <b>{meta.flag} {meta.label}</b>
                        <span className="tag ok" dir="ltr">{m.price} {m.currency}</span>
                      </div>
                      <div className="usage-margin-val" style={{ color: "var(--ok-text)" }}>{pct}٪</div>
                      <p className="small muted">
                        صافي الربح <b style={{ color: "var(--fg)" }}><bdi dir="ltr">{usd(m.gross_profit_usd)}</bdi></b> من <bdi dir="ltr">{usd(m.price_usd)}</bdi>
                      </p>
                    </div>
                  );
                })}
              </div>

              <details className="usage-details">
                <summary>⚙️ تعديل الافتراضات وأسعار الباقات</summary>
                <div className="grid3" style={{ marginTop: 14 }}>
                  {ASSUMPTIONS.map(([k, label]) => (
                    <label key={k} className="f">{label}
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={inputs[k]}
                        onChange={(e) => setInputs({ ...inputs, [k]: Number(e.target.value) })}
                      />
                    </label>
                  ))}
                </div>
              </details>
            </section>
          )}

          {all && (
            <section className="panel">
              <h3>🏢 استهلاك كل الشركات</h3>
              <div className="tbl">
                <table>
                  <thead>
                    <tr>
                      <th>الشركة</th>
                      <th className="num">طلبات</th>
                      <th className="num">الصرف</th>
                      <th className="num">الميزانية</th>
                    </tr>
                  </thead>
                  <tbody>
                    {all.map((c) => (
                      <tr key={c.company_name + c.calls}>
                        <td>{c.company_name}</td>
                        <td className="num">{c.calls}</td>
                        <td className="num"><bdi dir="ltr">{usd(c.spent_usd)}</bdi></td>
                        <td className="num"><bdi dir="ltr">{usd(c.budget_usd)}</bdi></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
