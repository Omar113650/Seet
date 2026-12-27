"use client";

import { useState } from "react";
import BrancherzArt from "@/components/BrancherzArt";
import PublicFooter from "@/components/PublicFooter";
import PublicNav from "@/components/PublicNav";
import { SendIcon } from "@/components/UiIcons";
import { api } from "@/lib/api";

export default function ContactPage() {
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", message: "", source: "contact" });
  const [busy, setBusy] = useState(false);
  const [okMsg, setOkMsg] = useState("");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setOkMsg("");
    try {
      const r = await api<{ message: string }>("/api/public/leads", { body: form });
      setOkMsg(r.message || "رسالتك وصلت! فريق Seet هيتواصل معاك قريباً.");
      setForm({ full_name: "", email: "", phone: "", message: "", source: "contact" });
    } catch (e: any) {
      setErr(e.message || "حدث خطأ، جرب تاني.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pub-shell">
      <PublicNav />
      <main className="wrap" style={{ flex: 1, justifyContent: "center" }}>
        <section className="brz-contact-grid">
          <form className="brz-underline-form anim-1" onSubmit={submit}>
            <div style={{ marginBottom: 4 }}>
              <p className="eyebrow">فريق <bdi>Seet</bdi></p>
              <h1 className="glow-title" style={{ fontSize: "clamp(32px, 4vw, 46px)", marginTop: 8 }}>تواصل معنا</h1>
              <p className="small muted" style={{ marginTop: 6 }}>
                احجز ديمو لمشروعك أو اسأل عن باقات الوكالات وشراكات <bdi>B2B2C</bdi>.
              </p>
            </div>

            <label className="f">
              الاسم الكامل
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="اكتب اسمك الكامل"
              />
            </label>

            <div className="grid2" style={{ gap: 22 }}>
              <label className="f">
                الإيميل
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@company.com"
                />
              </label>
              <label className="f">
                رقم الموبايل
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+20 10 0000 0000"
                />
              </label>
            </div>

            <label className="f">
              رسالتك
              <textarea
                rows={2}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="اكتب رسالتك هنا.."
              />
            </label>

            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn primary lg" type="submit" disabled={busy} style={{ minWidth: 200 }}>
                <SendIcon size={16} />
                <span>{busy ? "جاري الإرسال..." : "ابعت الرسالة"}</span>
              </button>
            </div>
            {okMsg && <p className="note" style={{ color: "var(--ok-text)", borderColor: "var(--ok)" }}>{okMsg}</p>}
            {err && <p className="status err">{err}</p>}
          </form>

          <div className="anim-art">
            <BrancherzArt
              name="contact-falcon"
              alt="Seet - تواصل مع فريقنا"
              className="brz-contact-art"
            />
          </div>
        </section>
      </main>
      <PublicFooter compact />
    </div>
  );
}
