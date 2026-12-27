"use client";

import Link from "next/link";
import BrancherzArt from "@/components/BrancherzArt";
import PublicFooter from "@/components/PublicFooter";
import PublicNav from "@/components/PublicNav";
import { ArrowLeftIcon } from "@/components/UiIcons";

export default function AboutPage() {
  return (
    <div className="pub-shell">
      <PublicNav />
      <main className="wrap" style={{ flex: 1, justifyContent: "center" }}>
        <section className="brz-about-grid">
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 20 }}>
            <p className="eyebrow anim-1">عن <bdi>Seet</bdi> · صيت</p>
            <h1 className="glow-title anim-1">من نحن</h1>

            <p className="anim-2" style={{ fontSize: 16.5, color: "var(--fg)", opacity: 0.92, lineHeight: 1.85 }}>
              <bdi><b>Seet</b></bdi> هي منصة تسويق عربية بالذكاء الاصطناعي بتقدم حلول ذكية ومفصّلة لتكبير صيت براندك — من التحول الرقمي ودراسة السوق واستراتيجية 90 يوم، لحد الهوية والمحتوى والريلز والنشر وقياس النتائج.
            </p>

            <p className="anim-3" style={{ fontSize: 15.5, color: "var(--muted)", lineHeight: 1.85 }}>
              بنبني لكل براند رحلة متكاملة بـ <b>منسّق واحد و10 وكلاء متخصصين</b> في الفهم والإنتاج والتنفيذ والقياس، بيشتغلوا بلهجتك المصرية أو السعودية عشان تنافس بقوة وتكبر أسرع.
            </p>

            <p className="anim-3" style={{ fontSize: 14.5, color: "var(--muted)", lineHeight: 1.8 }}>
              نخدم مصر والسعودية والإمارات (أكثر من 5.9M مشروع صغير ومتوسط) · نموذج <bdi>B2B2C</bdi> للشراكة مع الوكالات والحاضنات والبنوك · مفيش بوست بيتنشر ولا إعلان بيشتغل من غير موافقتك.
            </p>

            <div className="row anim-4" style={{ marginTop: 6 }}>
              <Link className="btn outline-brand lg" href="/contact">
                <span>تواصل مع فريقنا</span>
                <ArrowLeftIcon size={16} />
              </Link>
            </div>
          </div>

          <div className="anim-art">
            <BrancherzArt
              name="about-falcon"
              alt="Seet - من نحن"
              className="brz-about-art"
            />
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
