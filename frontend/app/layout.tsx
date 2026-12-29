import type { Metadata } from "next";
import "./globals.css";
import { THEME_SCRIPT } from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "Seet · فريق تسويق كامل بالذكاء الاصطناعي",
  description:
    "منصة Seet العربية بـ 10 وكلاء ذكاء اصطناعي ومنسّق واحد: دراسة مشروع، استراتيجية 90 يوم، هوية بصرية، محتوى وريلز بالعربي، رادار تريند، حارس جودة، ونشر وقياس النتائج.",
  icons: { icon: "/icon.svg" },
};

const FONTS =
  "https://fonts.googleapis.com/css2?family=Alexandria:wght@400;500;600;700;800;900&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700" +
  "&family=Cairo:wght@400;500;600;700;800;900&family=Montserrat:wght@400;500;600;700;800" +
  "&family=Changa:wght@500;600;700;800&family=Readex+Pro:wght@400;500;600;700" +
  "&family=Reem+Kufi:wght@400;700&family=Tajawal:wght@400;700;900&family=El+Messiri:wght@400;700" +
  "&family=Lalezar&family=Amiri:wght@400;700&family=Almarai:wght@400;700;800&family=Aref+Ruqaa:wght@400;700" +
  "&family=Rakkas&family=DM+Sans:wght@400;700&family=Playfair+Display:wght@400;700&family=Cormorant+Garamond:wght@500;700&display=swap";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href={FONTS} />
      </head>
      <body>{children}</body>
    </html>
  );
}
