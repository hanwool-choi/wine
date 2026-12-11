"use client";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import type { Wine, WineType } from "@/lib/types";
import { WINE_TYPES } from "@/lib/types";
import { useSettings } from "@/lib/settings";
import { averageRating } from "@/lib/wine-utils";
import { BottleImage } from "./bottle-image";
import { Card } from "./ui";

type Sort = "recent" | "best";

export function CellarList({ wines, onOpen }: { wines: Wine[]; onOpen: (id: string) => void }) {
  const { names } = useSettings();
  const [type, setType] = useState<WineType | "all">("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [query, setQuery] = useState("");

  const tabs = useMemo(() => [{ id: "all" as const, label: "전체" }, ...WINE_TYPES.filter((t) => wines.some((w) => w.type === t.id))], [wines]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return wines
      .filter((w) => type === "all" || w.type === type)
      .filter((w) => !q || `${w.name} ${w.producer ?? ""} ${w.region ?? ""} ${w.vintage ?? ""} ${w.place ?? ""} ${w.food ?? ""} ${w.boughtAt ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) =>
        sort === "best"
          ? (averageRating(b) ?? -1) - (averageRating(a) ?? -1)
          : (b.drankAt ?? "").localeCompare(a.drankAt ?? "") || b.createdAt - a.createdAt,
      );
  }, [wines, type, sort, query]);

  return (
    <Card className="mt-3 overflow-hidden" aria-label="와인 목록">
      <div className="px-5 pt-5">
        <label className="flex h-11 items-center gap-2 rounded-xl bg-fill px-3.5">
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-g500" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" strokeLinecap="round" />
          </svg>
          <span className="sr-only">셀러에서 찾기</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이름, 지역, 산 곳, 음식으로 찾기"
            className="h-full w-full bg-transparent text-[16px] text-g900 outline-none placeholder:text-g500"
          />
        </label>
      </div>

      <div className="mt-2 flex items-center border-b border-g200 pl-3">
        <div className="no-scrollbar flex flex-1 overflow-x-auto" role="tablist" aria-label="종류">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={type === t.id}
              onClick={() => setType(t.id)}
              className="relative shrink-0 px-2.5 py-3 text-[15px] font-semibold text-g500 transition-colors aria-selected:text-g900"
            >
              {t.label}
              {type === t.id && (
                <motion.span layoutId="tab-line" className="absolute inset-x-2.5 -bottom-px h-[2px] rounded-full bg-g900" transition={{ type: "spring", stiffness: 500, damping: 40 }} />
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setSort((s) => (s === "recent" ? "best" : "recent"))}
          className="flex shrink-0 items-center gap-0.5 px-4 py-3 text-[14px] font-medium text-g600"
          aria-label={`정렬 바꾸기, 지금은 ${sort === "recent" ? "최근 마신 순" : "별점 높은 순"}`}
        >
          {sort === "recent" ? "최근 순" : "별점 순"}
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
            <path d="M8 10l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <ul className="py-1.5">
        <AnimatePresence initial={false}>
          {shown.map((w) => {
            const avg = averageRating(w);
            const sub = [w.producer || w.region || w.country, w.vintage].filter(Boolean).join(", ");
            return (
              <motion.li key={w.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <button type="button" onClick={() => onOpen(w.id)} className="press-row flex w-full items-center gap-4 px-5 py-3 text-left">
                  <motion.div layoutId={`bottle-${w.id}`} className="shrink-0 overflow-hidden rounded-[14px]">
                    <BottleImage src={w.photo || w.imageUrl} type={w.type} alt="" className="h-[68px] w-[52px]" />
                  </motion.div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[16px] leading-[1.35] font-semibold text-g900">{w.name}</p>
                    {sub && <p className="mt-0.5 truncate text-[14px] text-g600">{sub}</p>}
                    <p className="num mt-1 flex gap-3 text-[13px] text-g500">
                      {(["a", "b"] as const).map((who) => (
                        <span key={who}>
                          {names[who]} <span className={w.ratings[who] ? "font-semibold text-g700" : ""}>{w.ratings[who]?.toFixed(1) ?? "-"}</span>
                        </span>
                      ))}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {avg != null ? (
                      <span className="num text-[20px] font-bold tracking-tight text-wine">{avg.toFixed(1)}</span>
                    ) : (
                      <span className="rounded-md bg-accent-soft px-2 py-1 text-[12px] font-semibold text-accent">평가 전</span>
                    )}
                  </div>
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {shown.length === 0 && <p className="px-5 pt-6 pb-10 text-center text-[15px] text-g500">찾는 와인이 없어요</p>}
    </Card>
  );
}
