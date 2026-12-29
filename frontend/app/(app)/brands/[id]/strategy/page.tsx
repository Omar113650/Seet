"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useBrand } from "@/components/BrandFrame";
import { api, waitJob } from "@/lib/api";
import { palette } from "@/lib/render";
import type { Job, Strategy } from "@/lib/types";

/** One readable sentence, so the page opens with a line and not a paragraph. The full text is in the PDF. */
const firstSentence = (full: string) => {
  const t = full.trim().replace(/^(خطة|استراتيجية)[^:.،]{0,40}:\s*/, "");
  const end = t.match(/^.{12,}?[.؟!](?=\s|$)/)?.[0] || t;
  const short = end.length <= 120 ? end : end.slice(0, 120).replace(/[،,][^،,]*$|\s\S*$/, "");
  return short.replace(/[.،,\s]+$/, "");
};
const daysSince = (day: string) => { const t = Date.parse(day); return Number.isNaN(t) ? 0 : (Date.now() - t) / 86_400_000; };
/** The page of the app where a step gets done. */
const whereTo = (t: string): [string, string] | null =>
  /إعلان|حملة|ممول/.test(t) ? ["ads", "افتح الإعلانات"] : /ريل|فيديو|صوّر|تصوير/.test(t) ? ["studio", "افتح الريلز"] : /تريند/.test(t) ? ["trends", "افتح التريند"]
  : /بوست|محتوى|منشور|ستوري|صور|انشر|نشر/.test(t) ? ["content", "افتح المحتوى"] : /ربط|اربط|حساب|بايو/.test(t) ? ["publish", "افتح النشر"] : null;

const PRIORITY: Record<string, [string, string]> = { high: ["أولوية عالية", "ok"], medium: ["أولوية متوسطة", "gold"], low: ["أولوية أقل", ""] };
const SWOT: [keyof Strategy["diagnosis"], string][] = [
  ["strengths", "نقاط القوة"], ["weaknesses", "نقاط الضعف"], ["opportunities", "الفرص"], ["threats", "التهديدات"],
];

