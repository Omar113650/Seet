"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import Logo from "./Logo";
import { ArrowDownIcon, ChevronDownIcon, MailIcon, PhoneIcon, PinIcon, SparkIcon } from "./UiIcons";

function SocialCircles({ onBrand = false }: { onBrand?: boolean }) {
  const cls = `brz-soc-btn ${onBrand ? "on-brand" : ""}`;
  return (
    <div className="row" style={{ gap: 8 }}>
      <a href="#footer" className={cls} aria-label="LinkedIn" onClick={(e) => e.preventDefault()}>in</a>
      <a href="#footer" className={cls} aria-label="Facebook" onClick={(e) => e.preventDefault()}>f</a>
      <a href="#footer" className={cls} aria-label="Instagram" onClick={(e) => e.preventDefault()}>IG</a>
    </div>
  );
}

/** Exact Brancherz Home Bottom: Full-Width Rich Vivid Mulberry "READY TO GROW?" Block + Integrated 2-Row Footer */
export function GrowCtaFooter() {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const r = await api<{ message: string }>("/api/public/leads", {
        body: { email, phone, source: "portfolio", consent },
      });
      setMsg(r.message || "وصلتنا بياناتك! هنبعتلك ملف الأعمال والديمو.");
      setEmail("");
      setPhone("");
    } catch (e: any) {
      setErr(e.message || "اتأكد من الإيميل وجرب تاني.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="brz-grow-outer" id="footer">
      <div className="wrap brz-grow-inner">
        <div className="brz-grow-split">
          <div className="brz-grow-copy">
            <span className="brz-grow-kicker">
              <SparkIcon size={14} />
              <span dir="ltr">READY TO GROW WITH SEET</span>
            </span>
            <h2>عايز مشروعك يبقى له صيت؟</h2>
            <p className="brz-grow-lead">
              احكيلنا عن مشروعك، وخلّي فريق تسويقك بالذكاء الاصطناعي يبدأ يجهّز الهوية والخطة والمحتوى.
            </p>
            <p className="brz-grow-prompt">
              سيب إيميلك ورقم الموبايل عشان نبعتلك نماذج الشغل والديمو الفوري.
            </p>
          </div>

          <form className="brz-grow-form" onSubmit={submit}>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="اكتب إيميلك"
              aria-label="الإيميل"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="اكتب رقم الموبايل / الواتساب"
              aria-label="رقم الموبايل"
            />
            <label className="brz-grow-check">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>أوافق على استلام التحديثات ونماذج الأعمال</span>
            </label>
            <button className="btn ink lg" type="submit" disabled={busy} style={{ width: "100%" }}>
              <span>{busy ? "جاري الإرسال..." : "تحميل ملف الأعمال"}</span>
              <ArrowDownIcon size={16} />
            </button>
            {msg && <p className="small" style={{ color: "#F1F1F1", fontWeight: 700 }}>{msg}</p>}
            {err && <p className="small" style={{ color: "#FFD6DD", fontWeight: 700 }}>{err}</p>}
          </form>
        </div>

        <footer className="brz-foot-block on-brand">
          <div className="brz-foot-row1">
            <Logo size={38} href="/" monochrome showTagline />
            <nav className="brz-foot-nav">
              <Link href="/">الرئيسية</Link>
              <Link href="/services" className="brz-foot-link-ic"><span>الخدمات</span><ChevronDownIcon size={13} /></Link>
              <Link href="/#pricing" className="brz-foot-link-ic"><span>الباقات</span><ChevronDownIcon size={13} /></Link>
              <Link href="/about">عن صيت</Link>
              <Link href="/blogs">المقالات</Link>
              <Link href="/contact">تواصل معنا</Link>
            </nav>
            <SocialCircles onBrand />
          </div>
          <div className="brz-foot-row2">
            <div className="brz-foot-item">
              <span className="brz-foot-ic"><PhoneIcon size={15} /></span>
              <div dir="ltr" className="small">+20 10 2450 8800<br />+966 55 410 9200</div>
            </div>
            <div className="brz-foot-item">
              <span className="brz-foot-ic"><PinIcon size={15} /></span>
              <div className="small">القاهرة، مصر<br />الرياض، السعودية · دبي، الإمارات</div>
            </div>
            <div className="brz-foot-item">
              <span className="brz-foot-ic"><MailIcon size={15} /></span>
              <div className="small">استفسارات الأعمال:<br /><span dir="ltr">hello@seet.ai</span></div>
            </div>
          </div>
        </footer>
      </div>
    </section>
  );
}

/** Exact Brancherz Dark Global Footer (used on Services, Blogs, Article, About, Contact) */
export default function PublicFooter({ compact = false }: { compact?: boolean }) {
  return (
    <footer className="wrap brz-foot-block dark" id="footer">
      {!compact && (
        <div className="brz-foot-row1">
          <Logo size={38} href="/" showTagline />
          <nav className="brz-foot-nav">
            <Link href="/">الرئيسية</Link>
            <Link href="/services" className="brz-foot-link-ic"><span>الخدمات</span><ChevronDownIcon size={13} /></Link>
            <Link href="/#pricing" className="brz-foot-link-ic"><span>الباقات</span><ChevronDownIcon size={13} /></Link>
            <Link href="/about">عن صيت</Link>
            <Link href="/blogs">المقالات</Link>
            <Link href="/contact">تواصل معنا</Link>
          </nav>
          <SocialCircles />
        </div>
      )}
      <div className="brz-foot-row2">
        <div className="brz-foot-item">
          <span className="brz-foot-ic"><PhoneIcon size={15} /></span>
          <div dir="ltr" className="small">+20 10 2450 8800<br />+966 55 410 9200</div>
        </div>
        <div className="brz-foot-item">
          <span className="brz-foot-ic"><PinIcon size={15} /></span>
          <div className="small">القاهرة، مصر<br />الرياض، السعودية · دبي، الإمارات</div>
        </div>
        <div className="brz-foot-item">
          <span className="brz-foot-ic"><MailIcon size={15} /></span>
          <div className="small">استفسارات الأعمال:<br /><span dir="ltr">hello@seet.ai</span></div>
        </div>
        {compact && <SocialCircles />}
      </div>
    </footer>
  );
}
