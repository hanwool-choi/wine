"use client";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useEffect, useId, useRef } from "react";
import { snapRating } from "@/lib/wine-utils";

// Bowl geometry inside a 60×92 viewBox.
const BOWL_TOP = 8;
const BOWL_BOTTOM = 52;
const BOWL = "M9 8 H51 C51 33 44 50 30 52 C16 50 9 33 9 8 Z";

interface Props {
  value: number;
  onChange?: (v: number) => void;
  label: string;
  size?: "lg" | "sm";
}

/**
 * Rating by pouring: drag up and down on the glass to fill it, half a glass-mark at a time.
 * Works as a slider for keyboards and screen readers.
 */
export function PourGlass({ value, onChange, label, size = "lg" }: Props) {
  const clipId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const level = useMotionValue(value);
  const tilt = useMotionValue(0);
  const liquidY = useTransform(level, (v) => BOWL_BOTTOM - (v / 5) * (BOWL_BOTTOM - BOWL_TOP));
  const waveX = useTransform(tilt, (t) => t * 6);
  const last = useRef(value);
  const readOnly = !onChange;

  useEffect(() => {
    const ctrl = animate(level, value, { type: "spring", stiffness: 260, damping: 22 });
    // A small slosh whenever the level changes.
    if (value !== last.current) {
      animate(tilt, [0, value > last.current ? 1 : -1, -0.5, 0], { duration: 0.7, ease: "easeOut" });
      last.current = value;
    }
    return () => ctrl.stop();
  }, [value, level, tilt]);

  function valueAt(clientY: number) {
    const r = ref.current!.getBoundingClientRect();
    const top = r.top + (BOWL_TOP / 92) * r.height;
    const bottom = r.top + (BOWL_BOTTOM / 92) * r.height;
    return snapRating(((bottom - clientY) / (bottom - top)) * 5 + 0.25);
  }

  function set(v: number) {
    if (v === value || !onChange) return;
    onChange(v);
    if ("vibrate" in navigator) navigator.vibrate?.(6);
  }

  const w = size === "lg" ? 76 : 22;

  return (
    <div
      ref={ref}
      role={readOnly ? "img" : "slider"}
      aria-label={readOnly ? `${label} ${value || "평가 없음"}` : `${label} 별점`}
      aria-valuemin={readOnly ? undefined : 0}
      aria-valuemax={readOnly ? undefined : 5}
      aria-valuenow={readOnly ? undefined : value}
      aria-valuetext={readOnly ? undefined : value ? `5점 중 ${value}점` : "평가 없음"}
      tabIndex={readOnly ? undefined : 0}
      className={readOnly ? "shrink-0" : "shrink-0 cursor-ns-resize touch-none select-none"}
      style={{ width: w, height: (w * 92) / 60 }}
      onPointerDown={(e) => {
        if (readOnly) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        set(valueAt(e.clientY));
      }}
      onPointerMove={(e) => {
        if (readOnly || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        set(valueAt(e.clientY));
      }}
      onKeyDown={(e) => {
        if (readOnly) return;
        if (e.key === "ArrowUp" || e.key === "ArrowRight") set(snapRating(value + 0.5));
        else if (e.key === "ArrowDown" || e.key === "ArrowLeft") set(snapRating(value - 0.5));
        else if (e.key === "Home") set(0);
        else if (e.key === "End") set(5);
        else return;
        e.preventDefault();
      }}
    >
      <svg viewBox="0 0 60 92" className="h-full w-full overflow-visible" aria-hidden>
        <defs>
          <clipPath id={clipId}>
            <path d={BOWL} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <motion.g style={{ y: liquidY }}>
            <motion.path
              style={{ x: waveX }}
              d="M-20 0 Q-12.5 -2.2 -5 0 T10 0 T25 0 T40 0 T55 0 T70 0 T85 0 V60 H-20 Z"
              className="fill-claret"
            />
          </motion.g>
        </g>
        <path d={BOWL} fill="none" className="stroke-ink" strokeWidth={size === "lg" ? 1.6 : 3} strokeLinejoin="round" />
        <path d="M30 52 V82" className="stroke-ink" strokeWidth={size === "lg" ? 1.6 : 3} />
        <path d="M18 84 H42" className="stroke-ink" strokeWidth={size === "lg" ? 1.6 : 3} strokeLinecap="round" />
        {size === "lg" &&
          [1, 2, 3, 4].map((i) => {
            const y = BOWL_BOTTOM - (i / 5) * (BOWL_BOTTOM - BOWL_TOP);
            return <line key={i} x1={51.5} x2={55} y1={y} y2={y} className="stroke-ink-3" strokeWidth={0.8} />;
          })}
      </svg>
    </div>
  );
}
