import React from "react";

type IconProps = { size?: number; className?: string };

const base = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
  "aria-hidden": true as const,
});

export function ArrowLeftIcon({ size = 16, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M19 12H5M12 19l-7-7 7-7" /></svg>;
}
export function ArrowRightIcon({ size = 16, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M5 12h14M12 5l7 7-7 7" /></svg>;
}
export function ArrowUpRightIcon({ size = 16, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M7 17L17 7M8 7h9v9" /></svg>;
}
export function ArrowDownIcon({ size = 16, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M12 5v14M19 12l-7 7-7-7" /></svg>;
}
export function ChevronDownIcon({ size = 14, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M6 9l6 6 6-6" /></svg>;
}
export function UserIcon({ size = 16, className }: IconProps) {
  return <svg {...base(size, className)}><circle cx="12" cy="8" r="4" /><path d="M4 20c1.6-3.8 5-5.5 8-5.5s6.4 1.7 8 5.5" /></svg>;
}
export function LogoutIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>;
}
export function PhoneIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" /></svg>;
}
export function PinIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>;
}
export function MailIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><rect x="2" y="4" width="20" height="16" rx="2.5" /><path d="M22 7l-10 6L2 7" /></svg>;
}
export function HeartIcon({ size = 16, filled = false, className }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base(size, className)} fill={filled ? "currentColor" : "none"}>
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}
export function CheckIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)} strokeWidth={2.2}><path d="M20 6L9 17l-5-5" /></svg>;
}
export function AlertIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><circle cx="12" cy="12" r="9.5" /><path d="M12 8v5M12 16.5h.01" /></svg>;
}
export function RefreshIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M21 12a9 9 0 0 1-15.3 6.36L3 16M3 12a9 9 0 0 1 15.3-6.36L21 8" /><path d="M21 3v5h-5M3 21v-5h5" /></svg>;
}
export function SendIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" /></svg>;
}
export function LinkIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>;
}
export function ShieldCheckIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></svg>;
}
export function ChartIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-7" /></svg>;
}
export function SparkIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9L12 3z" /></svg>;
}
export function CopyIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><rect x="9" y="9" width="13" height="13" rx="2.5" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>;
}
export function LayersIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg>;
}
export function PlusIcon({ size = 16, className }: IconProps) {
  return <svg {...base(size, className)} strokeWidth={2.2}><path d="M12 5v14M5 12h14" /></svg>;
}
export function SearchIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
}
export function TrashIcon({ size = 14, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /></svg>;
}
export function CloseIcon({ size = 15, className }: IconProps) {
  return <svg {...base(size, className)} strokeWidth={2}><path d="M18 6L6 18M6 6l12 12" /></svg>;
}

/** Crisp platform icon badge for Settings, Publish, and Ads. */
export function PlatformIcon({ platform, size = 18 }: { platform: string; size?: number }) {
  if (platform === "instagram") {
    return (
      <svg {...base(size)}>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (platform === "facebook") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H8v3h2v6h3v-6h3l.6-3H13v-2c0-.6.4-1 1-1z" />
      </svg>
    );
  }
  if (platform === "tiktok") {
    return (
      <svg {...base(size)}>
        <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
      </svg>
    );
  }
  if (platform === "x") {
    return (
      <svg {...base(size)}>
        <path d="M4 4l16 16M20 4L4 20" />
      </svg>
    );
  }
  if (platform === "meta_ads") {
    return (
      <svg {...base(size)}>
        <path d="M3 11l18-5v12L3 13v-2z" />
        <path d="M7 14v4a2 2 0 0 0 2 2h1" />
      </svg>
    );
  }
  return (
    <svg {...base(size)}>
      <circle cx="12" cy="12" r="8" />
      <path d="M8.5 14.5c1 1.3 2.2 2 3.5 2s2.5-.7 3.5-2" />
    </svg>
  );
}

export function GridIcon({ size = 20, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z" /></svg>;
}

export function ReelIcon({ size = 20, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M4 5h16v14H4zM10 9l5 3-5 3z" /></svg>;
}

export function FlameIcon({ size = 20, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M12 3c3 4 6 6 6 10a6 6 0 0 1-12 0c0-2 1-3 2-4 1 2 2 2 2 2 0-3 0-5 2-8z" /></svg>;
}

export function MegaphoneIcon({ size = 20, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M4 10v4h3l8 4V6l-8 4zM18 9v6" /></svg>;
}

export function BookIcon({ size = 20, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M5 4h11l3 3v13H5zM9 10h6M9 14h6" /></svg>;
}

export function PathIcon({ size = 20, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M4 18l6-6 4 4 6-9M20 7v5M20 7h-5" /></svg>;
}

export function PaletteIcon({ size = 20, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M12 3l8 5v8l-8 5-8-5V8zM12 8v8" /></svg>;
}

export function GaugeIcon({ size = 20, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M4 13a8 8 0 0 1 16 0M12 13l4-4" /></svg>;
}

export function MoreIcon({ size = 20, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M5 12h.01M12 12h.01M19 12h.01" /></svg>;
}

export function BarsIcon({ size = 20, className }: IconProps) {
  return <svg {...base(size, className)}><path d="M5 20v-9M12 20V4M19 20v-6" /></svg>;
}
