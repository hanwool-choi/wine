"use client";
import { motion, useReducedMotion } from "motion/react";

const PER_ROW = 4;
const ROWS = 9;
export const JAR_CAPACITY = PER_ROW * ROWS;

// Deterministic jitter so the pile looks tossed in but never reshuffles between renders.
function jitter(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x) - 0.5;
}

function corkSpot(i: number) {
  const row = Math.floor(i / PER_ROW);
  const col = i % PER_ROW;
  const shift = row % 2 ? 6 : 0;
  return {
    x: 17 + shift + col * 21.5 + jitter(i, 1) * 3,
    y: 127 - row * 10.6 + jitter(i, 2) * 1.5,
    r: jitter(i, 3) * 26,
    stained: jitter(i, 4) > -0.15,
  };
}

/** A glass jar that collects one cork per wine logged. */
export function CorkJar({ count, className = "" }: { count: number; className?: string }) {
  const reduce = useReducedMotion();
  const shown = Math.min(count, JAR_CAPACITY);
  return (
    <svg viewBox="0 0 120 150" className={className} role="img" aria-label={`함께 마신 와인 ${count}병, 코르크 ${count}개`}>
      <defs>
        <clipPath id="jar-inside">
          <path d="M16 36h88v88a16 16 0 0 1-16 16H32a16 16 0 0 1-16-16z" />
        </clipPath>
        <linearGradient id="cork-body" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#dcb487" />
          <stop offset="1" stopColor="#c0905f" />
        </linearGradient>
      </defs>

      {/* glass */}
      <path d="M12 32h96v92a20 20 0 0 1-20 20H32a20 20 0 0 1-20-20z" className="fill-fill-2 stroke-g300" strokeWidth="2" />

      <g clipPath="url(#jar-inside)">
        {Array.from({ length: shown }, (_, i) => {
          const s = corkSpot(i);
          return (
            <motion.g
              key={i}
              initial={reduce ? false : { y: -150, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 18, delay: reduce ? 0 : Math.min(i * 0.05, 1.2) }}
            >
              <g transform={`translate(${s.x} ${s.y}) rotate(${s.r} 10 5)`}>
                <rect width="20" height="10" rx="3" fill="url(#cork-body)" stroke="#a87a4b" strokeWidth="0.8" />
                {s.stained && <path d="M17 0.4h0a3 3 0 0 1 2.6 4.6v0a3 3 0 0 1-2.6 4.6z" fill="#8e2337" opacity="0.75" />}
                <circle cx="6" cy="3.6" r="0.7" fill="#a87a4b" />
                <circle cx="11" cy="6.4" r="0.6" fill="#a87a4b" />
                <circle cx="14" cy="3.2" r="0.5" fill="#a87a4b" />
              </g>
            </motion.g>
          );
        })}
      </g>

      {/* glass shine and rim, drawn over the corks */}
      <path d="M22 46v70" stroke="white" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
      <rect x="8" y="24" width="104" height="10" rx="4" className="fill-card stroke-g300" strokeWidth="2" />
    </svg>
  );
}
