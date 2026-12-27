"use client";

import { useEffect, useState } from "react";

const OPTIONAL_PHOTOS: Record<string, string> = {
  discovery: "/images/srv-discovery.jpg",
  strategy: "/images/srv-strategy.jpg",
  identity: "/images/srv-identity.jpg",
  content: "/images/srv-content.jpg",
  reels: "/images/srv-video.jpg",
  trends: "/images/srv-trends.jpg",
  quality: "/images/srv-quality.jpg",
  "publish-ads": "/images/srv-publish-ads.jpg",
  reports: "/images/srv-reports.jpg",
};

const CURATED_UNSPLASH: Record<string, string> = {
  strategy: "https://images.unsplash.com/photo-1758691736872-61a1f75fe2d5?auto=format&fit=crop&w=900&q=85",
  identity: "https://images.unsplash.com/photo-1763705857736-2b4f16a33758?auto=format&fit=crop&w=900&q=85",
  reels: "https://images.unsplash.com/photo-1625690303837-654c9666d2d0?auto=format&fit=crop&w=900&q=85",
  trends: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=85",
  content: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=900&q=85",
  quality: "https://images.unsplash.com/photo-1526628953301-3e589a6a8b74?auto=format&fit=crop&w=900&q=85",
};

/**
 * 9 unique, expressive visual panels — one per Seet service.
 * Priority: 1) Local 3D studio JPG (/images/srv-*.jpg) when installed,
 *           2) Curated free Unsplash editorial photo (live immediately),
 *           3) Bespoke local SVG fallback (never broken).
 */
