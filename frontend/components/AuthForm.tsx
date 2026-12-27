"use client";

import Link from "next/link";
import { useState } from "react";
import { api, setToken } from "@/lib/api";
import BrancherzArt from "./BrancherzArt";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import { ArrowRightIcon } from "./UiIcons";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [form, setForm] = useState({ company_name: "", name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const fd = new FormData(e.currentTarget);
      const email = ((fd.get("email") as string) || form.email || "").trim();
      const password = (fd.get("password") as string) || form.password || "";
      const company_name = ((fd.get("company_name") as string) || form.company_name || "").trim();
      const name = ((fd.get("name") as string) || form.name || "").trim();

      const body = mode === "login"
        ? { email, password }
        : { company_name, name, email, password };

      const res = await api<{ token: string }>(`/api/auth/${mode}`, { body });
      setToken(res.token);
      const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
      const target = params?.get("next") || params?.get("redirect") || "/brands";
      window.location.href = target;
    } catch (err: any) {
      setError(err.message || "حدث خطأ غير متوقع");
      setBusy(false);
    }
  }

  return (
    <div className="pub-shell">
      <header className="brz-nav-wrap">
        <div className="wrap brz-nav">
          <Logo size={34} href="/" />
          <div className="brz-nav-actions">
            <ThemeToggle />
            <Link href="/" className="brz-login-pill">
              <ArrowRightIcon size={15} />
              <span>الرجوع للرئيسية</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="wrap">
        <div className="brz-auth-grid">
          <form className="panel auth anim-1" onSubmit={submit}>
            <div>
              <p className="eyebrow">{mode === "login" ? "أهلاً بعودتك في Seet" : "ابدأ مجاناً في دقايق"}</p>
              <h1 style={{ marginTop: 8, fontSize: 28 }}>
                {mode === "login" ? "تسجيل الدخول" : "حساب جديد لشركتك"}
              </h1>
              <p className="small muted" style={{ marginTop: 6 }}>
                {mode === "login"
                  ? "ادخل لبرانداتك وفريق الـ 10 وكلاء والمنسّق بتاعك."
                  : "اعمل حساب شركتك وجرّب الدراسة والاستراتيجية والهوية مجاناً."}
              </p>
            </div>

            {mode === "register" && (
              <>
                <label className="f" htmlFor="company">
                  اسم الشركة
                  <input id="company" name="company_name" type="text" required minLength={2} value={form.company_name} onChange={set("company_name")} placeholder="مثلاً: استوديو نور" />
                </label>
                <label className="f" htmlFor="name">
                  اسمك
                  <input id="name" name="name" type="text" value={form.name} onChange={set("name")} placeholder="اسمك الكامل" />
                </label>
              </>
            )}
            <label className="f" htmlFor="email">
              الإيميل
              <input id="email" name="email" type="email" required value={form.email} onChange={set("email")} autoComplete="email" placeholder="you@company.com" />
            </label>
            <label className="f" htmlFor="password">
              كلمة السر{mode === "register" ? " (8 حروف على الأقل)" : ""}
              <input id="password" name="password" type="password" required minLength={mode === "register" ? 8 : 1} value={form.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} />
            </label>

            <button className="btn primary lg" type="submit" disabled={busy}>
              {busy ? "جاري الدخول..." : mode === "login" ? "دخول للوحة التحكم" : "اعمل الحساب وابدأ"}
            </button>

            {error && <p className="status err">{error}</p>}

            <p className="small muted" style={{ textAlign: "center" }}>
              {mode === "login" ? <>معندكش حساب؟ <Link href="/register">اعمل حساب جديد</Link></> : <>عندك حساب؟ <Link href="/login">سجّل دخول</Link></>}
            </p>
          </form>

          <div className="brz-auth-visual anim-art" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
            <BrancherzArt name="hero-falcon" alt="Seet - فريق التسويق بالذكاء الاصطناعي" className="brz-hero-art" />
            <div className="brz-hala-stack" style={{ alignItems: "center" }}>
              <span className="brz-hala-ar" style={{ fontSize: 44 }}>
                هلا<span className="dot1">.</span><span className="dot2">.</span>
              </span>
            </div>
            <p className="small muted" style={{ maxWidth: 380 }}>
              منسّق واحد + 10 وكلاء تسويق متخصصين جاهزين يكبّروا صيت براندك بالعربي.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
