"use client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import type { Wine } from "@/lib/types";
import { clearError, reload, remove, replaceAll, upsert, useCellar } from "@/lib/use-cellar";
import { AddSheet } from "./add-sheet";
import { CellarList } from "./cellar-list";
import { PourGlass } from "./pour-glass";
import { SettingsSheet } from "./settings-sheet";
import { WineDetail } from "./wine-detail";

export function CellarApp() {
  const { wines, mode, error } = useCellar();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [settings, setSettings] = useState(false);

  // The phone's back gesture should close the wine, not leave the app.
  useEffect(() => {
    const onPop = () => setOpenId(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const open = useCallback((id: string) => {
    history.pushState({ wine: id }, "");
    setOpenId(id);
  }, []);
  const close = useCallback(() => {
    if (history.state?.wine) history.back();
    else setOpenId(null);
  }, []);

  const current = wines.find((w) => w.id === openId);
  const rated = wines.filter((w) => Object.values(w.ratings).some(Boolean)).length;

  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto min-h-dvh max-w-xl px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32">
        <header className="flex items-start justify-between pt-3 pb-4">
          <div>
            <h1 className="text-[34px] leading-none font-bold tracking-[-0.035em]">우리 셀러</h1>
            {wines.length > 0 && (
              <p className="num mt-2.5 text-[15px] text-ink-2">
                함께 마신 와인 {wines.length}병{rated < wines.length && `, 아직 평가 안 한 ${wines.length - rated}병`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSettings(true)}
            className="-mr-2 grid h-11 w-11 place-items-center rounded-full active:bg-shelf"
            aria-label="설정"
          >
            <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" strokeLinecap="round" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
            </svg>
          </button>
        </header>

        {mode !== "loading" && wines.length === 0 && <EmptyState onAdd={() => setAdding(true)} />}
        {mode === "locked" && (
          <button type="button" onClick={() => setSettings(true)} className="mb-4 w-full rounded-2xl bg-claret-soft p-4 text-left text-sm text-claret">
            함께 쓰는 셀러가 암호로 잠겨 있어요. 설정에서 암호를 입력해 주세요.
          </button>
        )}

        <CellarList wines={wines} onOpen={open} />
      </main>

      {wines.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center bg-gradient-to-t from-glass via-glass/80 to-transparent px-5 pt-10 pb-safe">
          <motion.button
            type="button"
            onClick={() => setAdding(true)}
            whileTap={{ scale: 0.96 }}
            className="pointer-events-auto h-14 w-full max-w-sm rounded-full bg-ink text-[16px] font-semibold text-shelf shadow-[0_10px_30px_-12px_rgba(24,33,28,0.6)]"
          >
            마신 와인 기록하기
          </motion.button>
        </div>
      )}

      <AnimatePresence>
        {current && (
          <WineDetail
            key={current.id}
            wine={current}
            onChange={upsert}
            onDelete={() => {
              close();
              remove(current.id);
            }}
            onClose={close}
          />
        )}
      </AnimatePresence>

      <AddSheet
        open={adding}
        onClose={() => setAdding(false)}
        onAdd={(w: Wine) => {
          upsert(w);
          setAdding(false);
          open(w.id);
        }}
      />
      <SettingsSheet open={settings} onClose={() => setSettings(false)} wines={wines} mode={mode} onImport={replaceAll} onReload={reload} />

      <AnimatePresence>
        {error && (
          <motion.div
            role="status"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-shelf"
          >
            {error}
            <button type="button" onClick={clearError} className="shrink-0 font-semibold">
              닫기
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  const [v, setV] = useState(0);
  // The one orchestrated moment: the glass pours itself once when the cellar is empty.
  useEffect(() => {
    const t = setTimeout(() => setV(3.5), 450);
    return () => clearTimeout(t);
  }, []);
  return (
    <section className="flex flex-col items-start pt-14">
      <PourGlass value={v} onChange={setV} label="연습용 잔" />
      <h2 className="mt-8 text-2xl leading-snug font-bold tracking-tight">
        첫 병을 기록해 보세요.
      </h2>
      <p className="mt-3 max-w-[30ch] text-[16px] leading-relaxed text-ink-2">
        이름을 검색하거나 라벨을 찍으면 사진과 다른 사람들의 평점, 향미를 찾아 붙여 둘게요. 별점은 잔을 채워서 매겨요.
      </p>
      <button type="button" onClick={onAdd} className="mt-8 h-14 rounded-full bg-ink px-7 text-[16px] font-semibold text-shelf active:scale-[0.97]">
        마신 와인 기록하기
      </button>
    </section>
  );
}