function List({ items }: { items: string[] }) {
  return items.length ? <ul className="clean">{items.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="small muted">—</p>;
}

export default function StrategyPage() {
  const { brand } = useBrand();
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [shown, setShown] = useState<number | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const key = `seet-steps-${brand.id}`;
  useEffect(() => { try { setDone(JSON.parse(localStorage.getItem(key) || "[]")); } catch { setDone([]); } }, [key]);
  const st = brand.strategy;
  const base = `/brands/${brand.id}`;

  if (!st) {
    return (
      <div className="empty">
        <h2>لسه مفيش استراتيجية</h2>
        <p>جاوب على أسئلة الدراسة، والـ AI هيكتبلك خطة 90 يوم مفصّلة على مشروعك: الجمهور، المنصات، أنواع المحتوى، الميزانية، والأهداف.</p>
        <Link className="btn primary" href={`${base}/discovery`}>ابدأ الدراسة</Link>
      </div>
    );
  }

  const pal = brand.dna ? palette(brand.dna) : null;
  const colors = pal ? [pal.primary, pal.accent, pal.secondary, "#635766"] : ["#C109D9", "#BC6ECC", "#38D39F", "#635766"];
  const money = (n: number) => `${n.toLocaleString("en-US")} ${st.currency}`;

  async function makeContent() {
    setBusy("بنجهز محتوى الشهر الجاي على أساس الاستراتيجية…"); setError("");
    try {
      const now = new Date();
      const d = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      await waitJob(await api<Job>(`/api/brands/${brand.id}/calendar`, { body: { year: d.getFullYear(), month: d.getMonth() + 1 } }));
      router.push(`${base}/content`);  // the content page opens on next month
    } catch (e: any) { setError(e.message); setBusy(""); }
  }

  const phase = Math.min(st.roadmap.length - 1, Math.max(0, Math.floor(daysSince(st.created_at) / 30)));
  const now = st.roadmap[phase], open = shown ?? phase, seen = st.roadmap[open];
  const who = st.personas[0];
  const goal = st.kpis[0] || st.roadmap.at(-1)?.kpis[0];
  const todo = [...new Set([...(phase === 0 ? st.quick_wins : []), ...now.actions])];
  const left = todo.filter((t) => !done.includes(t)), steps = [...left.slice(0, 3)];
  const toggle = (t: string) => {
    const next = done.includes(t) ? done.filter((x) => x !== t) : [...done, t];
    setDone(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode: the tick just isn't kept */ }
  };
  const print = () => { root.current?.querySelectorAll("details").forEach((d) => { d.open = true; }); window.print(); };

  return (
    <div className="strategy" ref={root}>
      <header className="st-head">
        <div>
          <p className="eyebrow">استراتيجية {brand.name} · 90 يوم</p>
          <h1>{firstSentence(st.summary)}</h1>
        </div>
        <div className="row noprint" style={{ gap: 8 }}>
          <button className="btn primary" type="button" disabled={!!busy || !brand.dna} onClick={makeContent}>جهّز محتوى الشهر الجاي</button>
          <button className="btn" type="button" onClick={print}>نزّل الخطة كاملة PDF</button>
          <Link className="btn" href={`${base}/discovery`}>عدّل الإجابات</Link>
        </div>
        {(busy || error) && <p className={`status ${error ? "err" : ""}`} aria-live="polite">{error || busy}</p>}
      </header>

      <div className="st-trio">
        {who && <section><p className="eyebrow">بنكلّم مين</p><h2>{who.name}{who.age && <span> · {who.age}</span>}</h2><p>{firstSentence(who.description)}</p></section>}
        <section><p className="eyebrow">بنقول إيه</p><h2>{who?.message || firstSentence(st.positioning.statement)}</h2>{st.positioning.usp[0] && <p>{st.positioning.usp[0]}</p>}</section>
        {goal && <section><p className="eyebrow">عاوزين نوصل لإيه</p><h2>{goal.target}</h2><p>{goal.name}</p></section>}
      </div>

      <section className="st-now">
        <h2>اعمل ده دلوقتي</h2>
        {steps.length ? (
          <ul>
            {steps.map((t) => { const go = whereTo(t); return (
              <li key={t}>
                <label><input type="checkbox" checked={false} onChange={() => toggle(t)} /><span>{t}</span></label>
                {go && <Link className="btn sm noprint" href={`${base}/${go[0]}`}>{go[1]}</Link>}
              </li>
            ); })}
          </ul>
        ) : <p>خلّصت خطوات المرحلة دي. جهّز محتوى الشهر الجاي وكمّل.</p>}
        {todo.length > 0 && <p className="small muted">{todo.length - left.length} من {todo.length} خلصوا في المرحلة دي{done.some((t) => todo.includes(t)) && <> · <button type="button" className="linkbtn noprint" onClick={() => { const last = [...done].reverse().find((t) => todo.includes(t)); if (last) toggle(last); }}>رجّع آخر خطوة</button></>}</p>}
      </section>

      <section>
        <div className="st-phases" role="group" aria-label="مراحل الخطة">
          {st.roadmap.map((r, i) => (
            <button key={r.phase} type="button" aria-pressed={i === open} data-state={i < phase ? "past" : i === phase ? "now" : "next"} onClick={() => setShown(i)}>
              <small>{i === phase ? "إحنا هنا" : `الشهر ${["الأول", "التاني", "التالت"][i] || i + 1}`}</small><b>{r.phase.replace(/^الشهر \S+\s*[·:،-]\s*/, "")}</b>
            </button>
          ))}
        </div>
        <div className="st-phase">
          <p><b>{seen.goal}</b></p>
          <List items={seen.actions} />
          {seen.kpis.length > 0 && <p className="small muted">نعرف إننا وصلنا لما: {seen.kpis.map((k) => `${k.name} ${k.target}`).join("، ")}</p>}
        </div>
        <div className="printonly">{st.roadmap.map((r) => <div key={r.phase} className="st-phase"><b>{r.phase}: {r.goal}</b><List items={r.actions} /></div>)}</div>
      </section>

      {st.last_report_update && <p className="note" style={{ color: "var(--fg)" }}><b>اتحدّثت من تقرير {st.last_report_update.month}:</b> {st.last_report_update.note}</p>}

      <div className="st-more">
        <details><summary><b>العميل ورسالتنا</b><span>مين بيشتري، بيتردد ليه، وإيه اللي بيميزنا</span></summary><div>
          <div className="st-block">
        <h3>العملاء اللي بنكلمهم</h3>
        <div className="grid3">
          {st.personas.map((p) => (
            <div key={p.name} className="card">
              <div className="row" style={{ justifyContent: "space-between" }}><b style={{ fontSize: 17 }}>{p.name}</b><span className="tag">{p.age}</span></div>
              <p className="small">{p.description}</p>
              <div className="f"><span>بيوجعه</span><List items={p.pains} /></div>
              <div className="f"><span>بيحركه</span><List items={p.motivations} /></div>
              <div className="f"><span>بيتردد بسبب</span><List items={p.objections} /></div>
              <div className="meta">{p.where.map((w) => <span key={w} className="tag">{w}</span>)}</div>
              <p className="note" style={{ color: "var(--fg)" }}>«{p.message}»</p>
            </div>
          ))}
        </div>
</div>
          <div className="st-block">
        <h3>التموضع: إحنا مين في دماغ العميل</h3>
        <p className="note" style={{ color: "var(--fg)", fontSize: 15 }}>{st.positioning.statement}</p>
        <div className="grid2">
          <div className="f"><span>اللي بيميزنا</span><List items={st.positioning.usp} /></div>
          <div className="f"><span>الأدلة اللي هنوريها في المحتوى</span><List items={st.positioning.proof_points} /></div>
        </div>
</div>
        </div></details>
        <details><summary><b>المحتوى والمنصات</b><span>{st.channels.map((c) => c.platform).join("، ")} · {st.content_pillars.length} أنواع محتوى</span></summary><div>
          <div className="st-block">
        <h3>أعمدة المحتوى</h3>
        <div className="bar" style={{ height: 16 }} aria-hidden>
          {st.content_pillars.map((p, i) => <i key={p.name} style={{ width: `${p.share}%`, background: colors[i % colors.length] }} />)}
        </div>
        <div className="grid2">
          {st.content_pillars.map((p, i) => (
            <div key={p.name} className="card">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <b><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: colors[i % colors.length], marginInlineEnd: 6 }} />{p.name}</b>
                <span className="tag gold">{p.share}%</span>
              </div>
              <p className="small muted">{p.goal}</p>
              <List items={p.examples} />
            </div>
          ))}
        </div>
</div>
          <div className="st-block">
        <h3>المنصات ودور كل واحدة</h3>
        <div className="tbl"><table>
          <thead><tr><th>المنصة</th><th>دورها</th><th className="num">بوست في الأسبوع</th><th>الأشكال</th><th>ليه</th></tr></thead>
          <tbody>{st.channels.map((c) => (
            <tr key={c.platform}>
              <td><b>{c.platform}</b><br /><span className={`tag ${PRIORITY[c.priority][1]}`}>{PRIORITY[c.priority][0]}</span></td>
              <td>{c.role}</td><td className="num">{c.posts_per_week}</td><td>{c.formats.join("، ")}</td><td className="small">{c.why}</td>
            </tr>
          ))}</tbody>
        </table></div>
</div>
        </div></details>
        <details><summary><b>الميزانية والأهداف</b><span>{st.budget.monthly_total > 0 ? `${money(st.budget.monthly_total)} في الشهر` : "من غير إعلانات ممولة"}</span></summary><div>
          <div className="st-block">
          <h3>الميزانية الشهرية</h3>
          <div className="kpi"><div><span className="small muted">الإجمالي المقترح</span><b>{st.budget.monthly_total > 0 ? money(st.budget.monthly_total) : "من غير إعلانات ممولة"}</b></div></div>
          {st.budget.split.map((b) => (
            <div key={b.item} className="row" style={{ justifyContent: "space-between" }}>
              <span>{b.item}{b.note && <span className="small muted"> · {b.note}</span>}</span>
              <span className="tag">{b.pct}%{st.budget.monthly_total > 0 && ` · ${money(Math.round(st.budget.monthly_total * b.pct / 100))}`}</span>
            </div>
          ))}
          {st.budget.note && <p className="note">{st.budget.note}</p>}
</div>
          <div className="st-block">
        <h3>هنقيس النجاح بإيه</h3>
        <div className="tbl"><table>
          <thead><tr><th>المؤشر</th><th>الهدف</th><th>ليه</th></tr></thead>
          <tbody>{st.kpis.map((k) => <tr key={k.name}><td><b>{k.name}</b></td><td>{k.target}</td><td className="small">{k.why}</td></tr>)}</tbody>
        </table></div>
        <p className="small muted">الأهداف دي مبنية على الأرقام اللي انت قلتها. مفيش أرقام سوق متألفة، ولو مدّيتش رقم حالي فالهدف مبدئي ونعدّله بعد أول شهر.</p>
</div>
          {st.offers.length > 0 && (
          <div className="st-block">
            <h3>عروض مقترحة</h3>
            {st.offers.map((o) => <div key={o.title} className="card"><b>{o.title}</b><p className="small">{o.description}</p><span className="tag gold">{o.when}</span></div>)}
          </div>
        )}
        </div></details>
        <details><summary><b>التشخيص والمنافسين</b><span>نقاط القوة والضعف، وإزاي نكسب</span></summary><div>
          <div className="st-block">
        <h3>تشخيص الوضع الحالي</h3>
        <div className="grid2 swot">
          {SWOT.map(([k, t]) => <div key={k} className={`card ${k}`}><b>{t}</b><List items={st.diagnosis[k]} /></div>)}
        </div>
</div>
          {st.competitors.length > 0 && (
          <div className="st-block">
            <h3>إزاي نكسب المنافسين</h3>
            {st.competitors.map((c) => (
              <div key={c.name} className="card"><b>{c.name}</b><p className="small muted">نقطة قوتهم: {c.their_strength}</p><p className="small">زاويتنا: {c.our_angle}</p></div>
            ))}
          </div>
        )}
          {st.risks.length > 0 && (
        <div className="st-block">
          <h3>مخاطر وإزاي نتعامل معاها</h3>
          <div className="tbl"><table>
            <thead><tr><th>الخطر</th><th>الحل</th></tr></thead>
            <tbody>{st.risks.map((r) => <tr key={r.risk}><td>{r.risk}</td><td>{r.mitigation}</td></tr>)}</tbody>
          </table></div>
        </div>
      )}
        </div></details>
      </div>
      <p className="printonly">{st.summary}</p>
    </div>
  );
}
