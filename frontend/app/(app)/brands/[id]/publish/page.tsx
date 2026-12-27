"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useBrand } from "@/components/BrandFrame";
import { LinkIcon, RefreshIcon, SendIcon } from "@/components/UiIcons";
import { api } from "@/lib/api";
import { DEFAULT_TZ, FORMAT_LABEL, MONTHS, PLATFORMS, STATUS_LABEL, TIMEZONES, WEEKDAYS } from "@/lib/catalog";
import type { Post, SocialAccount } from "@/lib/types";

type BestTimes = { timezone: string; default: string; slots: string[]; note: string };
const METRIC_LABEL: Record<string, string> = { likes: "إعجاب", comments: "تعليق", shares: "مشاركة", reach: "وصول" };

const parseUtc = (iso: string) => new Date(/[zZ]|[+-]\d{2}:\d{2}$/.test(iso) ? iso : `${iso}Z`);
function inTz(d: Date, tz: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
const pad = (n: number) => String(n).padStart(2, "0");
function defaultLocal(p: Post, tz: string) {
  if (p.scheduled_at) return inTz(parseUtc(p.scheduled_at), tz);
  if (p.design?.plan?.local_at) return p.design.plan.local_at;
  const [hh, mm] = p.time.split(":");
  return `${p.month}-${pad(p.day)}T${pad(Number(hh))}:${mm}`;
}

function QueueRow({ post, platforms, tz, best, onChange }: {
  post: Post; platforms: string[]; tz: string; best: BestTimes | null; onChange: (p: Post) => void;
}) {
  const [at, setAt] = useState(defaultLocal(post, tz));
  const [chosen, setChosen] = useState<string[]>(
    post.platforms.length ? post.platforms : post.design?.plan?.platforms?.length ? post.design.plan.platforms : platforms,
  );
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const done = post.status === "published" || post.status === "publishing";

  useEffect(() => {
    if (!chosen.length && platforms.length) {
      setChosen(platforms);
    }
  }, [platforms, chosen.length]);

  async function call(label: string, fn: () => Promise<Post>) {
    setBusy(label); setError("");
    try { onChange(await fn()); } catch (e: any) { setError(e.message); } finally { setBusy(""); }
  }

  const schedule = () => call("sched", () => api<Post>(`/api/posts/${post.id}/schedule`, { body: { local_at: at, platforms: chosen } }));
  const publishNow = () => call("now", () => api<Post>(`/api/posts/${post.id}/publish-now`, { body: { platforms: chosen } }));
  const unschedule = () => call("unsched", () => api<Post>(`/api/posts/${post.id}/unschedule`, { method: "POST" }));
  const metrics = () => call("metrics", async () => {
    const r = await api<Post & { notes: string[] }>(`/api/posts/${post.id}/metrics`, { method: "POST" });
    setNotes(r.notes || []);
    return r;
  });

  return (
    <tr>
      <td style={{ minWidth: 230 }}>
        <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
          {post.image_url && <img src={post.image_url} alt="" width={56} height={56} style={{ borderRadius: 10, objectFit: "cover", flex: "none" }} />}
          <div>
            <b>{post.headline}</b>
            <br />
            <span className="small muted">{FORMAT_LABEL[post.format]} · {post.pillar}</span>
          </div>
        </div>
        {post.error && <p className="small err" style={{ marginTop: 6 }}>{post.error}</p>}
        {error && <p className="small err" style={{ marginTop: 6 }}>{error}</p>}
        {Object.entries(post.metrics || {}).map(([pl, m]) => {
          const entries = Object.entries(m).filter(([k]) => k !== "simulated");
          const isSim = Boolean((m as any).simulated);
          return (
            <p key={pl} className="small" style={{ marginTop: 6 }}>
              <span className="tag gold" style={{ marginInlineEnd: 6 }}>{PLATFORMS.find((x) => x.id === pl)?.ab || pl}</span>
              {entries.map(([k, v]) => `${Number(v).toLocaleString("en-US")} ${METRIC_LABEL[k] || k}`).join(" · ") || "لسه مفيش تفاعل"}
              {isSim && <span className="muted"> · تجريبي</span>}
            </p>
          );
        })}
        {notes.map((n) => <p key={n} className="small muted" style={{ marginTop: 4 }}>{n}</p>)}
      </td>
      <td style={{ minWidth: 220 }}>
        <input type="datetime-local" value={at} disabled={done || post.status === "scheduled"} onChange={(e) => setAt(e.target.value)} aria-label="ميعاد النشر" />
        {best && !done && post.status !== "scheduled" && (
          <div className="row" style={{ gap: 4, marginTop: 6 }}>
            {best.slots.map((s) => <button key={s} type="button" className="btn sm" onClick={() => setAt(`${at.slice(0, 10)}T${s}`)}>{s}</button>)}
          </div>
        )}
      </td>
      <td style={{ minWidth: 150 }}>
        {platforms.length ? platforms.map((pl) => (
          <label key={pl} className="small" style={{ display: "inline-flex", alignItems: "center", gap: 5, marginInlineEnd: 10 }}>
            <input type="checkbox" disabled={done || post.status === "scheduled"} checked={chosen.includes(pl)} onChange={(e) => setChosen(e.target.checked ? [...chosen, pl] : chosen.filter((x) => x !== pl))} />
            {PLATFORMS.find((x) => x.id === pl)?.ab || pl}
          </label>
        )) : <Link className="small" href="/settings">اربط حساب أولاً</Link>}
      </td>
      <td>
        <span className={`tag ${post.status === "published" ? "ok" : post.status === "failed" ? "bad" : post.status === "draft" ? "" : "gold"}`}>{STATUS_LABEL[post.status]}</span>
        {post.scheduled_at && <p className="small muted" style={{ marginTop: 4 }}>{parseUtc(post.scheduled_at).toLocaleString("ar-EG", { timeZone: tz, dateStyle: "medium", timeStyle: "short" })}</p>}
      </td>
      <td style={{ whiteSpace: "nowrap" }}>
        <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
          {post.status === "scheduled" && (
            <button className="btn sm" type="button" disabled={!!busy} onClick={unschedule}>إلغاء الجدولة</button>
          )}
          {(post.status === "draft" || post.status === "failed") && (
            <>
              <button className="btn sm" type="button" disabled={!!busy || !chosen.length} onClick={schedule}>
                {busy === "sched" ? "..." : "جدول"}
              </button>
              <button className="btn sm primary" type="button" disabled={!!busy || !chosen.length} onClick={publishNow}>
                <SendIcon size={13} />
                <span>{busy === "now" ? "بيتنشر..." : "انشر الآن"}</span>
              </button>
            </>
          )}
          {post.status === "published" && (
            <button className="btn sm outline-brand" type="button" disabled={!!busy} onClick={metrics}>
              <RefreshIcon size={13} />
              <span>{busy === "metrics" ? "..." : "تحديث الأرقام"}</span>
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

const STATUS_TABS: [string, string][] = [["all", "الكل"], ["draft", "مستني"], ["scheduled", "مجدولة"], ["published", "منشورة"], ["failed", "فشلت"]];

export default function PublishPage() {
  const { brand } = useBrand();
  const tz = brand.brief.timezone || DEFAULT_TZ[brand.brief.market];
  const [posts, setPosts] = useState<Post[]>([]);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [best, setBest] = useState<BestTimes | null>(null);
  const [platform, setPlatform] = useState("all");
  const [status, setStatus] = useState("all");
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [ps, accs] = await Promise.all([api<Post[]>(`/api/brands/${brand.id}/posts`), api<SocialAccount[]>("/api/social/accounts")]);
    setPosts(ps.filter((p) => p.approved || p.status !== "draft"));
    setAccounts(accs);
  }, [brand.id]);

  useEffect(() => {
    load().catch((e) => setError(e.message));
    api<BestTimes>(`/api/brands/${brand.id}/best-times`).then(setBest).catch(() => {});
    const t = setInterval(() => load().catch(() => {}), 15000);
    return () => clearInterval(t);
  }, [load, brand.id]);

  async function syncAll() {
    setSyncing(true); setError(""); setSyncMsg("");
    try {
      const r = await api<{ synced: number; published_count: number; simulated: boolean; totals: { reach: number; likes: number; comments: number; shares: number } }>(
        `/api/brands/${brand.id}/metrics/sync`,
        { method: "POST" },
      );
      await load();
      setSyncMsg(
        r.published_count === 0
          ? "مفيش بوستات منشورة لسه عشان نحدّث أرقامها."
          : `اتحدّثت نتايج ${r.synced} بوست منشور (وصول: ${r.totals.reach.toLocaleString("en-US")}${r.simulated ? " · أرقام تجريبية للمعاينة" : ""}).`,
      );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSyncing(false);
    }
  }

  const connected = Array.from(new Set(accounts.map((a) => a.platform).filter((p) => p !== "meta_ads")));
  const visible = posts.filter((p) => (status === "all" || p.status === status)
    && (platform === "all" || p.platforms.includes(platform) || (p.status === "draft" && (p.design?.plan?.platforms || connected).includes(platform))));
  const months = Array.from(new Set(visible.map((p) => p.month))).sort();
  const update = (np: Post) => setPosts((ps) => ps.map((x) => (x.id === np.id ? np : x)));
  const count = (s: string) => posts.filter((p) => s === "all" || p.status === s).length;

  const totals = useMemo(() => {
    const t = { reach: 0, likes: 0, comments: 0, shares: 0, simulated: false };
    for (const p of posts) {
      for (const m of Object.values(p.metrics || {})) {
        t.reach += Number((m as any).reach || 0);
        t.likes += Number((m as any).likes || 0);
        t.comments += Number((m as any).comments || 0);
        t.shares += Number((m as any).shares || 0);
        if ((m as any).simulated) t.simulated = true;
      }
    }
    return t;
  }, [posts]);

  return (
    <>
      {/* Live Publishing & Results Summary */}
      <div className="kpi">
        <div>
          <span className="small muted">اتنشر فعلياً</span>
          <b>{count("published")}</b>
          <span className="small muted">{count("scheduled")} مجدول · {count("draft")} مستني</span>
        </div>
        <div>
          <span className="small muted">إجمالي الوصول (Reach)</span>
          <b>{totals.reach.toLocaleString("en-US")}</b>
          <span className="small muted">{totals.simulated ? "أرقام تجريبية للمعاينة" : "من حساباتك المربوطة"}</span>
        </div>
        <div>
          <span className="small muted">الإعجابات والتعليقات</span>
          <b>{(totals.likes + totals.comments).toLocaleString("en-US")}</b>
          <span className="small muted">{totals.likes} إعجاب · {totals.comments} تعليق</span>
        </div>
        <div>
          <span className="small muted">المشاركات (Shares)</span>
          <b>{totals.shares.toLocaleString("en-US")}</b>
          <span className="small muted">{connected.length} منصة متصلة</span>
        </div>
      </div>

      <section className="panel">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <h2>طابور النشر والنتايج</h2>
            <p className="small muted">كل المواعيد بـ{TIMEZONES[tz] || tz} · النشر الفوري بيشتغل في نفس اللحظة</p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm outline-brand" type="button" disabled={syncing || count("published") === 0} onClick={syncAll}>
              <RefreshIcon size={14} />
              <span>{syncing ? "بنحدّث النتايج..." : "تحديث كل النتايج"}</span>
            </button>
            <Link className="btn sm" href="/settings">
              <LinkIcon size={14} />
              <span>الحسابات المربوطة ({connected.length})</span>
            </Link>
          </div>
        </div>
        {connected.length === 0 && (
          <p className="note">
            مفيش حسابات سوشيال مربوطة لسه. <Link href="/settings">اربط حساباتك من هنا</Link> (بضغطة واحدة تجريبياً أو بتوكن Meta الحقيقي) عشان تقدر تجدول وتنشر.
          </p>
        )}
        {best && <p className="note">أفضل وقت مقترح: <b>{best.slots.join(" · ")}</b>. {best.note}.</p>}
        {syncMsg && <p className="note" style={{ color: "var(--ok-text)", borderColor: "var(--ok)" }}>{syncMsg}</p>}
        <div className="row" style={{ gap: 6 }}>
          {STATUS_TABS.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={status === k} onClick={() => setStatus(k)}>{l} ({count(k)})</button>)}
        </div>
        {connected.length > 0 && (
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="chip" aria-pressed={platform === "all"} onClick={() => setPlatform("all")}>كل المنصات</button>
            {connected.map((pl) => <button key={pl} type="button" className="chip" aria-pressed={platform === pl} onClick={() => setPlatform(pl)}>{PLATFORMS.find((x) => x.id === pl)?.label || pl}</button>)}
          </div>
        )}
        {error && <p className="status err">{error}</p>}
      </section>

      {!posts.length && (
        <div className="empty">
          <h3>مفيش بوستات معتمدة لسه</h3>
          <p>اعتمد البوستات من خطة المحتوى، أو اطلب من المنسّق يجهّز أسبوع كامل.</p>
          <Link className="btn primary" href={`/brands/${brand.id}/content`}>روح لتبويب المحتوى</Link>
        </div>
      )}

      {months.map((mk) => {
        const [y, m] = mk.split("-").map(Number);
        const list = visible.filter((p) => p.month === mk);
        const first = new Date(y, m - 1, 1).getDay(), dim = new Date(y, m, 0).getDate();
        return (
          <div key={mk} className="grid2" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
            <section className="panel">
              <h3>{MONTHS[m - 1]} {y}</h3>
              <div className="cal">
                {WEEKDAYS.map((w) => <div key={w} className="h">{w}</div>)}
                {Array.from({ length: first }, (_, i) => <div key={`e${i}`} style={{ background: "none", border: 0 }} />)}
                {Array.from({ length: dim }, (_, i) => (
                  <div key={i}>
                    <span>{i + 1}</span>
                    {list.filter((p) => p.day === i + 1).map((p) => (
                      <i key={p.id} title={p.headline} style={{ background: p.status === "published" ? "var(--ok)" : p.status === "scheduled" ? "var(--brand)" : p.status === "failed" ? "var(--bad)" : "var(--granite)" }} />
                    ))}
                  </div>
                ))}
              </div>
              <p className="small muted">رمادي: معتمد ومش مجدول · بنفسجي: مجدول · أخضر: اتنشر · أحمر: فشل</p>
            </section>
            <section className="panel">
              <div className="tbl">
                <table>
                  <thead><tr><th>البوست والنتايج</th><th>الميعاد</th><th>المنصات</th><th>الحالة</th><th /></tr></thead>
                  <tbody>{list.map((p) => <QueueRow key={p.id + p.status} post={p} platforms={connected} tz={tz} best={best} onChange={update} />)}</tbody>
                </table>
              </div>
            </section>
          </div>
        );
      })}
    </>
  );
}
