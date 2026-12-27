"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import PublicFooter from "@/components/PublicFooter";
import PublicNav from "@/components/PublicNav";
import Reveal from "@/components/Reveal";
import { ArrowLeftIcon, HeartIcon } from "@/components/UiIcons";
import { ARTICLES, type Article } from "@/lib/siteData";

const FAV_KEY = "seet.fav_articles";

function ArticleCover({ article, className = "" }: { article: Article; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`journal-cover ${className}`} style={{ background: article.accent }}>
      {!failed && (
        <img
          src={article.image}
          alt={article.title}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export default function BlogsPage() {
  const [favs, setFavs] = useState<string[]>([ARTICLES[0].slug]);
  const [category, setCategory] = useState("الكل");
  const [query, setQuery] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(FAV_KEY) || localStorage.getItem("egbrand.fav_articles");
      if (saved) setFavs(JSON.parse(saved));
    } catch {}
  }, []);

  function toggleFav(slug: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const next = favs.includes(slug) ? favs.filter((s) => s !== slug) : [...favs, slug];
    setFavs(next);
    try { localStorage.setItem(FAV_KEY, JSON.stringify(next)); } catch {}
  }

  const categories = useMemo(
    () => ["الكل", ...Array.from(new Set(ARTICLES.map((a) => a.category))), `المفضلة (${favs.length})`],
    [favs.length],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ARTICLES.filter((a) => {
      if (category.startsWith("المفضلة") && !favs.includes(a.slug)) return false;
      if (category !== "الكل" && !category.startsWith("المفضلة") && a.category !== category) return false;
      if (!q) return true;
      return `${a.title} ${a.excerpt} ${a.category}`.toLowerCase().includes(q);
    });
  }, [category, favs, query]);

  const showFeatured = category === "الكل" && !query.trim() && filtered.length > 0;
  const featured = showFeatured ? filtered[0] : null;
  const gridItems = showFeatured ? filtered.slice(1) : filtered;

  return (
    <div className="pub-shell">
      <PublicNav />
      <main className="wrap journal-page">
        {/* Clean Editorial Header */}
        <header className="journal-head anim-1">
          <div>
            <p className="eyebrow">المدونة والأفكار · <bdi>Seet Journal</bdi></p>
            <h1 className="glow-title" style={{ marginTop: 8 }}>مقالات عملية لتكبير براندك</h1>
            <p className="muted" style={{ maxWidth: 620, marginTop: 8 }}>
              أدلة مختصرة في الاستراتيجية، الريلز العربية، التريند، وإدارة براندات أكتر بالذكاء الاصطناعي في مصر والخليج.
            </p>
          </div>
          <div className="journal-search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في المقالات..."
              aria-label="ابحث في المقالات"
            />
          </div>
        </header>

        {/* Category Filter Toolbar */}
        <div className="journal-filters anim-2" role="group" aria-label="تصنيفات المقالات">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className="chip"
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Featured Split Editorial Card */}
        {featured && (
          <Reveal>
            <Link href={`/blogs/${featured.slug}`} className="journal-featured">
              <div className="journal-featured-media">
                <ArticleCover article={featured} />
                <button
                  type="button"
                  className={`bento-heart journal-fav-float ${favs.includes(featured.slug) ? "fav" : ""}`}
                  aria-label="إضافة للمفضلة"
                  onClick={(e) => toggleFav(featured.slug, e)}
                >
                  <HeartIcon size={16} filled={favs.includes(featured.slug)} />
                </button>
              </div>
              <div className="journal-featured-body">
                <div className="row" style={{ gap: 8 }}>
                  <span className="tag gold">مقال مميز</span>
                  <span className="tag">{featured.category}</span>
                </div>
                <h2>{featured.title}</h2>
                <p className="muted">{featured.excerpt}</p>
                <div className="journal-meta">
                  <span>{featured.author} · {featured.date} · {featured.readMinutes} دقائق قراءة</span>
                  <span className="journal-read">
                    <span>اقرأ المقال</span>
                    <ArrowLeftIcon size={15} />
                  </span>
                </div>
              </div>
            </Link>
          </Reveal>
        )}

        {/* Organized Vertical Editorial List */}
        {gridItems.length === 0 ? (
          <div className="empty">
            <h3>مفيش مقالات مطابقة</h3>
            <p>جرّب كلمة بحث تانية أو اختار تصنيف «الكل».</p>
            <button type="button" className="btn sm primary" onClick={() => { setCategory("الكل"); setQuery(""); }}>
              عرض كل المقالات
            </button>
          </div>
        ) : (
          <div className="journal-list">
            {gridItems.map((a, idx) => {
              const isFav = favs.includes(a.slug);
              const num = String(showFeatured ? idx + 2 : idx + 1).padStart(2, "0");
              return (
                <Reveal key={a.slug} delay={idx * 45}>
                  <Link href={`/blogs/${a.slug}`} className="journal-row-card">
                    <div className="journal-row-media">
                      <ArticleCover article={a} />
                      <button
                        type="button"
                        className={`bento-heart journal-fav-float ${isFav ? "fav" : ""}`}
                        aria-label="إضافة للمفضلة"
                        onClick={(e) => toggleFav(a.slug, e)}
                      >
                        <HeartIcon size={15} filled={isFav} />
                      </button>
                    </div>
                    <div className="journal-row-body">
                      <div className="row" style={{ gap: 8 }}>
                        <span className="zig-num" dir="ltr">{num}</span>
                        <span className="tag gold">{a.category}</span>
                      </div>
                      <h3>{a.title}</h3>
                      <p className="muted">{a.excerpt}</p>
                      <div className="journal-meta">
                        <span>{a.author} · {a.date} · {a.readMinutes} دقائق قراءة</span>
                        <span className="journal-read">
                          <span>اقرأ المقال</span>
                          <ArrowLeftIcon size={15} />
                        </span>
                      </div>
                    </div>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
