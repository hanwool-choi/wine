"use client";
import { useState } from "react";
import type { WineType } from "@/lib/types";

const TINT: Record<WineType, string> = {
  red: "var(--color-t-red)",
  white: "var(--color-t-white)",
  rose: "var(--color-t-rose)",
  sparkling: "var(--color-t-sparkling)",
  dessert: "var(--color-t-dessert)",
  other: "var(--color-t-other)",
};

/** Bottle photo, or a quiet silhouette in the wine's colour when no picture is available. */
export function BottleImage({ src, type, alt, className = "" }: { src?: string; type: WineType; alt: string; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const show = src && broken !== src;
  return (
    <div className={`relative overflow-hidden bg-shelf ${className}`}>
      {show ? (
        // External hosts vary per wine, so a plain img avoids a remote-image allowlist.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(src)}
          className="h-full w-full object-contain mix-blend-multiply"
        />
      ) : (
        <svg viewBox="0 0 40 100" className="absolute inset-0 m-auto h-[72%] max-h-64" aria-hidden>
          <path
            d="M16 4h8v22c0 4 9 8 9 18v50a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V44c0-10 9-14 9-18z"
            fill={TINT[type]}
            opacity={0.9}
          />
          <rect x="9" y="56" width="22" height="20" rx="1.5" fill="var(--color-shelf)" opacity={0.85} />
        </svg>
      )}
    </div>
  );
}

export { TINT };
