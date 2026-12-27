"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getToken } from "@/lib/api";
import Logo from "./Logo";
import ScrollProgress from "./ScrollProgress";
import ThemeToggle from "./ThemeToggle";
import { UserIcon } from "./UiIcons";

const NAV_ITEMS = [
  { href: "/", label: "الرئيسية" },
  { href: "/services", label: "الخدمات" },
  { href: "/blogs", label: "المقالات" },
  { href: "/about", label: "عن صيت" },
  { href: "/contact", label: "تواصل معنا" },
];

export default function PublicNav() {
  const path = usePathname();
  const [authed, setAuthed] = useState(false);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setAuthed(!!getToken());
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header className={`brz-nav-wrap ${scrolled ? "scrolled" : ""}`}>
      <ScrollProgress />
      <div className="wrap">
        <div className="brz-nav">
          <div className="row" style={{ gap: 10 }}>
            <button
              type="button"
              className="pub-burger"
              aria-label="فتح القائمة"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
                {open ? <path d="M18 6L6 18M6 6l12 12" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
            <Logo size={40} href="/" />
          </div>

          <nav className="brz-links" aria-label="التنقل الرئيسي">
            {NAV_ITEMS.map((item) => (
              <Link key={item.href} href={item.href} className={isActive(item.href) ? "active" : ""}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="brz-nav-actions">
            <ThemeToggle />
            <Link className="brz-login-pill" href={authed ? "/brands" : "/login"}>
              <UserIcon size={15} />
              <span>{authed ? "لوحة التحكم" : "دخول"}</span>
            </Link>
            {!authed && (
              <Link className="btn primary sm brz-nav-cta" href="/register">
                ابدأ مجاناً
              </Link>
            )}
          </div>
        </div>

        <div className={`pub-drawer ${open ? "open" : ""}`}>
          {NAV_ITEMS.map((item) => (
            <Link key={item.href} href={item.href} className={isActive(item.href) ? "active" : ""} onClick={() => setOpen(false)}>
              {item.label}
            </Link>
          ))}
          <Link href={authed ? "/brands" : "/login"} onClick={() => setOpen(false)}>
            {authed ? "لوحة التحكم" : "تسجيل الدخول"}
          </Link>
        </div>
      </div>
    </header>
  );
}
