"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { api, ApiError, getToken, setToken } from "@/lib/api";
import type { Me } from "@/lib/types";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import { ChartIcon, LayersIcon, LinkIcon, LogoutIcon, SparkIcon } from "./UiIcons";

const MeCtx = createContext<Me | null>(null);
export const useMe = () => useContext(MeCtx);

export default function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [health, setHealth] = useState<{ ai: string; social: string } | null>(null);
  const [error, setError] = useState("");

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

  const nav = [
    { href: "/brands", label: "البراندات", icon: <LayersIcon size={15} /> },
    { href: "/settings", label: "ربط السوشيال", icon: <LinkIcon size={15} /> },
    { href: "/ads", label: "الإعلانات", icon: <SparkIcon size={15} /> },
    { href: "/usage", label: me.is_admin ? "الاستهلاك والهامش" : "الاستهلاك", icon: <ChartIcon size={15} /> },
  ];

  return (
    <MeCtx.Provider value={me}>
      <div className="app-workspace">
        <header className="top-shell">
          <div className="wrap top">
            <Link href="/brands" aria-label="Seet" style={{ textDecoration: "none" }}>
              <Logo size={30} />
            </Link>

            <nav className="nav" aria-label="تنقل لوحة التحكم">
              {nav.map((item) => (
                <Link key={item.href} href={item.href} className={path.startsWith(item.href) ? "on" : ""}>
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              ))}
            </nav>

            <div className="spacer" />

            <div className="top-meta">
              {health && (
                <Link
                  href="/settings"
                  className={`pill ${health.ai === "live" || health.social === "live" ? "ok" : "warn"}`}
                  style={{ textDecoration: "none", color: "inherit" }}
                  title="حالة الربط والذكاء الاصطناعي"
                >
                  <span className="dot" />
                  <span>{health.ai === "live" ? "AI متصل" : "وضع تجريبي"}</span>
                </Link>
              )}
              <span className="top-company">{me.company.name}</span>
              <ThemeToggle />
              <button
                className="app-logout-btn"
                type="button"
                onClick={() => { setToken(null); window.location.href = "/login"; }}
                aria-label="تسجيل الخروج"
              >
                <LogoutIcon size={14} />
                <span>خروج</span>
              </button>
            </div>
          </div>
        </header>
        <div className="wrap app-container">
          <main>{children}</main>
        </div>
      </div>
    </MeCtx.Provider>
  );
}
