"use client";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import type { Wine, WineType } from "@/lib/types";
import { WINE_TYPES } from "@/lib/types";
import { useSettings } from "@/lib/settings";
import { averageRating } from "@/lib/wine-utils";
import { BottleImage } from "./bottle-image";
import { PourGlass } from "./pour-glass";

type Sort = "recent" | "best";

export function CellarList({ wines, onOpen }: { wines: Wine[]; onOpen: (id: string) => void }) {
  const { names } = useSettings();
  const [type, setType] = useState<WineType | "all">("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [query, setQuery] = useState("");

  const presentTypes = useMemo(() => WINE_TYPES.filter((t) => wines.some((w) => w.type === t.id)), [wines]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return wines
      .filter((w) => type === "all" || w.type === type)
      .filter((w) => !q || `${w.name} ${w.producer ?? ""} ${w.region ?? ""} ${w.vintage ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) =>
        sort === "best"
          ? (averageRating(b) ?? -1) - (averageRating(a) ?? -1)
          : (b.drankAt ?? "").localeCompare(a.drankAt ?? "") || b.createdAt - a.createdAt,
      );
  }, [wines, type, sort, query]);

  if (!wines.length) return null;

  return (
    <>
      <div className="sticky top-0 z-10 -mx-5 bg-glass/90 px-5 pt-2 pb-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
        <label className="block flex-1">
          <span className="sr-only">셀러에서 찾기</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="셀러에서 찾기"
            className="h-11 w-full rounded-full bg-shelf px-4 text-[16px] outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-ink/15"
          />
        </label>
          <button
            type="button"
            onClick={() => setSort((s) => (s === "recent" ? "best" : "recent"))}
            className="h-11 shrink-0 rounded-full px-3 text-sm font-medium text-ink-2 active:bg-shelf"
            aria-label={`정렬 바꾸기, 지금은 ${sort === "recent" ? "최근 마신 순" : "평점 높은 순"}`}
          >
            {sort === "recent" ? "최근 순" : "평점 순"}
          </button>
        </div>
        <div className="no-scrollbar -mx-5 mt-3 flex items-center gap-1.5 overflow-x-auto px-5">
          {[{ id: "all" as const, label: "전체" }, ...presentTypes].map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={type === t.id}
              onClick={() => setType(t.id)}
              className="relative shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium text-ink-2 aria-pressed:text-shelf"
            >
              {type === t.id && (
                <motion.span layoutId="type-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 500, damping: 38 }} />
              )}
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-1">
        <AnimatePresence initial={false}>
          {shown.map((w) => {
            const avg = averageRating(w);
            return (
              <motion.li key={w.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -24 }}>
                <button
                  type="button"
                  onClick={() => onOpen(w.id)}
                  className="group flex w-full items-center gap-4 py-3 text-left transition-transform active:scale-[0.985]"
                >
                  <motion.div layoutId={`bottle-${w.id}`} className="shrink-0 overflow-hidden rounded-2xl">
                    <BottleImage src={w.photo || w.imageUrl} type={w.type} alt="" className="h-[92px] w-[68px]" />
                  </motion.div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[17px] leading-snug font-semibold tracking-[-0.01em]">
                      {w.name}
                      {w.vintage && <span className="num ml-1.5 font-normal text-ink-3">{w.vintage}</span>}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-ink-3">{w.producer || w.region || w.country || " "}</p>
                    <div className="mt-2 flex items-center gap-3 text-[13px] text-ink-2">
                      {(["a", "b"] as const).map((who) => (
                        <span key={who} className="flex items-center gap-1">
                          <PourGlass value={w.ratings[who] ?? 0} label={names[who]} size="sm" />
                          <span className="num">{w.ratings[who]?.toFixed(1) ?? "–"}</span>
                          <span className="text-ink-3">{names[who]}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                  {avg != null && (
                    <span className="num self-start pt-1 text-[22px] font-bold tracking-tight text-claret" aria-label={`평균 ${avg}점`}>
                      {avg.toFixed(1)}
                    </span>
                  )}
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {shown.length === 0 && <p className="py-10 text-center text-sm text-ink-3">조건에 맞는 와인이 없어요.</p>}
    </>
  );
}
