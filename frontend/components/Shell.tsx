"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { api, ApiError, getToken, setToken } from "@/lib/api";
import type { Brand, Me } from "@/lib/types";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import { BarsIcon, BookIcon, FlameIcon, GaugeIcon, GridIcon, LayersIcon, LinkIcon, LogoutIcon, MegaphoneIcon, MoreIcon, PaletteIcon, PathIcon, ReelIcon, SendIcon } from "./UiIcons";

const MeCtx = createContext<Me | null>(null);
export const useMe = () => useContext(MeCtx);

export default function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [health, setHealth] = useState<{ ai: string; social: string } | null>(null);
  const [error, setError] = useState("");
  const [menu, setMenu] = useState(false);
  const [brand, setBrand] = useState<{ id: string; name: string } | null>(null);
  const urlBrand = path?.match(/^\/brands\/([^/]+)/)?.[1];

  // The sidebar keeps the last brand you worked on, so the daily links stay one tap away on every page.
  useEffect(() => {
    if (!getToken()) return;
    const remembered = () => { try { return localStorage.getItem("seet.brand") || ""; } catch { return ""; } };
    api<Brand[]>("/api/brands").then((all) => {
      const b = all.find((x) => x.id === (urlBrand || remembered())) || (urlBrand ? null : all[0]);
      setBrand(b ? { id: b.id, name: b.name || "براند جديد" } : null);
      if (b) try { localStorage.setItem("seet.brand", b.id); } catch {}
    }).catch(() => {});
  }, [urlBrand, path]);
  useEffect(() => setMenu(false), [path]);

  useEffect(() => {
    if (!getToken()) {
      const next = path && path !== "/login" ? `?next=${encodeURIComponent(path)}` : "";
      window.location.href = `/login${next}`;
      return;
    }
    api<Me>("/api/auth/me").then(setMe).catch((e: ApiError) => {
      if (e.status === 401) {
        setToken(null);
        const next = path && path !== "/login" ? `?next=${encodeURIComponent(path)}` : "";
        window.location.href = `/login${next}`;
      } else setError(e.message);
    });
    api("/api/health").then(setHealth).catch(() => {});
  }, [router, path]);

  if (!me) {
    return (
      <div className="wrap" style={{ padding: 24 }}>
        {error
          ? <div className="empty"><p className="err">{error}</p><button className="btn primary" type="button" onClick={() => window.location.reload()}>جرّب تاني</button></div>
          : <div style={{ display: "grid", gap: 16 }} aria-busy="true" aria-label="بنحمّل"><div className="skeleton" style={{ height: 56 }} /><div className="skeleton" style={{ height: 180 }} /><div className="skeleton" style={{ height: 180 }} /></div>}
      </div>
    );
  }

  const at = (suffix: string) => (brand ? `/brands/${brand.id}${suffix}` : "/brands");
  const groups: [string, [string, string, React.ReactNode][]][] = brand ? [
    ["الشغل اليومي", [[at("/content"), "المحتوى", <GridIcon key="i" />], [at("/studio"), "الريلز", <ReelIcon key="i" />], [at("/trends"), "أفكار التريند", <FlameIcon key="i" />]]],
    ["النتايج", [[at("/publish"), "النشر", <SendIcon key="i" size={20} />], [at("/ads"), "الإعلانات", <MegaphoneIcon key="i" />], [at("/reports"), "التقارير", <BarsIcon key="i" />]]],
    ["أساس البراند", [[at("/discovery"), "الدراسة", <BookIcon key="i" />], [at("/strategy"), "الاستراتيجية", <PathIcon key="i" />], [at(""), "الهوية", <PaletteIcon key="i" />]]],
  ] : [];
  const account: [string, string, React.ReactNode][] = [
    ["/brands", "كل البراندات", <LayersIcon key="i" size={20} />], ["/settings", "ربط السوشيال", <LinkIcon key="i" size={20} />],
    ["/ads", "حساب الإعلانات", <MegaphoneIcon key="i" />], ["/usage", me.is_admin ? "الاستهلاك والهامش" : "الاستهلاك", <GaugeIcon key="i" />],
  ];
  const link = ([href, label, icon]: [string, string, React.ReactNode]) => (
    <Link key={href + label} href={href} className="side-link" aria-current={path === href ? "page" : undefined}>{icon}<span>{label}</span></Link>
  );
  const bottom = brand ? [groups[0][1][0], groups[0][1][1], groups[1][1][0], groups[1][1][2]] : account.slice(0, 2);

  return (
    <MeCtx.Provider value={me}>
      <div className="app-workspace ws">
        <aside className={`side ${menu ? "open" : ""}`} id="side">
          <Link href="/brands" aria-label="صيت" className="side-logo"><Logo size={30} /></Link>
          {brand && (
            <Link href="/brands" className="side-brand" title="غيّر البراند">
              <span className="side-av" aria-hidden="true">{brand.name.replace(/^ال/, "").slice(0, 1)}</span>
              <b>{brand.name}</b><small>تغيير</small>
            </Link>
          )}
          <nav aria-label="القايمة الرئيسية">
            {groups.map(([title, items]) => <div key={title}><p className="side-title">{title}</p>{items.map(link)}</div>)}
            <div className="side-account">{account.map(link)}</div>
          </nav>
          <div className="side-foot">
            {health && health.ai !== "live" && <Link href="/settings" className="tag warn" title="مفاتيح الـ AI مش متظبطة، فالمحتوى تجريبي">وضع تجريبي</Link>}
            <span className="small muted">{me.company.name}</span>
            <div className="row" style={{ gap: 6 }}>
              <ThemeToggle />
              <button className="app-logout-btn" type="button" onClick={() => { setToken(null); window.location.href = "/login"; }}><LogoutIcon size={16} /><span>خروج</span></button>
            </div>
          </div>
        </aside>
        {menu && <button type="button" className="side-veil" aria-label="اقفل القايمة" onClick={() => setMenu(false)} />}
        <div className="ws-main">
          <main>{children}</main>
        </div>
        <nav className="bottombar noprint" aria-label="التنقل السريع">
          {bottom.map(link)}
          <button type="button" className="side-link" aria-expanded={menu} aria-controls="side" onClick={() => setMenu(!menu)}><MoreIcon /><span>المزيد</span></button>
        </nav>
      </div>
    </MeCtx.Provider>
  );
}
