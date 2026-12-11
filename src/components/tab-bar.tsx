"use client";
import { motion } from "motion/react";

export type Tab = "cellar" | "wish" | "recommend" | "report";

export const TAB_TITLES: Record<Tab, string> = {
  cellar: "우리 셀러",
  wish: "마실 와인",
  recommend: "추천",
  report: "리포트",
};

const ICONS: Record<Tab, React.ReactNode> = {
  cellar: (
    <>
      <path d="M8 3h8c0 6-1.6 9.4-4 9.6C9.6 12.4 8 9 8 3z" />
      <path d="M12 12.6V20M8.5 20.5h7" strokeLinecap="round" />
    </>
  ),
  wish: (
    <>
      <path d="M6.5 4h11a1 1 0 0 1 1 1v15.2l-6.5-4-6.5 4V5a1 1 0 0 1 1-1z" strokeLinejoin="round" />
    </>
  ),
  recommend: (
    <>
      <path d="M11 3.5c.6 4.2 2.3 5.9 6.5 6.5-4.2.6-5.9 2.3-6.5 6.5-.6-4.2-2.3-5.9-6.5-6.5 4.2-.6 5.9-2.3 6.5-6.5z" strokeLinejoin="round" />
      <path d="M18 15.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z" strokeLinejoin="round" />
    </>
  ),
  report: (
    <>
      <path d="M5 20V12M10 20V6M15 20v-9M20 20V9" strokeLinecap="round" />
    </>
  ),
};

/** iOS-style tab bar; the active tab's icon fills with the accent. */
export function TabBar({ tab, onChange, wishCount }: { tab: Tab; onChange: (t: Tab) => void; wishCount: number }) {
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-g200 bg-card/90 backdrop-blur-xl" aria-label="메뉴">
      <div className="mx-auto grid h-14 max-w-xl grid-cols-4">
        {(Object.keys(TAB_TITLES) as Tab[]).map((t) => {
          const on = t === tab;
          return (
            <button
              key={t}
              type="button"
              onClick={() => onChange(t)}
              aria-current={on ? "page" : undefined}
              className={`press relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${on ? "text-accent" : "text-g500"}`}
            >
              <motion.svg
                viewBox="0 0 24 24"
                className="h-6 w-6"
                fill={on && t !== "report" ? "currentColor" : "none"}
                fillOpacity={0.16}
                stroke="currentColor"
                strokeWidth="1.9"
                animate={{ scale: on ? 1.06 : 1 }}
                aria-hidden
              >
                {ICONS[t]}
              </motion.svg>
              {TAB_TITLES[t]}
              {t === "wish" && wishCount > 0 && (
                <span className="num absolute top-1.5 left-[calc(50%+6px)] min-w-4 rounded-full bg-accent px-1 text-[10px] leading-4 text-white">
                  {wishCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
