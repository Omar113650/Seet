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
    if (me?.is_admin) api<Summary[]>("/api/usage/admin/companies").then(setAll).catch(() => {});
  }, [me]);

  const calc = useCallback(() => {
    api<Economics>("/api/usage/economics", { body: inputs }).then(setEcon).catch((e) => setError(e.message));
  }, [inputs]);

  useEffect(() => { calc(); }, [calc]);

  const budgetPct = summary && summary.budget_usd > 0
    ? Math.min(100, Math.round((summary.spent_usd / summary.budget_usd) * 100))
    : 0;

  return (
    <div className="brands-page">
      {/* Executive Hero */}
      <section className="brands-hero">
        <div className="brands-hero-copy">
          <p className="eyebrow">📊 التكلفة والهامش · <bdi>Seet Analytics</bdi></p>
          <h1>استهلاك الـ AI وهامش الربح</h1>
          <p className="muted">
            ملخص واضح لاستهلاك شركتك الشهري واقتصاديات الباقات في مصر والسعودية والإمارات.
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

      {/* 3 Compact Top KPI Cards */}
      <div className="brands-stats">
        <div className="brands-stat" style={{ animationDelay: "40ms" }}>
          <div className="brands-stat-ic"><ChartIcon size={19} /></div>
          <div style={{ flex: 1 }}>
            <div className="brands-stat-val">
              <bdi dir="ltr">{summary ? usd(summary.spent_usd) : "—"}</bdi>
            </div>
            <div className="brands-stat-lbl">
              استهلاك الشهر · من ميزانية <bdi dir="ltr">{summary ? usd(summary.budget_usd) : "$5.00"}</bdi>
            </div>
            <div className="usage-bar" aria-hidden="true">
              <i style={{ width: `${Math.max(budgetPct, 3)}%` }} />
            </div>
          </div>
        </div>

        <div className="brands-stat" style={{ animationDelay: "90ms" }}>
          <div className="brands-stat-ic lilac"><SparkIcon size={19} /></div>
          <div>
            <div className="brands-stat-val">{summary ? num(summary.calls) : "—"}</div>
            <div className="brands-stat-lbl">
              طلبات الـ AI هذا الشهر · {summary?.company_name || "الشركة"}
            </div>
          </div>
        </div>

        <div className="brands-stat" style={{ animationDelay: "140ms" }}>
          <div className="brands-stat-ic mint"><LayersIcon size={19} /></div>
          <div>
            <div className="brands-stat-val">
              <bdi dir="ltr">{econ ? usd(econ.monthly_cost_usd) : "—"}</bdi>
            </div>
            <div className="brands-stat-lbl">
              التكلفة الشهرية لكل عميل · إعداد <bdi dir="ltr">{econ ? usd(econ.setup_cost_usd) : "$0.09"}</bdi>
            </div>
          </div>
        </div>
      </div>

      {/* Clean Tab Bar */}
      <nav className="tabs" aria-label="أقسام التكلفة">
        <button type="button" className={`tab ${tab === "overview" ? "on" : ""}`} onClick={() => setTab("overview")}>
          <ChartIcon size={14} />
          <span>📊 الملخص والهامش</span>
        </button>
        <button type="button" className={`tab ${tab === "logs" ? "on" : ""}`} onClick={() => setTab("logs")}>
          <RefreshIcon size={14} />
          <span>🕒 سجل الطلبات ({events.length})</span>
        </button>
        {all && (
          <button type="button" className={`tab ${tab === "admin" ? "on" : ""}`} onClick={() => setTab("admin")}>
            <LayersIcon size={14} />
            <span>🏢 كل الشركات ({all.length})</span>
          </button>
        )}
      </nav>

      {/* TAB 1: Clean Executive Overview */}
      {tab === "overview" && (
        <>
          {econ && (
            <section className="panel">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div>
                  <h3>💰 هامش الربح حسب السوق (لكل مشترك)</h3>
                  <p className="small muted">
                    التكلفة الشهرية <bdi dir="ltr">{usd(econ.monthly_cost_usd)}</bdi> (نصوص <bdi dir="ltr">{usd(econ.monthly_ai_usd)}</bdi> + صور <bdi dir="ltr">{usd(econ.monthly_images_usd)}</bdi>) · الشعار بالكود <bdi dir="ltr">$0</bdi>.
                  </p>
                </div>
              </div>

              <div className="grid3">
                {econ.markets.map((m) => {
                  const meta = MARKET_META[m.market] || { label: m.market, flag: "🌍" };
                  const pct = Math.round(m.gross_margin_pct);
                  const tone = pct >= 60 ? "var(--ok-text)" : pct >= 30 ? "var(--warn-text)" : "var(--bad-text)";
                  return (
                    <div key={m.market} className="usage-market-card">
                      <div className="row" style={{ justifyContent: "space-between" }}>
                        <b>{meta.flag} {meta.label}</b>
                        <span className="tag ok" dir="ltr">{m.price} {m.currency}</span>
                      </div>
                      <div className="usage-margin-val" style={{ color: tone }}>{pct}٪</div>
                      <div className="usage-bar" aria-hidden="true">
                        <i style={{ width: `${Math.min(100, Math.max(4, pct))}%`, background: "linear-gradient(90deg, #38D39F, #65E7BC)" }} />
                      </div>
                      <p className="small muted">
                        صافي الربح <b style={{ color: "var(--fg)" }}><bdi dir="ltr">{usd(m.gross_profit_usd)}</bdi></b> من <bdi dir="ltr">{usd(m.price_usd)}</bdi>
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Advanced details tucked neatly inside collapsible sections */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
                <details className="usage-details">
                  <summary>⚙️ تعديل أسعار الباقات وافتراضات التكلفة (حاسبة متقدمة)</summary>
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
                  <p className="small muted" style={{ marginTop: 10 }}>
                    غير شامل الاستضافة والدعم وتكلفة جذب العميل.
                  </p>
                </details>

                <details className="usage-details">
                  <summary>📑 تفصيل تكلفة التوكنز لكل وكيل ({Object.keys(econ.per_call).length} عمليات)</summary>
                  <div className="tbl" style={{ marginTop: 12 }}>
                    <table>
                      <thead>
                        <tr>
                          <th>العملية</th>
                          <th className="num">توكنز داخل</th>
                          <th className="num">توكنز خارج</th>
                          <th className="num">تكلفة الطلب</th>
                          <th>المصدر</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(econ.per_call).map(([k, v]) => (
                          <tr key={k}>
                            <td>{FEATURE_LABEL[k] || k}</td>
                            <td className="num">{num(v.input_tokens)}</td>
                            <td className="num">{num(v.output_tokens)}</td>
                            <td className="num"><bdi dir="ltr">{usd(v.cost_usd)}</bdi></td>
                            <td className="small muted">{v.measured_calls ? `متوسط ${v.measured_calls} طلب` : "تقدير"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
            </section>
          )}

          {summary && (
            <section className="panel">
              <h3>⚡ استهلاك الشهر حسب العملية · {summary.company_name}</h3>
              {summary.by_feature.length > 0 ? (
                <div className="tbl">
                  <table>
                    <thead>
                      <tr>
                        <th>العملية</th>
                        <th className="num">طلبات</th>
                        <th className="num">التوكنز</th>
                        <th className="num">التكلفة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.by_feature.map((f) => (
                        <tr key={f.feature}>
                          <td>{FEATURE_LABEL[f.feature] || f.feature}</td>
                          <td className="num">{f.calls}</td>
                          <td className="num">{num(f.input_tokens + f.output_tokens)}</td>
                          <td className="num"><bdi dir="ltr">{usd(f.cost_usd)}</bdi></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="small muted">لسه مفيش طلبات AI متسجلة الشهر ده — أول ما تولّد هوية أو خطة أو محتوى هتظهر هنا تلقائياً.</p>
              )}
            </section>
          )}
        </>
      )}

      {/* TAB 2: Recent AI Calls Log */}
      {tab === "logs" && (
        <section className="panel">
          <h3>🕒 آخر طلبات الـ AI</h3>
          {events.length ? (
            <div className="tbl">
              <table>
                <thead>
                  <tr>
                    <th>الوقت</th>
                    <th>العملية</th>
                    <th>الموديل</th>
                    <th className="num">توكنز</th>
                    <th className="num">السرعة</th>
                    <th className="num">التكلفة</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id}>
                      <td className="small">{fmtLocal(e.created_at)}</td>
                      <td>
                        {FEATURE_LABEL[e.feature] || e.feature}
                        {!e.ok && <span className="tag bad" style={{ marginInlineStart: 6 }}>فشل</span>}
                      </td>
                      <td className="small" dir="ltr">{e.model}</td>
                      <td className="num">{num(e.input_tokens + e.output_tokens)}</td>
                      <td className="num">{(e.latency_ms / 1000).toFixed(1)}s</td>
                      <td className="num"><bdi dir="ltr">{usd(e.cost_usd)}</bdi></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="small muted">لسه مفيش طلبات متسجلة.</p>
          )}
        </section>
      )}

      {/* TAB 3: Admin All Companies */}
      {tab === "admin" && all && (
        <section className="panel">
          <h3>🏢 استهلاك كل الشركات (أدمن)</h3>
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
    </div>
  );
}
