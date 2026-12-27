import { useId } from "react";

/**
 * Official Seet ("صيت") Brand Emblem:
 * Sculpted S-curve sliced diagonally by an upward growth arrow (↗) with twin audio-pulse soundwaves,
 * graded in Nymera's Anti-Flash White + Vivid Mulberry -> Rich Lilac palette.
 */
export function LogoMark({ size = 38, monochrome = false }: { size?: number; monochrome?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const maskId = `seet-cut-${uid}`;
  const arrowGrad = `seet-arr-${uid}`;
  const waveGrad = `seet-wv-${uid}`;
  const width = Math.round(size * 1.24);

  return (
    <svg
      width={width}
      height={size}
      viewBox="0 0 156 126"
      aria-hidden="true"
      focusable="false"
      className="seet-emblem"
    >
      <defs>
        {!monochrome && (
          <>
            <linearGradient id={arrowGrad} x1="15%" y1="95%" x2="88%" y2="10%">
              <stop offset="0%" stopColor="#BC6ECC" />
              <stop offset="55%" stopColor="#C109D9" />
              <stop offset="100%" stopColor="#E45AF5" />
            </linearGradient>
            <linearGradient id={waveGrad} x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#BC6ECC" />
              <stop offset="50%" stopColor="#C109D9" />
              <stop offset="100%" stopColor="#BC6ECC" />
            </linearGradient>
          </>
        )}
        {/* Crisp negative-space slice where the upward growth arrow cuts across the S */}
        <mask id={maskId}>
          <rect width="156" height="126" fill="#FFFFFF" />
          <path
            d="M48 119 C43 97 56 76 78 56 C91 44 102 34 111 25"
            fill="none"
            stroke="#000000"
            strokeWidth="15.5"
            strokeLinecap="round"
          />
          <polygon points="122,12 91,18 114,42" fill="#000000" stroke="#000000" strokeWidth="5" strokeLinejoin="round" />
        </mask>
      </defs>

      {/* Left & Right Resonance Soundwave Pulses ("صيت") */}
      <path
        d="M4 64 H12 L15.5 56 L19 71 L23.5 41 L28.5 86 L33.5 51 L37.5 72 L41 64 H49"
        fill="none"
        stroke={monochrome ? "currentColor" : `url(#${waveGrad})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M107 64 H115 L118.5 72 L122.5 51 L127.5 86 L132.5 41 L137 71 L140.5 56 L144 64 H152"
        fill="none"
        stroke={monochrome ? "currentColor" : `url(#${waveGrad})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Sculpted Bold Rounded S Body (sliced cleanly by mask) */}
      <path
        d="M96 30 C92 18 70 15 58 26 C46 37 51 54 68 60 L86 66 C104 72 108 91 96 103 C84 115 62 112 56 97"
        fill="none"
        stroke="currentColor"
        strokeWidth="18.5"
        strokeLinecap="round"
        mask={`url(#${maskId})`}
      />

      {/* Sweeping Calligraphic Growth Arrow (↗) */}
      <path
        d="M54 123 C36 106 42 78 72 52 C85 40 97 30 106 22 L112 28 C100 39 87 50 75 62 C52 84 46 105 56 121 Z"
        fill={monochrome ? "currentColor" : `url(#${arrowGrad})`}
      />
      <polygon
        points="121,13 94,20 113,39"
        fill={monochrome ? "currentColor" : `url(#${arrowGrad})`}
      />
    </svg>
  );
}

/** Custom calligraphic "صيت" vector matching the flowing horizontal Arabic wordmark from the brand sheet. */
function SeetArabicCalligraphy({ monochrome = false }: { monochrome?: boolean }) {
  return (
    <svg
      className="seet-ar-svg"
      viewBox="0 0 180 46"
      aria-hidden="true"
      focusable="false"
    >
      {/* Sweeping "ت" bowl + "ي" connector + "ص" oval loop */}
      <path
        d="M140 24 C146 14 166 13 171 21 C175 28 164 33 149 32 C139 31 131 28 124 23 C121 29 115 32 107 32 L46 32 C22 32 10 27 12 19 C13 14 19 14 28 16 C48 20 82 25 107 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="6.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Delicate calligraphic under-swoosh flourish */}
      <path
        d="M28 36 C56 41 96 40 121 31"
        fill="none"
        stroke={monochrome ? "currentColor" : "var(--lilac)"}
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity={monochrome ? 0.85 : 0.95}
      />
      {/* Tail dot on left & dots of ي / ت */}
      <rect x="8" y="8" width="5.5" height="5.5" rx="1" transform="rotate(45 10.75 10.75)" fill={monochrome ? "currentColor" : "var(--mulberry)"} />
      <rect x="84" y="10" width="5.5" height="5.5" rx="1" transform="rotate(45 86.75 12.75)" fill={monochrome ? "currentColor" : "var(--mulberry)"} />
      <rect x="95" y="10" width="5.5" height="5.5" rx="1" transform="rotate(45 97.75 12.75)" fill={monochrome ? "currentColor" : "var(--lilac)"} />
      <rect x="108" y="38" width="5.2" height="5.2" rx="1" transform="rotate(45 110.6 40.6)" fill="currentColor" />
      <rect x="118" y="38" width="5.2" height="5.2" rx="1" transform="rotate(45 120.6 40.6)" fill="currentColor" />
    </svg>
  );
}

export default function Logo({
  size = 38,
  href,
  monochrome = false,
  showTagline = false,
}: {
  size?: number;
  href?: string;
  monochrome?: boolean;
  showTagline?: boolean;
}) {
  const inner = (
    <span className="seet-lockup" dir="ltr">
      <LogoMark size={size} monochrome={monochrome} />
      <span className="seet-word-col">
        <span className="seet-word-en">Seet</span>
        <SeetArabicCalligraphy monochrome={monochrome} />
        {showTagline && <span className="seet-tagline">BRANDING AI PLATFORM</span>}
      </span>
    </span>
  );
  return href ? (
    <a href={href} className={`mark ${monochrome ? "mono" : ""}`} aria-label="Seet صيت">
      {inner}
    </a>
  ) : (
    <span className={`mark ${monochrome ? "mono" : ""}`}>{inner}</span>
  );
}
