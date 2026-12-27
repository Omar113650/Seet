"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Brand } from "@/lib/types";
import { ArrowRightIcon, LinkIcon } from "./UiIcons";

type Ctx = { brand: Brand; reload: () => Promise<void>; setBrand: (b: Brand) => void };
const BrandCtx = createContext<Ctx | null>(null);
export const useBrand = () => useContext(BrandCtx)!;

export default function BrandFrame({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const path = usePathname();
  const [brand, setBrand] = useState<Brand | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      setBrand(await api<Brand>(`/api/brands/${id}`));
    } catch (e: any) {
      setError(e.message);
    }
  }, [id]);
  useEffect(() => { reload(); }, [reload]);

  if (error) return <p className="err">{error}</p>;
  if (!brand) {
    return (
      <div style={{ display: "grid", gap: 16 }} aria-busy="true" aria-label="بنحمّل البراند">
        <div className="skeleton" style={{ height: 42, width: "40%" }} />
        <div className="skeleton" style={{ height: 48 }} />
        <div className="skeleton" style={{ height: 260 }} />
      </div>
    );
  }

  const tabs: [string, string, boolean?][] = [
    ["/discovery", "الدراسة"],
    ["/strategy", "الاستراتيجية"],
    ["", "الهوية"],
    ["/content", "المحتوى"],
    ["/studio", "الريلز"],
    ["/trends", "التريند", true],
    ["/publish", "النشر والنتايج"],
    ["/ads", "الإعلانات"],
    ["/reports", "التقرير", true],
  ];
  const base = `/brands/${id}`;

  return (
    <BrandCtx.Provider value={{ brand, reload, setBrand }}>
      <div className="brand-header">
        <div>
          <p className="eyebrow">مساحة البراند · فريق <bdi>Seet</bdi></p>
          <h1>{brand.name || "براند جديد"}</h1>
        </div>
        <div className="row noprint" style={{ gap: 8 }}>
          <Link className="btn sm outline-brand" href="/settings">
            <LinkIcon size={14} />
            <span>ربط السوشيال</span>
          </Link>
          <Link className="btn sm" href="/brands">
            <ArrowRightIcon size={14} />
            <span>كل البراندات</span>
          </Link>
        </div>
      </div>

      <nav className="tabs noprint" aria-label="تبويبات البراند">
        {tabs.map(([suffix, label, isNew], i) => (
          <Link key={suffix} href={base + suffix} className={`tab ${path === base + suffix ? "on" : ""}`}>
            <span className="n">{String(i + 1).padStart(2, "0")}</span>
            <span>{label}</span>
            {isNew && <span className="new-dot" title="وكيل ذكي" />}
          </Link>
        ))}
      </nav>
      {children}
    </BrandCtx.Provider>
  );
}
