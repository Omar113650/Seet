"use client";

import { useParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Brand } from "@/lib/types";

type Ctx = { brand: Brand; reload: () => Promise<void>; setBrand: (b: Brand) => void };
const BrandCtx = createContext<Ctx | null>(null);
export const useBrand = () => useContext(BrandCtx)!;

export default function BrandFrame({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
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

  return (
    <BrandCtx.Provider value={{ brand, reload, setBrand }}>
      {children}
    </BrandCtx.Provider>
  );
}