export default function ServiceCardArt({ id, alt }: { id: string; alt: string }) {
  const [localPhoto, setLocalPhoto] = useState<string | null>(null);
  const [remoteFailed, setRemoteFailed] = useState(false);

  useEffect(() => {
    const src = OPTIONAL_PHOTOS[id];
    if (!src) return;
    let alive = true;
    const img = new window.Image();
    img.onload = () => {
      if (alive && img.naturalWidth > 0) setLocalPhoto(src);
    };
    img.src = src;
    return () => {
      alive = false;
    };
  }, [id]);

  if (localPhoto) {
    return <img src={localPhoto} alt={alt} className="brz-flip-art photo" />;
  }

  const remote = CURATED_UNSPLASH[id];
  if (remote && !remoteFailed) {
    return (
      <img
        src={remote}
        alt={alt}
        className="brz-flip-art photo"
        loading="lazy"
        decoding="async"
        onError={() => setRemoteFailed(true)}
      />
    );
  }

  switch (id) {
    case "discovery":
      return (
        <svg viewBox="0 0 320 260" className="brz-flip-art" role="img" aria-label={alt}>
          <defs>
            <linearGradient id="sc-disc-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1B1326" />
              <stop offset="100%" stopColor="#3B1252" />
            </linearGradient>
            <linearGradient id="sc-disc-m" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#C109D9" />
              <stop offset="100%" stopColor="#BC6ECC" />
            </linearGradient>
          </defs>
          <rect width="320" height="260" rx="18" fill="url(#sc-disc-bg)" />
          <circle cx="255" cy="48" r="78" fill="#C109D9" opacity="0.22" />
          {/* Agency Interview Card */}
          <rect x="34" y="34" width="196" height="192" rx="18" fill="#F1F1F1" />
          <rect x="52" y="54" width="76" height="10" rx="5" fill="#C109D9" />
          <rect x="52" y="76" width="150" height="8" rx="4" fill="#211A24" opacity="0.2" />
          <rect x="52" y="96" width="136" height="28" rx="8" fill="#E8E1EE" />
          <circle cx="68" cy="110" r="6" fill="#38D39F" />
          <rect x="82" y="106" width="82" height="8" rx="4" fill="#211A24" opacity="0.6" />
          <rect x="52" y="134" width="156" height="28" rx="8" fill="#E8E1EE" />
          <circle cx="68" cy="148" r="6" fill="#C109D9" />
          <rect x="82" y="144" width="98" height="8" rx="4" fill="#211A24" opacity="0.6" />
          <rect x="52" y="172" width="124" height="28" rx="8" fill="#E8E1EE" />
          <circle cx="68" cy="186" r="6" fill="#BC6ECC" />
          <rect x="82" y="182" width="74" height="8" rx="4" fill="#211A24" opacity="0.6" />
          {/* Magnifying Glass */}
          <g transform="translate(216 144)">
            <circle cx="0" cy="0" r="46" fill="#211A24" stroke="url(#sc-disc-m)" strokeWidth="8" />
            <circle cx="0" cy="0" r="32" fill="#C109D9" opacity="0.18" />
            <path d="M-12 -10 C-6 -18 8 -18 14 -10" stroke="#F1F1F1" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity="0.8" />
            <path d="M32 32 L62 62" stroke="#F1F1F1" strokeWidth="11" strokeLinecap="round" />
            <text x="0" y="7" textAnchor="middle" fill="#F1F1F1" fontSize="22" fontWeight="800" fontFamily="Montserrat, sans-serif">27</text>
          </g>
        </svg>
      );

    case "strategy":
      return (
        <svg viewBox="0 0 320 260" className="brz-flip-art" role="img" aria-label={alt}>
          <defs>
            <linearGradient id="sc-st-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#140D1B" />
              <stop offset="100%" stopColor="#2A1638" />
            </linearGradient>
            <linearGradient id="sc-st-line" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#BC6ECC" />
              <stop offset="100%" stopColor="#38D39F" />
            </linearGradient>
          </defs>
          <rect width="320" height="260" rx="18" fill="url(#sc-st-bg)" />
          {/* SWOT Quadrant Mini Tiles */}
          <g opacity="0.96">
            <rect x="30" y="28" width="60" height="44" rx="10" fill="#38D39F" opacity="0.22" stroke="#38D39F" strokeWidth="1.5" />
            <text x="60" y="55" textAnchor="middle" fill="#65E7BC" fontSize="14" fontWeight="800" fontFamily="Montserrat, sans-serif">S</text>
            <rect x="98" y="28" width="60" height="44" rx="10" fill="#FF5D73" opacity="0.18" stroke="#FF5D73" strokeWidth="1.5" />
            <text x="128" y="55" textAnchor="middle" fill="#FF8C9B" fontSize="14" fontWeight="800" fontFamily="Montserrat, sans-serif">W</text>
            <rect x="166" y="28" width="60" height="44" rx="10" fill="#C109D9" opacity="0.24" stroke="#BC6ECC" strokeWidth="1.5" />
            <text x="196" y="55" textAnchor="middle" fill="#F1F1F1" fontSize="14" fontWeight="800" fontFamily="Montserrat, sans-serif">O</text>
            <rect x="234" y="28" width="56" height="44" rx="10" fill="#F2B640" opacity="0.2" stroke="#F2B640" strokeWidth="1.5" />
            <text x="262" y="55" textAnchor="middle" fill="#FFD176" fontSize="14" fontWeight="800" fontFamily="Montserrat, sans-serif">T</text>
          </g>
          {/* 90-Day Roadmap Curve */}
          <rect x="30" y="92" width="260" height="140" rx="18" fill="#211A24" stroke="rgba(241,241,241,0.12)" />
          <path d="M54 198 C96 184 126 154 166 142 C204 130 230 118 264 112" fill="none" stroke="url(#sc-st-line)" strokeWidth="6" strokeLinecap="round" />
          <circle cx="64" cy="194" r="9" fill="#BC6ECC" stroke="#F1F1F1" strokeWidth="3" />
          <circle cx="160" cy="144" r="10" fill="#C109D9" stroke="#F1F1F1" strokeWidth="3" />
          <circle cx="258" cy="113" r="12" fill="#38D39F" stroke="#F1F1F1" strokeWidth="3" />
          <text x="64" y="218" textAnchor="middle" fill="#A49BA8" fontSize="11" fontWeight="700" fontFamily="Montserrat, sans-serif">D30</text>
          <text x="160" y="176" textAnchor="middle" fill="#F1F1F1" fontSize="11" fontWeight="700" fontFamily="Montserrat, sans-serif">D60</text>
          <text x="256" y="144" textAnchor="middle" fill="#65E7BC" fontSize="11" fontWeight="800" fontFamily="Montserrat, sans-serif">D90</text>
        </svg>
      );

    case "identity":
      return (
        <svg viewBox="0 0 320 260" className="brz-flip-art" role="img" aria-label={alt}>
          <defs>
            <linearGradient id="sc-id-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F8F6FA" />
              <stop offset="100%" stopColor="#E6DCEC" />
            </linearGradient>
            <linearGradient id="sc-id-m" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#C109D9" />
              <stop offset="100%" stopColor="#8A069C" />
            </linearGradient>
          </defs>
          <rect width="320" height="260" rx="18" fill="url(#sc-id-bg)" />
          {/* Architectural Construction Grid */}
          <g stroke="#635766" strokeWidth="1" opacity="0.18">
            <line x1="80" y1="16" x2="80" y2="244" />
            <line x1="160" y1="16" x2="160" y2="244" />
            <line x1="240" y1="16" x2="240" y2="244" />
            <line x1="20" y1="80" x2="300" y2="80" />
            <line x1="20" y1="160" x2="300" y2="160" />
          </g>
          {/* Floating Color Swatch Fan */}
          <rect x="34" y="166" width="54" height="62" rx="12" fill="#070707" transform="rotate(-14 61 197)" />
          <rect x="52" y="166" width="54" height="62" rx="12" fill="#635766" transform="rotate(-4 79 197)" />
          <rect x="74" y="166" width="54" height="62" rx="12" fill="#BC6ECC" transform="rotate(6 101 197)" />
          <rect x="96" y="166" width="54" height="62" rx="12" fill="#C109D9" transform="rotate(15 123 197)" />
          {/* 3D Sculpted Brand Emblem Badge */}
          <rect x="116" y="34" width="124" height="124" rx="34" fill="url(#sc-id-m)" />
          <rect x="120" y="38" width="116" height="116" rx="31" fill="none" stroke="rgba(241,241,241,0.35)" strokeWidth="2" />
          <path d="M178 62 l11 26 l26 11 l-26 11 l-11 26 l-11 -26 l-26 -11 l26 -11 z" fill="#F1F1F1" />
          {/* Bézier Handles */}
          <line x1="86" y1="54" x2="132" y2="34" stroke="#C109D9" strokeWidth="2" />
          <circle cx="84" cy="54" r="5" fill="#F1F1F1" stroke="#C109D9" strokeWidth="2.5" />
          <text x="266" y="218" textAnchor="middle" fill="#211A24" fontSize="42" fontWeight="800" fontFamily="Changa, sans-serif">ص</text>
        </svg>
      );

    case "content":
      return (
        <svg viewBox="0 0 320 260" className="brz-flip-art" role="img" aria-label={alt}>
          <defs>
            <linearGradient id="sc-ct-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E1426" />
              <stop offset="100%" stopColor="#43134F" />
            </linearGradient>
          </defs>
          <rect width="320" height="260" rx="18" fill="url(#sc-ct-bg)" />
          {/* Overlapping Social Carousel Post Mockups */}
          <g transform="rotate(-7 98 134)">
            <rect x="28" y="44" width="128" height="168" rx="16" fill="#211A24" stroke="rgba(241,241,241,0.18)" />
            <rect x="40" y="58" width="104" height="84" rx="10" fill="#BC6ECC" opacity="0.45" />
            <rect x="40" y="156" width="84" height="8" rx="4" fill="#F1F1F1" opacity="0.8" />
            <rect x="40" y="172" width="58" height="6" rx="3" fill="#A49BA8" />
          </g>
          <g transform="rotate(6 210 132)">
            <rect x="148" y="34" width="140" height="184" rx="18" fill="#F1F1F1" />
            <rect x="160" y="48" width="116" height="104" rx="12" fill="url(#sc-ct-bg)" />
            <circle cx="250" cy="70" r="10" fill="#C109D9" />
            <rect x="174" y="96" width="88" height="12" rx="6" fill="#F1F1F1" />
            <rect x="190" y="116" width="56" height="8" rx="4" fill="#BC6ECC" />
            <rect x="160" y="166" width="96" height="9" rx="4.5" fill="#211A24" />
            <rect x="160" y="183" width="66" height="7" rx="3.5" fill="#635766" />
            <rect x="234" y="188" width="42" height="18" rx="9" fill="#C109D9" />
          </g>
          {/* Floating Calendar Badge */}
          <rect x="94" y="192" width="100" height="36" rx="18" fill="#38D39F" />
          <text x="144" y="215" textAnchor="middle" fill="#070707" fontSize="13" fontWeight="800" fontFamily="Montserrat, sans-serif" direction="ltr" unicodeBidi="bidi-override">30 POSTS</text>
        </svg>
      );

    case "reels":
      return (
        <svg viewBox="0 0 320 260" className="brz-flip-art" role="img" aria-label={alt}>
          <defs>
            <linearGradient id="sc-rl-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0E0A14" />
              <stop offset="60%" stopColor="#261332" />
              <stop offset="100%" stopColor="#5D1070" />
            </linearGradient>
            <linearGradient id="sc-rl-btn" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#C109D9" />
              <stop offset="100%" stopColor="#BC6ECC" />
            </linearGradient>
          </defs>
          <rect width="320" height="260" rx="18" fill="url(#sc-rl-bg)" />
          {/* Vertical 9:16 Phone Reel Frame */}
          <rect x="96" y="20" width="128" height="220" rx="22" fill="#18121E" stroke="#BC6ECC" strokeWidth="3" />
          <rect x="106" y="34" width="108" height="172" rx="14" fill="#2A1738" />
          <circle cx="160" cy="112" r="28" fill="url(#sc-rl-btn)" />
          <polygon points="154,99 175,112 154,125" fill="#F1F1F1" />
          {/* Soundwave bars inside phone */}
          <g fill="#F1F1F1" opacity="0.88">
            <rect x="118" y="168" width="5" height="16" rx="2.5" />
            <rect x="128" y="160" width="5" height="30" rx="2.5" />
            <rect x="138" y="165" width="5" height="20" rx="2.5" />
            <rect x="148" y="154" width="5" height="40" rx="2.5" fill="#BC6ECC" />
            <rect x="158" y="162" width="5" height="26" rx="2.5" />
            <rect x="168" y="156" width="5" height="36" rx="2.5" fill="#C109D9" />
            <rect x="178" y="166" width="5" height="18" rx="2.5" />
            <rect x="188" y="161" width="5" height="28" rx="2.5" />
            <rect x="198" y="170" width="5" height="12" rx="2.5" />
          </g>
          {/* Floating 9:16 & Voice Pills */}
          <rect x="24" y="64" width="60" height="28" rx="14" fill="#F1F1F1" />
          <text x="54" y="83" textAnchor="middle" fill="#070707" fontSize="12" fontWeight="800" fontFamily="Montserrat, sans-serif" direction="ltr" unicodeBidi="bidi-override">9:16</text>
          <rect x="236" y="162" width="62" height="28" rx="14" fill="#38D39F" />
          <text x="267" y="181" textAnchor="middle" fill="#070707" fontSize="11" fontWeight="800" fontFamily="Montserrat, sans-serif">MP4</text>
        </svg>
      );

    case "trends":
      return (
        <svg viewBox="0 0 320 260" className="brz-flip-art" role="img" aria-label={alt}>
          <defs>
            <radialGradient id="sc-tr-r" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#C109D9" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#120B18" />
            </radialGradient>
          </defs>
          <rect width="320" height="260" rx="18" fill="url(#sc-tr-r)" />
          {/* Radar Concentric Rings */}
          <circle cx="160" cy="130" r="100" fill="none" stroke="#BC6ECC" strokeWidth="1.5" opacity="0.28" />
          <circle cx="160" cy="130" r="68" fill="none" stroke="#C109D9" strokeWidth="2" opacity="0.52" />
          <circle cx="160" cy="130" r="36" fill="none" stroke="#F1F1F1" strokeWidth="1.5" opacity="0.55" />
          <path d="M160 130 L236 62 A100 100 0 0 1 258 148 Z" fill="#C109D9" opacity="0.26" />
          <circle cx="160" cy="130" r="10" fill="#F1F1F1" />
          {/* Trend Blips */}
          <circle cx="212" cy="88" r="9" fill="#38D39F" />
          <circle cx="112" cy="96" r="7" fill="#FFD176" />
          <circle cx="204" cy="176" r="8" fill="#BC6ECC" />
          <rect x="24" y="28" width="96" height="30" rx="15" fill="#C109D9" />
          <text x="72" y="47" textAnchor="middle" fill="#F1F1F1" fontSize="11.5" fontWeight="800" fontFamily="Montserrat, sans-serif" direction="ltr">LIVE RADAR</text>
          <rect x="200" y="204" width="96" height="30" rx="15" fill="#F1F1F1" />
          <text x="248" y="224" textAnchor="middle" fill="#070707" fontSize="11.5" fontWeight="800" fontFamily="Montserrat, sans-serif" direction="ltr" unicodeBidi="bidi-override">2x / DAY</text>
        </svg>
      );

    case "quality":
      return (
        <svg viewBox="0 0 320 260" className="brz-flip-art" role="img" aria-label={alt}>
          <defs>
            <linearGradient id="sc-ql-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#12171D" />
              <stop offset="100%" stopColor="#1D2A2B" />
            </linearGradient>
          </defs>
          <rect width="320" height="260" rx="18" fill="url(#sc-ql-bg)" />
          <circle cx="160" cy="116" r="84" fill="#38D39F" opacity="0.16" />
          {/* Shield Emblem */}
          <path
            d="M160 28 L234 58 V124 C234 176 200 212 160 232 C120 212 86 176 86 124 V58 Z"
            fill="#211A24"
            stroke="#38D39F"
            strokeWidth="5"
          />
          <path
            d="M160 44 L218 68 V122 C218 164 192 194 160 212 C128 194 102 164 102 122 V68 Z"
            fill="#38D39F"
            opacity="0.14"
          />
          <path d="M128 124 L151 148 L196 100" fill="none" stroke="#65E7BC" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
          {/* Score Pill */}
          <rect x="196" y="182" width="92" height="36" rx="18" fill="#F1F1F1" />
          <text x="242" y="205" textAnchor="middle" fill="#070707" fontSize="14" fontWeight="800" fontFamily="Montserrat, sans-serif" direction="ltr" unicodeBidi="bidi-override">98 / 100</text>
        </svg>
      );

    case "publish-ads":
      return (
        <svg viewBox="0 0 320 260" className="brz-flip-art" role="img" aria-label={alt}>
          <defs>
            <linearGradient id="sc-pb-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#140D20" />
              <stop offset="100%" stopColor="#2D1546" />
            </linearGradient>
          </defs>
          <rect width="320" height="260" rx="18" fill="url(#sc-pb-bg)" />
          {/* Multi-Channel Connected Nodes */}
          <line x1="160" y1="128" x2="72" y2="70" stroke="#BC6ECC" strokeWidth="2.5" strokeDasharray="5 5" />
          <line x1="160" y1="128" x2="250" y2="70" stroke="#C109D9" strokeWidth="2.5" strokeDasharray="5 5" />
          <line x1="160" y1="128" x2="74" y2="190" stroke="#38D39F" strokeWidth="2.5" strokeDasharray="5 5" />
          <line x1="160" y1="128" x2="246" y2="190" stroke="#FFD176" strokeWidth="2.5" strokeDasharray="5 5" />
          <circle cx="72" cy="70" r="28" fill="#1877F2" />
          <text x="72" y="76" textAnchor="middle" fill="#fff" fontSize="16" fontWeight="800" fontFamily="Montserrat, sans-serif">FB</text>
          <circle cx="250" cy="70" r="28" fill="#C109D9" />
          <text x="250" y="76" textAnchor="middle" fill="#fff" fontSize="16" fontWeight="800" fontFamily="Montserrat, sans-serif">IG</text>
          <circle cx="74" cy="190" r="28" fill="#211A24" stroke="#38D39F" strokeWidth="3" />
          <text x="74" y="196" textAnchor="middle" fill="#65E7BC" fontSize="12" fontWeight="800" fontFamily="Montserrat, sans-serif">ADS</text>
          <circle cx="246" cy="190" r="28" fill="#211A24" stroke="#FFD176" strokeWidth="3" />
          <text x="246" y="195" textAnchor="middle" fill="#FFD176" fontSize="10" fontWeight="800" fontFamily="Montserrat, sans-serif">SYNC</text>
          {/* Central Scheduler Hub */}
          <rect x="118" y="88" width="84" height="80" rx="22" fill="#F1F1F1" />
          <path d="M142 128 L160 112 L178 128 L160 144 Z" fill="#C109D9" />
          <rect x="118" y="206" width="84" height="24" rx="12" fill="#F2B640" />
          <text x="160" y="222" textAnchor="middle" fill="#070707" fontSize="10.5" fontWeight="800" fontFamily="Montserrat, sans-serif">PAUSED</text>
        </svg>
      );

    default:
      // reports
      return (
        <svg viewBox="0 0 320 260" className="brz-flip-art" role="img" aria-label={alt}>
          <defs>
            <linearGradient id="sc-rp-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#140D1C" />
              <stop offset="100%" stopColor="#261336" />
            </linearGradient>
            <linearGradient id="sc-rp-bar" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#635766" />
              <stop offset="55%" stopColor="#BC6ECC" />
              <stop offset="100%" stopColor="#C109D9" />
            </linearGradient>
          </defs>
          <rect width="320" height="260" rx="18" fill="url(#sc-rp-bg)" />
          {/* Analytics Dashboard Card */}
          <rect x="28" y="28" width="264" height="204" rx="20" fill="#211A24" stroke="rgba(241,241,241,0.14)" />
          <rect x="46" y="48" width="76" height="44" rx="10" fill="#140E1A" />
          <text x="84" y="70" textAnchor="middle" fill="#65E7BC" fontSize="15" fontWeight="800" fontFamily="Montserrat, sans-serif">+42%</text>
          <text x="84" y="84" textAnchor="middle" fill="#A49BA8" fontSize="9.5" fontFamily="Montserrat, sans-serif">REACH</text>
          <rect x="134" y="48" width="138" height="44" rx="10" fill="#140E1A" />
          <rect x="148" y="61" width="74" height="7" rx="3.5" fill="#BC6ECC" />
          <rect x="148" y="74" width="108" height="6" rx="3" fill="#635766" />
          {/* Growth Bars */}
          <rect x="52" y="156" width="28" height="54" rx="8" fill="#3B2F44" />
          <rect x="92" y="138" width="28" height="72" rx="8" fill="#635766" />
          <rect x="132" y="122" width="28" height="88" rx="8" fill="#BC6ECC" />
          <rect x="172" y="106" width="28" height="104" rx="8" fill="url(#sc-rp-bar)" />
          <rect x="212" y="102" width="28" height="108" rx="8" fill="#38D39F" />
          <path d="M56 146 L106 126 L146 112 L186 98 L226 94" fill="none" stroke="#F1F1F1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}
