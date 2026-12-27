"use client";

import { useEffect, useState } from "react";

/** Subtle top scroll progress bar in Nymera Vivid Mulberry -> Rich Lilac. */
export default function ScrollProgress() {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const update = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      setPct(h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <div className="seet-scroll-track" aria-hidden="true">
      <div className="seet-scroll-fill" style={{ transform: `scaleX(${pct / 100})` }} />
    </div>
  );
}
