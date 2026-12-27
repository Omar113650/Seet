"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import BriefForm, { EMPTY_BRIEF } from "@/components/BriefForm";
import {
  ArrowLeftIcon,
  ChartIcon,
  CheckIcon,
  CloseIcon,
  LayersIcon,
  LinkIcon,
  PinIcon,
  PlusIcon,
  SearchIcon,
  SparkIcon,
  TrashIcon,
} from "@/components/UiIcons";
import { api } from "@/lib/api";
import { DIALECTS, ICONS, MARKETS, VERTICAL_SECTOR } from "@/lib/catalog";
import type { Brand, Brief } from "@/lib/types";

type MarketFilter = "ALL" | "EG" | "SA" | "AE";

function brandReadiness(b: Brand) {
  const hasDiscovery = Object.keys(b.discovery?.answers || {}).length > 0;
  const hasStrategy = Boolean(b.strategy);
  const hasDna = Boolean(b.dna);
  const done = Number(hasDiscovery) + Number(hasStrategy) + Number(hasDna);
  const pct = Math.round((done / 3) * 100);
  const primaryHref = hasDna
    ? `/brands/${b.id}`
    : hasStrategy
      ? `/brands/${b.id}/strategy`
      : `/brands/${b.id}/discovery`;
  const primaryLabel = hasDna
    ? "افتح مساحة البراند"
    : hasStrategy
      ? "استكمل الهوية"
      : hasDiscovery
        ? "استكمل الدراسة"
        : "ابدأ الدراسة الآن";
  return { hasDiscovery, hasStrategy, hasDna, done, pct, primaryHref, primaryLabel };
}

function brandAccent(b: Brand) {
  const palette = b.dna?.palette || [];
  const primary = palette.find((c) => c.role === "primary")?.hex || palette[0]?.hex || "#C109D9";
  const secondary = palette.find((c) => c.role === "secondary")?.hex || palette[1]?.hex || "#BC6ECC";
  const accent = palette.find((c) => c.role === "accent")?.hex || palette[2]?.hex || "#38D39F";
  return {
    primary,
    secondary,
    accent,
    ribbon: `linear-gradient(90deg, ${primary} 0%, ${secondary} 58%, ${accent} 100%)`,
    avatarBg: `linear-gradient(135deg, ${primary} 0%, ${secondary} 100%)`,
    palette,
  };
}

function brandInitial(name: string) {
  const clean = (name || "").trim();
  return clean ? clean.charAt(0).toUpperCase() : "ص";
}

