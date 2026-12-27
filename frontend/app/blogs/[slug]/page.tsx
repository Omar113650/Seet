"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import PublicFooter from "@/components/PublicFooter";
import PublicNav from "@/components/PublicNav";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, CopyIcon, HeartIcon } from "@/components/UiIcons";
import { ARTICLES } from "@/lib/siteData";

export default function ArticleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const article = ARTICLES.find((a) => a.slug === slug) || ARTICLES[0];
  const related = ARTICLES.filter((a) => a.slug !== article.slug).slice(0, 3);
  const [fav, setFav] = useState(true);
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  async function shareCopy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  return (
    <div className="pub-shell">
      <PublicNav />
      <main className="wrap" style={{ paddingBlock: "36px 64px", gap: 28 }}>
        <Link href="/blogs" className="small" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}>
          <ArrowRightIcon size={15} />
          <span>الرجوع لكل المقالات</span>
        </Link>

        {/* Editorial Hero Banner with Real Cover Image */}
        <section className="art-hero-photo anim-1" style={{ background: article.accent }}>
          {!imgFailed && (
            <img
              src={article.image}
              alt={article.title}
              className="art-hero-bg"
              onError={() => setImgFailed(true)}
            />
          )}
          <div className="art-hero-overlay" />
          <div className="art-hero-content">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span className="tag" style={{ background: "rgba(7,7,7,0.62)", color: "#F1F1F1", borderColor: "rgba(241,241,241,0.2)" }}>
                {article.category}
              </span>
              <button
                type="button"
                className={`btn sm ${fav ? "primary" : "white"}`}
                onClick={() => setFav((v) => !v)}
              >
                <HeartIcon size={14} filled={fav} />
                <span>{fav ? "مضاف للمفضلة" : "أضف للمفضلة"}</span>
              </button>
            </div>
            <h1 style={{ fontSize: "clamp(26px, 4vw, 42px)", color: "#F1F1F1" }}>{article.title}</h1>
            <p className="small" style={{ color: "rgba(241,241,241,0.88)" }}>
              {article.date} · بقلم {article.author} · {article.readMinutes} دقائق قراءة
            </p>
          </div>
        </section>

        <div className="art-layout anim-2">
          <article className="panel" style={{ gap: 24 }}>
            <p style={{ fontSize: 17.5, color: "var(--muted)", lineHeight: 1.85 }}>{article.excerpt}</p>
            {article.sections.map((sec) => (
              <section key={sec.id} id={sec.id} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <h2 style={{ fontSize: 23 }}>{sec.heading}</h2>
                {sec.paragraphs.map((p, i) => <p key={i} style={{ fontSize: 15.5, lineHeight: 1.9 }}>{p}</p>)}
                {sec.highlight && <div className="art-highlight">{sec.highlight}</div>}
              </section>
            ))}
          </article>

          <aside className="art-toc">
            <div className="art-share">
              <h3>شارك المقال مع فريقك</h3>
              <p className="small" style={{ color: "rgba(241,241,241,0.9)" }}>
                انسخ الرابط وشاركه مع أصحاب المشاريع أو فريق التسويق.
              </p>
              <button type="button" className="btn white sm" onClick={shareCopy}>
                {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                <span>{copied ? "اتنسخ الرابط" : "انسخ رابط المقال"}</span>
              </button>
            </div>

            <div className="panel">
              <h3>في هذا المقال</h3>
              <nav className="art-toc-list">
                {article.sections.map((sec) => (
                  <a key={sec.id} href={`#${sec.id}`}>{sec.heading}</a>
                ))}
              </nav>
            </div>
          </aside>
        </div>

        <section style={{ display: "flex", flexDirection: "column", gap: 18, borderTop: "1px solid var(--line)", paddingTop: 32 }}>
          <h2>مقالات مقترحة</h2>
          <div className="journal-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))" }}>
            {related.map((r) => (
              <Link key={r.slug} href={`/blogs/${r.slug}`} className="journal-card">
                <div className="journal-card-media">
                  <div className="journal-cover" style={{ background: r.accent }}>
                    <img src={r.image} alt={r.title} loading="lazy" />
                  </div>
                </div>
                <div className="journal-card-body">
                  <span className="tag gold" style={{ alignSelf: "flex-start" }}>{r.category}</span>
                  <h3>{r.title}</h3>
                  <div className="journal-meta">
                    <span>{r.date} · {r.readMinutes} دقائق</span>
                    <span className="journal-read"><span>اقرأ</span><ArrowLeftIcon size={14} /></span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
