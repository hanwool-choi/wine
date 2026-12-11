"use client";
import { AnimatePresence, motion } from "motion/react";
import type { Wine } from "@/lib/types";
import { BottleImage } from "./bottle-image";
import { Button, Card } from "./ui";

/** Bottles saved for later: from a recommendation, a search, or a friend's tip. */
export function WishList({
  wines,
  onOpen,
  onAdd,
  onDrank,
  onRecommend,
}: {
  wines: Wine[];
  onOpen: (id: string) => void;
  onAdd: () => void;
  onDrank: (w: Wine) => void;
  onRecommend: () => void;
}) {
  if (wines.length === 0) {
    return (
      <Card className="flex flex-col items-center px-6 pt-10 pb-6 text-center">
        <svg viewBox="0 0 64 64" className="h-16 w-16 text-g300" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
          <path d="M18 8h28a2 2 0 0 1 2 2v46l-16-10-16 10V10a2 2 0 0 1 2-2z" strokeLinejoin="round" />
        </svg>
        <h2 className="mt-5 text-[22px] leading-snug font-bold tracking-[-0.02em]">다음에 마실 와인을 담아 두세요</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-g600">
          추천에서 담거나 직접 추가하면
          <br />
          매장에서 바로 꺼내 볼 수 있어요
        </p>
        <div className="mt-8 grid w-full gap-2">
          <Button onClick={onRecommend}>매장별 추천 보기</Button>
          <Button tone="secondary" onClick={onAdd}>
            직접 추가하기
          </Button>
        </div>
      </Card>
    );
  }

  const sorted = [...wines].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <Card className="overflow-hidden py-2" aria-label="마실 와인 목록">
      <ul>
        <AnimatePresence initial={false}>
          {sorted.map((w) => (
            <motion.li key={w.id} layout exit={{ opacity: 0, x: 40 }} className="flex items-center gap-3 pr-4">
              <button type="button" onClick={() => onOpen(w.id)} className="press-row flex min-w-0 flex-1 items-center gap-4 py-3 pl-5 text-left">
                <BottleImage src={w.photo ?? w.imageUrl} type={w.type} alt="" className="h-[68px] w-[52px] shrink-0 rounded-xl" />
                <span className="min-w-0">
                  <span className="line-clamp-2 text-[16px] leading-snug font-semibold text-g900">
                    {w.name}
                    {w.vintage && <span className="num font-medium text-g500"> {w.vintage}</span>}
                  </span>
                  <span className="mt-0.5 block truncate text-[14px] text-g500">{w.wishNote ?? w.producer ?? w.country ?? "메모 없음"}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => onDrank(w)}
                className="press h-9 shrink-0 rounded-full bg-accent-soft px-3.5 text-[14px] font-semibold text-accent"
              >
                마셨어요
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </Card>
  );
}
