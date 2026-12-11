"use client";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { BUDGETS, hasTaste, PURPOSES, STORES, tasteProfile, wishFromPick, type Budget, type Purpose, type Store } from "@/lib/recommend";
import { authHeaders } from "@/lib/settings";
import type { Pick, Recommendation, Wine } from "@/lib/types";
import { WINE_TYPES } from "@/lib/types";
import { guessType } from "@/lib/wine-utils";
import { BottleImage } from "./bottle-image";
import { Button, Card, CardTitle, Spinner } from "./ui";

interface Form {
  store: Store;
  budget: Budget;
  purpose: Purpose;
  useTaste: boolean;
}

const FORM_KEY = "cellar:rec-form";
const LAST_KEY = "cellar:rec-last";

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? { ...fallback, ...(JSON.parse(v) as T) } : fallback;
  } catch {
    return fallback;
  }
}

type Last = { form: Form; rec: Recommendation } | null;

/** Store-and-occasion recommendations, researched on the web and cached for a day on the server. */
export function RecommendView({ wines, onSave }: { wines: Wine[]; onSave: (w: Wine) => void }) {
  // This view mounts only on the client (after a tab tap), so reading storage up front is safe.
  const [form, setForm] = useState<Form>(() => read<Form>(FORM_KEY, { store: "이마트", budget: "1~3만 원", purpose: "데일리", useTaste: true }));
  const [last, setLast] = useState<Last>(() => read<Last>(LAST_KEY, null));
  const [status, setStatus] = useState<{ loading: boolean; error?: string }>({ loading: false });
  const taste = useMemo(() => tasteProfile(wines), [wines]);
  const canTaste = hasTaste(taste);

  const update = (p: Partial<Form>) => {
    const next = { ...form, ...p };
    setForm(next);
    localStorage.setItem(FORM_KEY, JSON.stringify(next));
  };

  async function run(refresh = false) {
    setStatus({ loading: true });
    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "content-type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          store: form.store,
          budget: form.budget,
          purpose: form.purpose,
          taste: form.useTaste && canTaste ? taste : undefined,
          refresh,
        }),
      });
      const data = (await res.json()) as { recommendation?: Recommendation; error?: string };
      if (!res.ok || !data.recommendation) {
        setStatus({ loading: false, error: data.error ?? "추천을 불러오지 못했어요." });
        return;
      }
      const next = { form, rec: data.recommendation };
      setLast(next);
      localStorage.setItem(LAST_KEY, JSON.stringify(next));
      setStatus({ loading: false });
    } catch {
      setStatus({ loading: false, error: "연결이 끊겼어요. 다시 시도해 주세요." });
    }
  }

  const saved = (p: Pick) => wines.some((w) => w.name.toLowerCase() === p.name.toLowerCase() && (w.producer ?? "") === (p.producer ?? ""));
  const save = (p: Pick, f: Form) => onSave(wishFromPick(p, f.store, f.purpose));

  return (
    <div className="space-y-3">
      <Card className="pb-5">
        <CardTitle>어디서 살까요?</CardTitle>
        <ChipGroup label="매장" options={STORES} value={form.store} onChange={(store) => update({ store })} />
        <ChipGroup label="예산" options={BUDGETS} value={form.budget} onChange={(budget) => update({ budget })} />
        <ChipGroup label="언제 마셔요?" options={PURPOSES} value={form.purpose} onChange={(purpose) => update({ purpose })} />

        <label className={`mx-5 mt-5 flex items-center justify-between gap-3 rounded-[14px] bg-fill px-4 py-3.5 ${canTaste ? "" : "opacity-60"}`}>
          <span>
            <span className="block text-[15px] font-semibold text-g800">우리 취향 반영</span>
            <span className="mt-0.5 block text-[13px] text-g500">
              {canTaste ? `좋아한 와인 ${taste.liked.length}병${taste.notes.length ? `, 자주 고른 노트 ${taste.notes.slice(0, 3).join("·")}` : ""}` : "별점을 매긴 와인이 생기면 쓸 수 있어요"}
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            disabled={!canTaste}
            checked={form.useTaste && canTaste}
            onChange={(e) => update({ useTaste: e.target.checked })}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className="relative h-[30px] w-[50px] shrink-0 rounded-full bg-g300 transition-colors peer-checked:bg-accent after:absolute after:top-[3px] after:left-[3px] after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
          />
        </label>

        <div className="px-5 pt-5">
          <Button className="w-full" disabled={status.loading} onClick={() => void run()}>
            {status.loading ? "찾는 중이에요" : "추천 받기"}
          </Button>
          <p className="mt-2 text-center text-[13px] text-g500">웹에서 지금 파는 와인을 찾아요. 30초~1분쯤 걸려요.</p>
        </div>
      </Card>

      <AnimatePresence mode="wait">
        {status.loading ? (
          <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Card className="py-3">
              <p className="flex items-center gap-2 px-5 py-2 text-[14px] font-medium text-g600">
                <Spinner /> {form.store}에서 {form.budget} 와인을 찾고 있어요
              </p>
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex gap-4 px-5 py-3" aria-hidden>
                  <span className="h-[84px] w-[62px] shrink-0 animate-pulse rounded-xl bg-fill" />
                  <span className="flex-1 space-y-2 pt-1">
                    <span className="block h-4 w-2/3 animate-pulse rounded bg-fill" />
                    <span className="block h-3.5 w-1/3 animate-pulse rounded bg-fill" />
                    <span className="block h-3.5 w-full animate-pulse rounded bg-fill" />
                  </span>
                </div>
              ))}
            </Card>
          </motion.div>
        ) : status.error ? (
          <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Card className="px-5 py-5 text-[15px] text-g700">
              {status.error}{" "}
              <button type="button" onClick={() => void run()} className="font-semibold text-accent">
                다시 시도
              </button>
            </Card>
          </motion.div>
        ) : last ? (
          <motion.div key={last.rec.at} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="overflow-hidden pb-2">
              <div className="flex items-start justify-between gap-3 px-5 pt-5">
                <div>
                  <h2 className="text-[18px] font-bold tracking-[-0.02em]">
                    {last.form.store} · {last.form.budget}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-g500">
                    {last.form.purpose} · {new Date(last.rec.at).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })} 기준
                  </p>
                </div>
                <button type="button" onClick={() => void run(true)} className="press shrink-0 rounded-full px-2 py-1 text-[14px] font-semibold text-accent">
                  새로 찾기
                </button>
              </div>
              {last.rec.picks.length === 0 && <p className="px-5 py-6 text-[15px] text-g500">조건에 맞는 와인을 찾지 못했어요. 예산이나 매장을 바꿔 보세요.</p>}
              <ul className="mt-2">
                {last.rec.picks.map((p, i) => (
                  <PickRow key={`${p.producer}-${p.name}-${i}`} p={p} i={i} saved={saved(p)} onSave={() => save(p, last.form)} />
                ))}
              </ul>
              {last.rec.note && <p className="mx-5 mt-2 mb-3 rounded-xl bg-fill px-4 py-3 text-[13px] leading-relaxed text-g600">{last.rec.note}</p>}
            </Card>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function ChipGroup<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset className="mt-4 px-5">
      <legend className="text-[14px] font-medium text-g600">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={o === value}
            onClick={() => onChange(o)}
            className="press h-9 rounded-full bg-fill px-3.5 text-[15px] font-medium text-g700 transition-colors aria-pressed:bg-accent aria-pressed:text-white"
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function PickRow({ p, i, saved, onSave }: { p: Pick; i: number; saved: boolean; onSave: () => void }) {
  const typeLabel = WINE_TYPES.find((t) => t.id === p.type)?.label;
  return (
    <motion.li initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="flex gap-4 px-5 py-3.5">
      <BottleImage src={p.imageUrl} type={p.type ?? guessType(p.name)} alt="" className="h-[84px] w-[62px] shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-[16px] leading-snug font-semibold text-g900">{p.name}</p>
        <p className="mt-0.5 truncate text-[13px] text-g500">{[p.producer, typeLabel, p.country].filter(Boolean).join(" · ")}</p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[14px]">
          {p.price && <span className="num font-bold text-g900">{p.price}</span>}
          {p.store && <span className="text-g600">{p.store}</span>}
          {p.rating && <span className="font-semibold text-wine">{p.rating}</span>}
        </p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-g700">{p.why}</p>
        <div className="mt-2.5 flex items-center gap-3">
          <button
            type="button"
            disabled={saved}
            onClick={onSave}
            className="press h-8 rounded-full bg-accent-soft px-3 text-[13px] font-semibold text-accent disabled:bg-fill disabled:text-g500"
          >
            {saved ? "담았어요" : "마실 와인에 담기"}
          </button>
          {p.url && (
            <a href={p.url} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-g500 underline underline-offset-2">
              출처
            </a>
          )}
        </div>
      </div>
    </motion.li>
  );
}
