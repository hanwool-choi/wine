"use client";
import { AnimatePresence, motion, MotionConfig, useMotionValueEvent, useScroll } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import type { Wine } from "@/lib/types";
import { clearError, reload, remove, replaceAll, upsert, useCellar } from "@/lib/use-cellar";
import { averageRating } from "@/lib/wine-utils";
import { AddSheet } from "./add-sheet";
import { CellarList } from "./cellar-list";
import { CorkJar, JAR_CAPACITY } from "./cork-jar";
import { CountUp } from "./count-up";
import { PourGlass } from "./pour-glass";
import { SettingsSheet } from "./settings-sheet";
import { Button, Card } from "./ui";
import { WineDetail } from "./wine-detail";

export function CellarApp() {
  const { wines, mode, error } = useCellar();
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [settings, setSettings] = useState(false);
  const [compact, setCompact] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => setCompact(y > 44));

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

  return (
    <MotionConfig reducedMotion="user">
      <header
        className={`pt-safe sticky top-0 z-20 transition-colors duration-200 ${compact ? "bg-canvas/85 backdrop-blur-xl" : "bg-canvas"}`}
      >
        <div className="mx-auto flex h-12 max-w-xl items-center justify-between px-3">
          <span className="w-11" />
          <motion.span animate={{ opacity: compact ? 1 : 0, y: compact ? 0 : 6 }} className="text-[17px] font-semibold" aria-hidden={!compact}>
            우리 셀러
          </motion.span>
          <button type="button" onClick={() => setSettings(true)} className="press grid h-11 w-11 place-items-center rounded-full text-g700" aria-label="설정">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
              <path d="M4 7h9M17 7h3M4 17h3M11 17h9" strokeLinecap="round" />
              <circle cx="15" cy="7" r="2.2" />
              <circle cx="9" cy="17" r="2.2" />
            </svg>
          </button>
        </div>
      </header>

      <main className="mx-auto min-h-dvh max-w-xl px-4 pb-36">
        <h1 className="px-1 pt-1 pb-4 text-[28px] leading-tight font-bold tracking-[-0.03em]">우리 셀러</h1>

        {mode === "locked" && (
          <button type="button" onClick={() => setSettings(true)} className="press mb-3 w-full rounded-[18px] bg-accent-soft p-4 text-left text-[15px] font-medium text-accent">
            함께 쓰는 셀러가 잠겨 있어요. 눌러서 암호를 입력해 주세요.
          </button>
        )}

        {mode !== "loading" && wines.length === 0 ? (
          <EmptyState onAdd={() => setAdding(true)} />
        ) : wines.length > 0 ? (
          <>
            <Summary wines={wines} />
            <CellarList wines={wines} onOpen={open} />
          </>
        ) : null}
      </main>

      {wines.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-canvas from-60% to-transparent px-4 pt-8 pb-safe">
          <div className="pointer-events-auto mx-auto max-w-xl">
            <Button className="w-full" onClick={() => setAdding(true)}>
              와인 기록하기
            </Button>
          </div>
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
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -20, opacity: 0 }}
            className="fixed inset-x-4 top-[max(0.75rem,env(safe-area-inset-top))] z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-g800/95 px-4 py-3.5 text-[15px] text-white backdrop-blur"
          >
            {error}
            <button type="button" onClick={clearError} className="shrink-0 font-semibold text-accent-soft">
              확인
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

function Summary({ wines }: { wines: Wine[] }) {
  const avgs = wines.map(averageRating).filter((v): v is number => v != null);
  const avg = avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : null;
  const month = new Date().toISOString().slice(0, 7);
  const thisMonth = wines.filter((w) => w.drankAt?.startsWith(month)).length;
  const overflow = wines.length - JAR_CAPACITY;
  return (
    <Card className="flex items-center gap-4 px-5 py-4">
      <div className="relative shrink-0">
        <CorkJar count={wines.length} className="h-[132px] w-[106px]" />
        {overflow > 0 && (
          <span className="num absolute -top-1 -right-2 rounded-full bg-accent px-2 py-0.5 text-[12px] font-bold text-white">+{overflow}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-g800">함께 마신 와인</p>
        <p className="mt-0.5 text-[13px] leading-snug text-g500">한 병 마실 때마다 코르크가 하나씩 쌓여요</p>
        <dl className="mt-4 grid grid-cols-2 gap-3">
          {[
            { label: "평균 별점", value: avg, unit: "", decimals: 1 },
            { label: "이번 달", value: thisMonth, unit: "병", decimals: 0 },
          ].map((s) => (
            <div key={s.label}>
              <dt className="text-[13px] text-g600">{s.label}</dt>
              <dd className="mt-1 text-[20px] leading-none font-bold tracking-tight text-g900">
                {s.value == null ? "-" : <CountUp value={s.value} decimals={s.decimals} />}
                <span className="ml-0.5 text-[14px] font-semibold text-g700">{s.unit}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  const [v, setV] = useState(0);
  // One orchestrated moment: the glass pours itself once when the cellar is empty.
  useEffect(() => {
    const t = setTimeout(() => setV(3.5), 450);
    return () => clearTimeout(t);
  }, []);
  return (
    <Card className="flex flex-col items-center px-6 pt-10 pb-6 text-center">
      <PourGlass value={v} onChange={setV} label="연습용 잔" />
      <h2 className="mt-6 text-[22px] leading-snug font-bold tracking-[-0.02em]">첫 와인을 기록해 보세요</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-g600">
        이름을 검색하거나 라벨을 찍으면
        <br />
        사진과 평점, 향을 찾아서 채워 드려요
      </p>
      <Button className="mt-8 w-full" onClick={onAdd}>
        와인 기록하기
      </Button>
    </Card>
  );
}