export default function BrandsPage() {
  const router = useRouter();
  const createRef = useRef<HTMLDivElement>(null);
  const [brands, setBrands] = useState<Brand[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [market, setMarket] = useState<MarketFilter>("ALL");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Brand[]>("/api/brands")
      .then((b) => {
        setBrands(b);
        if (b.length === 0) setCreating(true);
      })
      .catch((e) => setError(e.message));
  }, []);

  function openCreate() {
    setCreating(true);
    setError("");
    setTimeout(() => createRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  async function create(brief: Brief) {
    setBusy(true);
    setError("");
    try {
      setStatus("بنحفظ المشروع وبنجهّز أسئلة الدراسة…");
      const brand = await api<Brand>("/api/brands", { body: brief });
      router.push(`/brands/${brand.id}/discovery`);
    } catch (e: any) {
      setError(e.message);
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  async function removeBrand(id: string) {
    setDeletingId(id);
    setError("");
    try {
      await api(`/api/brands/${id}`, { method: "DELETE" });
      setBrands((prev) => {
        const next = (prev || []).filter((b) => b.id !== id);
        if (next.length === 0) setCreating(true);
        return next;
      });
      setConfirmDeleteId(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setDeletingId(null);
    }
  }

  const stats = useMemo(() => {
    const list = brands || [];
    const strategies = list.filter((b) => Boolean(b.strategy)).length;
    const identities = list.filter((b) => Boolean(b.dna)).length;
    const marketCount = new Set(list.map((b) => b.brief?.market).filter(Boolean)).size;
    return { total: list.length, strategies, identities, marketCount };
  }, [brands]);

  const filtered = useMemo(() => {
    const list = brands || [];
    const q = query.trim().toLowerCase();
    return list.filter((b) => {
      if (market !== "ALL" && b.brief?.market !== market) return false;
      if (!q) return true;
      const haystack = [
        b.name,
        b.brief?.idea,
        b.dna?.tagline_ar,
        MARKETS[b.brief?.market]?.label,
        VERTICAL_SECTOR[b.brief?.vertical || ""],
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [brands, query, market]);

  const isLoading = brands === null && !error;

  return (
    <div className="brands-page">
      <section className="brands-hero">
        <div className="brands-hero-copy">
          <p className="eyebrow">البراندات · Seet Studio</p>
          <h1>براندات شركتك</h1>
          <p className="muted">
            دير كل علاماتك التجارية من مكان واحد، وتابع تقدّم الدراسة والاستراتيجية والهوية والمحتوى لحظة بلحظة.
          </p>
        </div>

        <div className="brands-hero-actions">
          <Link href="/settings" className="btn sm outline-brand">
            <LinkIcon size={14} />
            <span>ربط السوشيال</span>
          </Link>
          {!creating && (
            <button className="btn primary btn-sheen" type="button" onClick={openCreate}>
              <PlusIcon size={15} />
              <span>براند جديد</span>
            </button>
          )}
        </div>
      </section>

      {error && <p className="status err">{error}</p>}

      {isLoading && (
        <>
          <div className="brands-stats" aria-busy="true" aria-label="بنحمّل البراندات">
            {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 82, borderRadius: 20 }} />)}
          </div>
          <div className="brands-grid">
            {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 320, borderRadius: 24 }} />)}
          </div>
        </>
      )}

      {brands && brands.length > 0 && (
        <div className="brands-stats">
          <div className="brands-stat" style={{ animationDelay: "60ms" }}>
            <div className="brands-stat-ic"><LayersIcon size={19} /></div>
            <div>
              <div className="brands-stat-val">{stats.total}</div>
              <div className="brands-stat-lbl">
                إجمالي البراندات · {stats.marketCount} {stats.marketCount === 1 ? "سوق" : "أسواق"}
              </div>
            </div>
          </div>

          <div className="brands-stat" style={{ animationDelay: "120ms" }}>
            <div className="brands-stat-ic lilac"><ChartIcon size={19} /></div>
            <div>
              <div className="brands-stat-val"><span dir="ltr">{stats.strategies} / {stats.total}</span></div>
              <div className="brands-stat-lbl">استراتيجية 90 يوم جاهزة</div>
            </div>
          </div>

          <div className="brands-stat" style={{ animationDelay: "180ms" }}>
            <div className="brands-stat-ic mint"><SparkIcon size={19} /></div>
            <div>
              <div className="brands-stat-val"><span dir="ltr">{stats.identities} / {stats.total}</span></div>
              <div className="brands-stat-lbl">هوية بصرية مكتملة</div>
            </div>
          </div>
        </div>
      )}

      {creating && (
        <div ref={createRef} className="brands-create-panel">
          <div className="brands-create-head">
            <div>
              <h2>احكيلنا عن المشروع الجديد</h2>
              <p className="muted">
                اكتب الفكرة بجملة أو اتنين. بعدها هنسألك أسئلة زي أي وكالة تسويق عشان الخطة والهوية يطلعوا مفصّلين على مشروعك.
              </p>
            </div>
            {brands && brands.length > 0 && (
              <button className="btn sm" type="button" onClick={() => setCreating(false)}>
                <CloseIcon size={14} />
                <span>إغلاق</span>
              </button>
            )}
          </div>
          <BriefForm initial={EMPTY_BRIEF} submitLabel="ابدأ دراسة المشروع" busy={busy} onSubmit={create} />
          {status && <p className="status" aria-live="polite">{status}</p>}
        </div>
      )}

      {brands && brands.length > 0 && (
        <>
          <div className="brands-toolbar">
            <div className="brands-search">
              <span className="brands-search-ic"><SearchIcon size={15} /></span>
              <input
                type="text"
                placeholder="دوّر باسم البراند، الفكرة أو المجال…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="بحث في البراندات"
              />
            </div>

            <div className="brands-filters" role="group" aria-label="تصفية حسب السوق">
              {([
                ["ALL", `الكل (${brands.length})`],
                ["EG", MARKETS.EG.label],
                ["SA", MARKETS.SA.label],
                ["AE", MARKETS.AE.label],
              ] as [MarketFilter, string][]).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`brands-filter-pill ${market === key ? "on" : ""}`}
                  onClick={() => setMarket(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="brands-empty-filter">
              <p><strong>مفيش براند مطابق للبحث ده</strong></p>
              <p className="small muted">جرّب تمسح البحث أو تختار «الكل» عشان تشوف كل مشاريعك.</p>
              <button
                className="btn sm"
                type="button"
                onClick={() => { setQuery(""); setMarket("ALL"); }}
              >
                عرض كل البراندات
              </button>
            </div>
          ) : (
            <div className="brands-grid">
              {filtered.map((b, i) => {
                const r = brandReadiness(b);
                const c = brandAccent(b);
                const sector = b.brief?.vertical ? VERTICAL_SECTOR[b.brief.vertical] : "";
                const dialectLabel = DIALECTS[b.brief?.dialect] || "";
                const iconPath = b.dna?.icon ? ICONS[b.dna.icon] : "";
                const isConfirming = confirmDeleteId === b.id;

                return (
                  <article
                    key={b.id}
                    className="brand-card"
                    style={{ animationDelay: `${Math.min(i * 75, 450)}ms` }}
                  >
                    <div className="brand-card-ribbon" style={{ background: c.ribbon }} />
                    <div className="brand-card-glow" style={{ background: c.primary }} />

                    <div className="brand-card-head">
                      <div className="brand-card-id">
                        <div className="brand-avatar" style={{ background: c.avatarBg }}>
                          {iconPath ? (
                            <svg
                              width="24"
                              height="24"
                              viewBox="0 0 100 100"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="7.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d={iconPath} />
                            </svg>
                          ) : (
                            <span>{brandInitial(b.name)}</span>
                          )}
                        </div>
                        <div className="brand-card-title">
                          <h3>{b.name || "براند جديد"}</h3>
                          <div className="brand-card-meta">
                            <span className="brand-meta-pill">
                              <PinIcon size={11} />
                              <span>{MARKETS[b.brief.market]?.label || b.brief.market}</span>
                            </span>
                            {dialectLabel && (
                              <span className="brand-meta-pill">{dialectLabel.split(" ")[0]}</span>
                            )}
                            {sector && (
                              <span className="brand-meta-pill accent">{sector}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isConfirming ? (
                        <div className="brand-del-confirm">
                          <button
                            type="button"
                            className="btn sm danger"
                            disabled={deletingId === b.id}
                            onClick={() => removeBrand(b.id)}
                          >
                            {deletingId === b.id ? "بنحذف…" : "تأكيد"}
                          </button>
                          <button
                            type="button"
                            className="btn sm"
                            disabled={deletingId === b.id}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="brand-del-btn"
                          title="حذف البراند"
                          aria-label={`حذف ${b.name || "البراند"}`}
                          onClick={() => setConfirmDeleteId(b.id)}
                        >
                          <TrashIcon size={15} />
                        </button>
                      )}
                    </div>

                    <p className="brand-card-idea">
                      {b.dna?.tagline_ar || b.brief.idea}
                    </p>

                    <div className="brand-palette-row">
                      {c.palette.length > 0 ? (
                        <>
                          <div className="brand-swatches">
                            {c.palette.slice(0, 5).map((sw) => (
                              <span
                                key={sw.role + sw.hex}
                                className="brand-swatch"
                                style={{ background: sw.hex }}
                                title={`${sw.name || sw.role} (${sw.hex})`}
                              />
                            ))}
                          </div>
                          <span className="brand-palette-label">
                            <span className="brand-pulse-dot done" />
                            <span>الهوية جاهزة</span>
                          </span>
                        </>
                      ) : (
                        <>
                          <div className="brand-swatches" aria-hidden="true">
                            {["#C109D9", "#BC6ECC", "#635766", "#211A24"].map((hex) => (
                              <span key={hex} className="brand-swatch" style={{ background: hex, opacity: 0.45 }} />
                            ))}
                          </div>
                          <span className="brand-palette-label">
                            <span className="brand-pulse-dot" />
                            <span>لسه في مرحلة الإعداد</span>
                          </span>
                        </>
                      )}
                    </div>

                    <div className="brand-progress-box">
                      <div className="brand-progress-head">
                        <span>جاهزية البراند ({r.done} من 3 مراحل)</span>
                        <b>{r.pct}%</b>
                      </div>
                      <div className="brand-progress-track">
                        <div className="brand-progress-fill" style={{ width: `${Math.max(r.pct, 6)}%` }} />
                      </div>
                      <div className="brand-steps">
                        <Link href={`/brands/${b.id}/discovery`} className={`brand-step ${r.hasDiscovery ? "done" : ""}`}>
                          {r.hasDiscovery && <CheckIcon size={12} />}
                          <span>الدراسة</span>
                        </Link>
                        <Link href={`/brands/${b.id}/strategy`} className={`brand-step ${r.hasStrategy ? "done" : ""}`}>
                          {r.hasStrategy && <CheckIcon size={12} />}
                          <span>الاستراتيجية</span>
                        </Link>
                        <Link href={`/brands/${b.id}`} className={`brand-step ${r.hasDna ? "done" : ""}`}>
                          {r.hasDna && <CheckIcon size={12} />}
                          <span>الهوية</span>
                        </Link>
                      </div>
                    </div>

                    <div className="brand-card-foot">
                      <Link href={r.primaryHref} className="btn primary btn-sheen brand-open-btn">
                        <span>{r.primaryLabel}</span>
                        <ArrowLeftIcon size={16} />
                      </Link>
                      <div className="brand-quick-links">
                        <Link href={`/brands/${b.id}/content`} className="brand-quick-link">المحتوى</Link>
                        <Link href={`/brands/${b.id}/studio`} className="brand-quick-link">الريلز</Link>
                        <Link href={`/brands/${b.id}/publish`} className="brand-quick-link">النشر</Link>
                      </div>
                    </div>
                  </article>
                );
              })}

              {!creating && market === "ALL" && !query.trim() && (
                <button type="button" className="brand-ghost-card" onClick={openCreate}>
                  <div className="brand-ghost-orb"><PlusIcon size={24} /></div>
                  <h3>أضف براند جديد</h3>
                  <p className="small muted" style={{ maxWidth: 230 }}>
                    ابدأ مشروع تاني وخلي فريق الـ 10 وكلاء يجهّزلك الدراسة والهوية والخطة.
                  </p>
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
