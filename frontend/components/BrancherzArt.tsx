"use client";

import { useEffect, useState } from "react";

type ArtName =
  | "hero-owl"
  | "hero-falcon"
  | "services-nest"
  | "about-falcon"
  | "contact-falcon"
  | "srv-identity"
  | "srv-video"
  | "srv-strategy"
  | "srv-growth";

const EDITORIAL_PHOTOS: Partial<Record<ArtName, { src: string; badge: string; caption: string }>> = {
  "about-falcon": {
    src: "https://images.unsplash.com/photo-1758691736872-61a1f75fe2d5?auto=format&fit=crop&w=1000&q=85",
    badge: "Seet · 10+1 وكيل تسويق",
    caption: "من الدراسة والاستراتيجية لحد الهوية والريلز والنشر",
  },
  "contact-falcon": {
    src: "https://images.unsplash.com/photo-1526628953301-3e589a6a8b74?auto=format&fit=crop&w=1000&q=85",
    badge: "القاهرة · الرياض · دبي",
    caption: "فريقنا بيرد عليك خلال ساعات على استفسارات الباقات والشراكات",
  },
};

export default function BrancherzArt({
  name,
  alt,
  className = "",
}: {
  name: ArtName;
  alt: string;
  className?: string;
}) {
  const [photoReady, setPhotoReady] = useState(false);
  const [editorialFailed, setEditorialFailed] = useState(false);
  const editorial = EDITORIAL_PHOTOS[name];

  useEffect(() => {
    if (name === "hero-owl" || name === "hero-falcon" || editorial) {
      setPhotoReady(false);
      return;
    }
    let active = true;
    const img = new window.Image();
    img.onload = () => {
      if (active && img.naturalWidth > 0) setPhotoReady(true);
    };
    img.src = `/images/${name}.jpg`;
    return () => {
      active = false;
    };
  }, [name, editorial]);

  if (editorial && !editorialFailed) {
    return (
      <figure className={`brz-editorial-frame ${className}`}>
        <img
          src={editorial.src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setEditorialFailed(true)}
        />
        <figcaption className="brz-editorial-cap">
          <span className="tag gold">{editorial.badge}</span>
          <p>{editorial.caption}</p>
        </figcaption>
      </figure>
    );
  }

  if (photoReady) {
    return <img src={`/images/${name}.jpg`} alt={alt} className={className} />;
  }

  if (name === "hero-owl" || name === "hero-falcon") {
    return (
      <svg viewBox="0 0 520 480" className={className} role="img" aria-label={alt}>
        <defs>
          <linearGradient id="brz-sq" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor="#D624EC" />
            <stop offset="55%" stopColor="#C109D9" />
            <stop offset="100%" stopColor="#9418B8" />
          </linearGradient>
          <radialGradient id="brz-aura" cx="50%" cy="55%" r="50%">
            <stop offset="0%" stopColor="#C109D9" stopOpacity="0.36" />
            <stop offset="100%" stopColor="#070707" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="brz-jacket" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2F3B52" />
            <stop offset="55%" stopColor="#1B2230" />
            <stop offset="100%" stopColor="#10131C" />
          </linearGradient>
          <linearGradient id="brz-owl-brow-l" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F5E9FA" />
            <stop offset="52%" stopColor="#D998EC" />
            <stop offset="100%" stopColor="#B845D9" />
          </linearGradient>
          <linearGradient id="brz-owl-brow-r" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F5E9FA" />
            <stop offset="52%" stopColor="#D998EC" />
            <stop offset="100%" stopColor="#B845D9" />
          </linearGradient>
          <radialGradient id="brz-owl-iris" cx="42%" cy="38%" r="58%">
            <stop offset="0%" stopColor="#E652FF" />
            <stop offset="58%" stopColor="#B312D4" />
            <stop offset="100%" stopColor="#5D0878" />
          </radialGradient>
          <linearGradient id="brz-owl-rim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E85EFF" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#BC6ECC" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#9418B8" stopOpacity="0.15" />
          </linearGradient>
          <clipPath id="brz-hero-clip">
            <rect x="0" y="0" width="520" height="432" rx="34" />
          </clipPath>
          <clipPath id="brz-owl-eyes-clip">
            <path d="M-98 -68 L-52 -52 L-28 -44 L0 -16 L28 -44 L52 -52 L98 -68 L98 44 L-98 44 Z" />
          </clipPath>
        </defs>

        <circle cx="260" cy="272" r="228" fill="url(#brz-aura)" />

        {/* Exact Brancherz iconic rounded Vivid Mulberry arch/squircle backdrop */}
        <path
          d="M72 346 C72 192 146 142 260 142 C374 142 448 192 448 346 C448 408 424 432 372 432 L148 432 C96 432 72 408 72 346 Z"
          fill="url(#brz-sq)"
        />

        {/* Crisp editorial geometric owl mascot emerging from the Vivid Mulberry arch */}
        <g clipPath="url(#brz-hero-clip)">
          <g transform="translate(260, 268)">
            {/* Sleek dark tailored jacket shoulders (exact Seet mascot signature) */}
            <path
              d="M-142 172 C-132 102 -88 60 -38 48 L38 48 C88 60 132 102 142 172 Z"
              fill="url(#brz-jacket)"
            />
            <path d="M-142 172 C-132 102 -88 60 -38 48 L-14 114 L-60 172 Z" fill="#141925" opacity="0.7" />
            <path d="M142 172 C132 102 88 60 38 48 L14 114 L60 172 Z" fill="#141925" opacity="0.7" />

            {/* Crisp Lapel Lines */}
            <path
              d="M-58 54 L-16 122 L0 94 L16 122 L58 54"
              fill="none"
              stroke="#BC6ECC"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.78"
            />

            {/* Sculpted Chest Plumage */}
            <path d="M-34 48 L0 124 L34 48 Z" fill="#F1F1F1" opacity="0.95" />
            <path
              d="M-20 68 L0 80 L20 68 M-14 90 L0 100 L14 90"
              fill="none"
              stroke="#635766"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Vivid Mulberry Spark Lapel Pin */}
            <path
              d="M-66 112 l4.5 -11 l11 -4.5 l-11 -4.5 l-4.5 -11 l-4.5 11 l-11 4.5 l11 4.5 z"
              fill="#C109D9"
            />

            {/* Razor-sharp Low-Poly Editorial Owl Head */}
            {/* Base dark obsidian-plum head silhouette */}
            <path
              d="M-64 46 L-82 -10 L-72 -68 L-40 -104 L0 -110 L40 -104 L72 -68 L82 -10 L64 46 L34 56 L-34 56 Z"
              fill="#18121D"
            />
            {/* Crown metallic highlight facet */}
            <path d="M-40 -104 L0 -110 L40 -104 L26 -74 L0 -82 L-26 -74 Z" fill="#3B2E45" />
            {/* Left & Right temple geometric facets */}
            <path d="M-72 -68 L-40 -104 L-26 -74 L-58 -52 Z" fill="#2B1F37" />
            <path d="M72 -68 L40 -104 L26 -74 L58 -52 Z" fill="#23192D" />
            {/* Subtle neon-lilac rim light across crown */}
            <path
              d="M-70 -66 L-40 -104 L0 -110 L40 -104 L70 -66"
              fill="none"
              stroke="url(#brz-owl-rim)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Lower facial disc & sculpted cheek facets */}
            <path d="M-82 -10 L-64 46 L-28 54 L-12 12 L-64 2 Z" fill="#251C2C" />
            <path d="M82 -10 L64 46 L28 54 L12 12 L64 2 Z" fill="#1F1727" />
            {/* Crisp white chin plumage blending into shirt */}
            <path d="M-36 46 L-14 14 L0 26 L14 14 L36 46 L34 56 L-34 56 Z" fill="#F1F1F1" opacity="0.95" />

            {/* Fierce Large Glowing Owl Eyes clipped cleanly beneath the sweeping V-brow */}
            <g clipPath="url(#brz-owl-eyes-clip)">
              {/* Deep dark eye sockets */}
              <circle cx="-34" cy="-26" r="32" fill="#0B0810" />
              <circle cx="34" cy="-26" r="32" fill="#0B0810" />

              {/* Left Eye */}
              <circle cx="-34" cy="-26" r="28" fill="#F1F1F1" />
              <circle cx="-34" cy="-26" r="24.5" fill="none" stroke="#E2C3F4" strokeWidth="2.5" />
              <circle cx="-28" cy="-27" r="19.5" fill="#160E1E" />
              <circle cx="-28" cy="-27" r="16" fill="url(#brz-owl-iris)" />
              <circle cx="-27" cy="-27" r="9" fill="#070707" />
              <circle cx="-32" cy="-32" r="3.6" fill="#FFFFFF" />
              <circle cx="-22" cy="-22" r="1.6" fill="#F1F1F1" opacity="0.88" />

              {/* Right Eye */}
              <circle cx="34" cy="-26" r="28" fill="#F1F1F1" />
              <circle cx="34" cy="-26" r="24.5" fill="none" stroke="#E2C3F4" strokeWidth="2.5" />
              <circle cx="28" cy="-27" r="19.5" fill="#160E1E" />
              <circle cx="28" cy="-27" r="16" fill="url(#brz-owl-iris)" />
              <circle cx="29" cy="-27" r="9" fill="#070707" />
              <circle cx="24" cy="-32" r="3.6" fill="#FFFFFF" />
              <circle cx="34" cy="-22" r="1.6" fill="#F1F1F1" opacity="0.88" />
            </g>

            {/* Dark shadow bevel directly under the sweeping V-brow */}
            <path
              d="M0 -12 L-30 -40 L-60 -52 L-106 -124 L-54 -72 L0 -32 L54 -72 L106 -124 L60 -52 L30 -40 Z"
              fill="#0D0812"
              opacity="0.9"
            />

            {/* Signature Sweeping Geometric V-Brow & Pointed Ear-Tufts */}
            {/* Left Horn/Brow */}
            <path
              d="M0 -42 C-28 -68 -68 -90 -108 -132 C-78 -78 -52 -54 -28 -44 L0 -16 Z"
              fill="url(#brz-owl-brow-l)"
            />
            <path
              d="M0 -42 C-28 -68 -68 -90 -108 -132 C-72 -88 -46 -66 -22 -52 L0 -32 Z"
              fill="#FAF2FE"
              opacity="0.65"
            />

            {/* Right Horn/Brow */}
            <path
              d="M0 -42 C28 -68 68 -90 108 -132 C78 -78 52 -54 28 -44 L0 -16 Z"
              fill="url(#brz-owl-brow-r)"
            />
            <path
              d="M0 -42 C28 -68 68 -90 108 -132 C72 -88 46 -66 22 -52 L0 -32 Z"
              fill="#FAF2FE"
              opacity="0.65"
            />

            {/* Crisp Faceted Geometric Owl Beak nestled cleanly at the V-center */}
            <path d="M0 -18 L-13 0 L0 19 Z" fill="#F1F1F1" />
            <path d="M0 -18 L13 0 L0 19 Z" fill="#BC6ECC" />
            <path d="M-8 5 L0 19 L8 5 L0 9 Z" fill="#635766" />
            <path
              d="M-12 -1 L0 -17 L12 -1"
              fill="none"
              stroke="#18121D"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />

            {/* Subtle glowing neon energy ribbon across jacket shoulder (echoing reference owl) */}
            <path
              d="M-128 134 Q0 104 128 122"
              fill="none"
              stroke="#E066FF"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.48"
            />
          </g>
        </g>
      </svg>
    );
  }

  if (name === "services-nest") {
    return (
      <svg viewBox="0 0 420 420" className={className} role="img" aria-label={alt}>
        <defs>
          <radialGradient id="nest-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#070707" />
            <stop offset="54%" stopColor="#1B121F" />
            <stop offset="70%" stopColor="#C109D9" stopOpacity="0.62" />
            <stop offset="86%" stopColor="#BC6ECC" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#070707" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="210" cy="210" r="198" fill="url(#nest-glow)" />
        {/* Layered organic twig nest wreath */}
        <g fill="none" strokeLinecap="round">
          <circle cx="210" cy="210" r="144" stroke="#635766" strokeWidth="6" strokeDasharray="48 12 30 10" opacity="0.92" />
          <circle cx="210" cy="210" r="156" stroke="#9E9E9E" strokeWidth="3.5" strokeDasharray="64 16 36 12" transform="rotate(24 210 210)" opacity="0.78" />
          <circle cx="210" cy="210" r="168" stroke="#635766" strokeWidth="4.5" strokeDasharray="40 14 56 12" transform="rotate(-18 210 210)" opacity="0.86" />
          <circle cx="210" cy="210" r="134" stroke="#BC6ECC" strokeWidth="3" strokeDasharray="76 22" transform="rotate(42 210 210)" opacity="0.78" />
          <circle cx="210" cy="210" r="120" stroke="#C109D9" strokeWidth="2.5" opacity="0.9" />
          {/* Accent twigs jutting subtly outward */}
          <path d="M84 116 L54 92 M334 110 L368 88 M344 304 L374 328 M76 298 L46 322" stroke="#635766" strokeWidth="3" opacity="0.75" />
        </g>
        <circle cx="210" cy="210" r="112" fill="#070707" opacity="0.86" />
      </svg>
    );
  }

  if (name === "about-falcon") {
    return (
      <svg viewBox="0 0 600 450" className={className} role="img" aria-label={alt}>
        <defs>
          <linearGradient id="ab-callig" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C109D9" />
            <stop offset="100%" stopColor="#BC6ECC" />
          </linearGradient>
          <radialGradient id="ab-glow" cx="54%" cy="48%" r="48%">
            <stop offset="0%" stopColor="#C109D9" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#070707" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="600" height="450" fill="#070707" />
        <circle cx="320" cy="215" r="215" fill="url(#ab-glow)" />
        {/* Glowing purple Arabic calligraphy ribbon strokes */}
        <g fill="none" stroke="url(#ab-callig)" strokeLinecap="round" opacity="0.68">
          <path d="M36 286 C120 116 220 352 320 158 C410 18 510 294 574 138" strokeWidth="24" />
          <path d="M58 152 C172 284 282 70 432 242 C492 312 544 212 584 252" strokeWidth="13" opacity="0.68" />
          <rect x="135" y="98" width="18" height="18" transform="rotate(45 144 107)" fill="#C109D9" stroke="none" />
          <rect x="468" y="276" width="16" height="16" transform="rotate(45 476 284)" fill="#BC6ECC" stroke="none" />
        </g>
        {/* Suited falcon with sunglasses */}
        <g transform="translate(310, 262)">
          <path d="M-138 190 L-116 62 C-90 30 -45 20 0 20 C45 20 90 30 116 62 L138 190 Z" fill="#18141B" stroke="#635766" strokeWidth="2" />
          <path d="M-42 22 L0 126 L42 22 Z" fill="#F1F1F1" />
          <path d="M-12 28 L12 28 L8 148 L0 162 L-8 148 Z" fill="#070707" />
          <path d="M-48 16 C-54 -54 -34 -116 6 -120 C48 -124 72 -84 66 -32 C62 8 44 30 28 36 L-34 36 Z" fill="#211A24" stroke="#635766" strokeWidth="2" />
          <rect x="-56" y="-66" width="46" height="28" rx="8" fill="#070707" stroke="#F1F1F1" strokeWidth="2.5" />
          <rect x="2" y="-66" width="46" height="28" rx="8" fill="#070707" stroke="#F1F1F1" strokeWidth="2.5" />
          <line x1="-10" y1="-54" x2="2" y2="-54" stroke="#F1F1F1" strokeWidth="2.5" />
          <path d="M-16 -36 C-34 -30 -38 -10 -24 6 C-16 -6 -6 -10 2 -16 Z" fill="#BC6ECC" />
          <path d="M58 76 l4 -9 l9 -4 l-9 -4 l-4 -9 l-4 9 l-9 4 l9 4 z" fill="#C109D9" />
        </g>
      </svg>
    );
  }

  if (name === "contact-falcon") {
    return (
      <svg viewBox="0 0 460 460" className={className} role="img" aria-label={alt}>
        <defs>
          <radialGradient id="ct-glow" cx="50%" cy="52%" r="48%">
            <stop offset="0%" stopColor="#C109D9" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#070707" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="460" height="460" fill="#070707" />
        <circle cx="230" cy="240" r="200" fill="url(#ct-glow)" />
        <g transform="translate(230, 260) scale(-1, 1)">
          <path d="M-118 190 C-110 88 -76 34 0 34 C76 34 110 88 118 190 Z" fill="#211A24" stroke="#635766" strokeWidth="2" />
          <path d="M-54 34 C-60 -20 -46 -68 0 -72 C46 -76 68 -36 62 14 C56 48 40 62 24 66 L-34 66 Z" fill="#2B2330" stroke="#635766" strokeWidth="2" />
          <circle cx="-18" cy="-16" r="11" fill="#070707" stroke="#BC6ECC" strokeWidth="2.5" />
          <circle cx="-20" cy="-19" r="3.5" fill="#F1F1F1" />
          <path d="M-52 -4 C-78 0 -88 18 -76 34 C-68 20 -56 18 -42 14 Z" fill="#BC6ECC" />
          <path d="M-86 -54 C-86 -132 -46 -172 4 -172 C54 -172 90 -132 90 -54 Z" fill="#F1F1F1" />
          <rect x="-102" y="-60" width="208" height="16" rx="8" fill="#E4E0EA" />
          <path d="M4 -128 l5 -14 l14 -5 l-14 -5 l-5 -14 l-5 14 l-14 5 l14 5 z" fill="#C109D9" />
        </g>
      </svg>
    );
  }

  // White service card crisp distinct Brancherz-style 3D/architectural vector fallbacks
  if (name === "srv-video") {
    return (
      <svg viewBox="0 0 320 300" className={className} role="img" aria-label={alt}>
        <defs>
          <linearGradient id="g-vid" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#211A24" />
            <stop offset="100%" stopColor="#070707" />
          </linearGradient>
          <linearGradient id="g-lens" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C109D9" />
            <stop offset="100%" stopColor="#BC6ECC" />
          </linearGradient>
        </defs>
        <rect width="320" height="300" fill="#F1F1F1" />
        <path d="M56 74 L140 94 L118 46 Z" fill="#211A24" />
        <path d="M140 94 L256 62 L182 104 Z" fill="#070707" />
        <path d="M140 94 L182 104 L152 132 Z" fill="#C109D9" />
        <path d="M118 46 L168 78 L140 94 Z" fill="#635766" />
        <rect x="64" y="138" width="136" height="94" rx="18" fill="url(#g-vid)" />
        <rect x="92" y="122" width="54" height="18" rx="6" fill="#635766" />
        <path d="M200 154 L258 134 L258 236 L200 216 Z" fill="#211A24" />
        <circle cx="132" cy="185" r="30" fill="#070707" stroke="url(#g-lens)" strokeWidth="6" />
        <circle cx="132" cy="185" r="13" fill="url(#g-lens)" opacity="0.88" />
        <circle cx="84" cy="158" r="5" fill="#C109D9" />
      </svg>
    );
  }

  if (name === "srv-strategy") {
    return (
      <svg viewBox="0 0 320 300" className={className} role="img" aria-label={alt}>
        <defs>
          <linearGradient id="g-str" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C109D9" />
            <stop offset="100%" stopColor="#BC6ECC" />
          </linearGradient>
        </defs>
        <rect width="320" height="300" fill="#F1F1F1" />
        <circle cx="160" cy="150" r="102" fill="none" stroke="rgba(99,87,102,0.22)" strokeWidth="1.5" strokeDasharray="6 6" />
        <circle cx="160" cy="150" r="68" fill="none" stroke="rgba(193,9,217,0.26)" strokeWidth="1.5" />
        <path d="M68 214 C112 186 134 156 164 134 C194 112 222 92 252 74" fill="none" stroke="url(#g-str)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="88" cy="200" r="11" fill="#211A24" stroke="#F1F1F1" strokeWidth="3" />
        <circle cx="160" cy="138" r="14" fill="#C109D9" stroke="#F1F1F1" strokeWidth="3" />
        <circle cx="240" cy="82" r="18" fill="#070707" stroke="#BC6ECC" strokeWidth="4" />
        <path d="M240 72 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 z" fill="#F1F1F1" />
        <rect x="60" y="72" width="76" height="44" rx="12" fill="#211A24" />
        <rect x="72" y="84" width="38" height="6" rx="3" fill="#BC6ECC" />
        <rect x="72" y="96" width="52" height="5" rx="2.5" fill="#9E9E9E" />
        <rect x="178" y="186" width="84" height="48" rx="12" fill="#FFFFFF" stroke="rgba(99,87,102,0.3)" />
        <rect x="190" y="198" width="46" height="6" rx="3" fill="#C109D9" />
        <rect x="190" y="211" width="58" height="5" rx="2.5" fill="#635766" />
      </svg>
    );
  }

  if (name === "srv-growth") {
    return (
      <svg viewBox="0 0 320 300" className={className} role="img" aria-label={alt}>
        <defs>
          <linearGradient id="g-grw" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#211A24" />
            <stop offset="55%" stopColor="#C109D9" />
            <stop offset="100%" stopColor="#BC6ECC" />
          </linearGradient>
        </defs>
        <rect width="320" height="300" fill="#F1F1F1" />
        <rect x="66" y="176" width="36" height="68" rx="12" fill="#211A24" />
        <rect x="116" y="142" width="36" height="102" rx="12" fill="#635766" />
        <rect x="166" y="106" width="36" height="138" rx="12" fill="#BC6ECC" />
        <rect x="216" y="64" width="36" height="180" rx="12" fill="url(#g-grw)" />
        <path d="M62 158 L128 118 L178 90 L240 48" fill="none" stroke="#070707" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="240" cy="48" r="9" fill="#C109D9" stroke="#F1F1F1" strokeWidth="3" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 320 300" className={className} role="img" aria-label={alt}>
      <defs>
        <linearGradient id="g-id" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#C109D9" />
          <stop offset="100%" stopColor="#BC6ECC" />
        </linearGradient>
      </defs>
      <rect width="320" height="300" fill="#F1F1F1" />
      <g stroke="rgba(99,87,102,0.16)" strokeWidth="1">
        <line x1="60" y1="24" x2="60" y2="276" />
        <line x1="160" y1="24" x2="160" y2="276" />
        <line x1="260" y1="24" x2="260" y2="276" />
        <line x1="30" y1="75" x2="290" y2="75" />
        <line x1="30" y1="150" x2="290" y2="150" />
        <line x1="30" y1="225" x2="290" y2="225" />
      </g>
      <circle cx="160" cy="150" r="80" fill="url(#g-id)" opacity="0.14" />
      <rect x="98" y="88" width="124" height="124" rx="34" fill="url(#g-id)" />
      <path d="M160 110 l10 28 l28 10 l-28 10 l-10 28 l-10 -28 l-28 -10 l28 -10 z" fill="#F1F1F1" />
      <line x1="72" y1="104" x2="132" y2="78" stroke="#C109D9" strokeWidth="1.5" />
      <rect x="68" y="100" width="8" height="8" fill="#F1F1F1" stroke="#C109D9" strokeWidth="2" />
      <rect x="242" y="198" width="8" height="8" fill="#F1F1F1" stroke="#C109D9" strokeWidth="2" />
    </svg>
  );
}
