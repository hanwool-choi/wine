"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Insights, Person, Wine, WineType } from "@/lib/types";
import { WINE_TYPES } from "@/lib/types";
import { authHeaders, useSettings } from "@/lib/settings";
import { fileToDataUrl } from "@/lib/image";
import { formatCount, formatScore, mergeInsights, scoreFraction, touch } from "@/lib/wine-utils";
import { BottleImage, TINT } from "./bottle-image";
import { PourGlass } from "./pour-glass";

type LoadState = { status: "idle" } | { status: "loading" } | { status: "error"; message: string; noKey?: boolean };

// Opening a wine for the first time fetches its outside ratings once; later visits reuse the saved copy.
const attempted = new Set<string>();

export function WineDetail({
  wine,
  onChange,
  onDelete,
  onClose,
}: {
  wine: Wine;
  onChange: (w: Wine) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { names } = useSettings();
  // First visit to a wine without outside data starts fetching right away.
  const [autoFetch] = useState(() => !wine.insights && !attempted.has(wine.id));
  const [load, setLoad] = useState<LoadState>(autoFetch ? { status: "loading" } : { status: "idle" });
  const [editing, setEditing] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const latest = useRef(wine);
  useLayoutEffect(() => {
    latest.current = wine;
  });

  async function fetchInsights() {
    setLoad({ status: "loading" });
    await requestInsights();
  }

  async function requestInsights() {
    try {
      const w = latest.current;
      const res = await fetch("/api/insights", {
        method: "POST",
        headers: { "content-type": "application/json", ...authHeaders() },
        body: JSON.stringify({ name: w.name, producer: w.producer, vintage: w.vintage }),
      });
      const data = (await res.json()) as { insights?: Insights; error?: string; code?: string };
      if (!res.ok || !data.insights) {
        setLoad({ status: "error", message: data.error ?? "외부 평가를 불러오지 못했어요.", noKey: data.code === "no_key" });
        return;
      }
      onChange(mergeInsights(latest.current, data.insights));
      setLoad({ status: "idle" });
    } catch {
      setLoad({ status: "error", message: "연결이 끊겼어요. 다시 시도해 주세요." });
    }
  }

  useEffect(() => {
    if (!autoFetch || attempted.has(wine.id)) return;
    attempted.add(wine.id);
    void requestInsights();
    // Runs once per opened wine; the detail view is keyed by wine id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const patch = (p: Partial<Wine>) => onChange(touch(latest.current, p));
  const rate = (who: Person, v: number) => patch({ ratings: { ...latest.current.ratings, [who]: v || undefined } });
  const note = (who: Person, v: string) => patch({ notes: { ...latest.current.notes, [who]: v } });

  const ins = wine.insights;
  const place = [wine.region, wine.country].filter(Boolean).join(", ");
  const typeLabel = WINE_TYPES.find((t) => t.id === wine.type)?.label;

  return (
    <motion.div
      className="fixed inset-0 z-30 overflow-y-auto bg-glass"
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 40 }}
      transition={{ type: "spring", stiffness: 340, damping: 34 }}
    >
      <div className="mx-auto max-w-xl pb-24">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-glass/85 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 backdrop-blur-md">
          <button type="button" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full active:bg-shelf" aria-label="목록으로">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            className="h-11 rounded-full px-4 text-sm font-semibold active:bg-shelf"
          >
            {editing ? "완료" : "정보 수정"}
          </button>
        </div>

        <section className="px-5">
          <div className="relative">
            <motion.div layoutId={`bottle-${wine.id}`} className="overflow-hidden rounded-[28px]">
              <BottleImage src={wine.photo || wine.imageUrl} type={wine.type} alt={wine.name} className="h-[min(48vh,380px)] w-full" />
            </motion.div>
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              className="absolute right-3 bottom-3 rounded-full border border-line bg-white/85 px-3.5 py-2 text-[13px] font-semibold backdrop-blur active:scale-95"
            >
              {wine.photo ? "사진 바꾸기" : "우리 사진 넣기"}
            </button>
            <input
              ref={photoRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) patch({ photo: await fileToDataUrl(f) });
              }}
            />
          </div>

          {editing ? (
            <EditFields wine={wine} onPatch={patch} onDelete={onDelete} />
          ) : (
            <div className="mt-6">
              <p className="flex items-center gap-2 text-sm text-ink-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: TINT[wine.type] }} aria-hidden />
                {typeLabel}
                {wine.vintage && <span className="num font-semibold text-ink">{wine.vintage}</span>}
              </p>
              <h1 className="mt-1.5 text-[30px] leading-[1.15] font-bold tracking-[-0.025em] text-balance">{wine.name}</h1>
              {wine.producer && <p className="mt-1.5 text-[17px] text-ink-2">{wine.producer}</p>}
              {place && <p className="mt-0.5 text-[15px] text-ink-3">{place}</p>}
            </div>
          )}
        </section>

        <section className="mt-9 px-5" aria-labelledby="ours">
          <h2 id="ours" className="text-lg font-bold">우리 평가</h2>
          <p className="mt-1 text-sm text-ink-3">잔을 위아래로 끌어서 채워 주세요</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {(["a", "b"] as const).map((who) => (
              <div key={who} className="rounded-[22px] bg-shelf p-4">
                <div className="flex items-end gap-3">
                  <PourGlass value={wine.ratings[who] ?? 0} onChange={(v) => rate(who, v)} label={names[who]} />
                  <div className="pb-2">
                    <div className="num text-[34px] leading-none font-bold tracking-tight text-claret">
                      {wine.ratings[who] ? wine.ratings[who]!.toFixed(1) : "–"}
                    </div>
                    <div className="mt-1.5 text-sm font-medium text-ink-2">{names[who]}</div>
                  </div>
                </div>
                <AutoTextarea
                  value={wine.notes[who] ?? ""}
                  onChange={(v) => note(who, v)}
                  placeholder={`${names[who]}의 한 줄`}
                  label={`${names[who]} 메모`}
                />
              </div>
            ))}
          </div>
          <label className="mt-3 flex items-center justify-between rounded-[18px] bg-shelf px-4 py-3 text-sm">
            <span className="text-ink-2">마신 날</span>
            <input
              type="date"
              value={wine.drankAt ?? ""}
              onChange={(e) => patch({ drankAt: e.target.value })}
              className="num bg-transparent text-right font-medium outline-none"
            />
          </label>
        </section>

        <OutsideSection ins={ins} insightsAt={wine.insightsAt} load={load} onFetch={fetchInsights} />
      </div>
    </motion.div>
  );
}

function OutsideSection({
  ins,
  insightsAt,
  load,
  onFetch,
}: {
  ins?: Insights;
  insightsAt?: number;
  load: LoadState;
  onFetch: () => void;
}) {
  return (
    <>
      <section className="mt-10 px-5" aria-labelledby="outside" aria-busy={load.status === "loading"}>
        <div className="flex items-baseline justify-between">
          <h2 id="outside" className="text-lg font-bold">다른 곳의 평가</h2>
          {ins && load.status !== "loading" && (
            <button type="button" onClick={onFetch} className="text-sm font-medium text-ink-2 underline underline-offset-4">
              다시 불러오기
            </button>
          )}
        </div>

        <AnimatePresence mode="wait">
          {load.status === "loading" ? (
            <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-4">
              <p className="text-sm text-ink-2">Vivino, Wine-Searcher, 평론가 점수를 웹에서 찾는 중이에요. 30초쯤 걸려요.</p>
              <div className="mt-4 space-y-3">
                {[0.8, 0.6, 0.7].map((w, i) => (
                  <div key={i} className="h-11 animate-pulse rounded-2xl bg-cork-soft" style={{ width: `${w * 100}%`, animationDelay: `${i * 120}ms` }} />
                ))}
              </div>
            </motion.div>
          ) : load.status === "error" ? (
            <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 rounded-2xl bg-shelf p-4">
              <p className="text-sm leading-relaxed text-ink-2">{load.message}</p>
              {!load.noKey && (
                <button type="button" onClick={onFetch} className="mt-3 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-shelf">
                  다시 시도
                </button>
              )}
            </motion.div>
          ) : !ins ? (
            <motion.div key="empty" className="mt-4">
              <button type="button" onClick={onFetch} className="rounded-full bg-ink px-5 py-3 text-sm font-semibold text-shelf active:scale-[0.98]">
                외부 평점과 향미 불러오기
              </button>
            </motion.div>
          ) : (
            <motion.div key="data" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {ins.summary && <p className="mt-4 text-[16px] leading-[1.7] text-ink">{ins.summary}</p>}
              {ins.platforms.length > 0 ? (
                <ul className="mt-5 divide-y divide-line border-y border-line">
                  {ins.platforms.map((p, i) => {
                    const f = scoreFraction(p);
                    const count = formatCount(p.count);
                    const Row = p.url ? "a" : "div";
                    return (
                      <li key={`${p.name}-${i}`}>
                        <Row
                          {...(p.url ? { href: p.url, target: "_blank", rel: "noreferrer" } : {})}
                          className="grid grid-cols-[1fr_4.5rem] items-center gap-x-4 gap-y-2 py-3.5"
                        >
                          <span className="font-semibold">{p.name}</span>
                          <span className="num text-right font-bold">{formatScore(p)}</span>
                          <span className="relative h-1.5 overflow-hidden rounded-full bg-cork-soft">
                            {f != null && (
                              <motion.span
                                className="absolute inset-y-0 left-0 rounded-full bg-cork"
                                initial={{ width: 0 }}
                                animate={{ width: `${f * 100}%` }}
                                transition={{ duration: 0.9, delay: 0.1 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                              />
                            )}
                          </span>
                          <span className="num text-right text-xs text-ink-3">{count ?? (p.scale === 100 ? "평론가" : "")}</span>
                        </Row>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-ink-3">공개된 점수를 찾지 못했어요.</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {ins && load.status !== "loading" && (
        <>
          <TasteSection taste={ins.taste} />

          {ins.flavors.length > 0 && (
            <section className="mt-10 px-5" aria-labelledby="flavors">
              <h2 id="flavors" className="text-lg font-bold">향과 맛</h2>
              <dl className="mt-3 space-y-3">
                {ins.flavors.map((g) => (
                  <div key={g.group} className="grid grid-cols-[5.5rem_1fr] gap-3">
                    <dt className="pt-1.5 text-sm text-ink-3">{g.group}</dt>
                    <dd className="flex flex-wrap gap-1.5">
                      {g.notes.map((n) => (
                        <span key={n} className="rounded-full border border-line bg-shelf px-3 py-1 text-[14px]">
                          {n}
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {ins.reviews.length > 0 && (
            <section className="mt-10" aria-labelledby="reviews">
              <h2 id="reviews" className="px-5 text-lg font-bold">사람들이 남긴 말</h2>
              <ul className="no-scrollbar mt-3 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1">
                {ins.reviews.map((r, i) => (
                  <li key={i} className="w-[78%] shrink-0 snap-start rounded-[22px] bg-shelf p-4">
                    <p className="text-[15px] leading-[1.65]">{r.text}</p>
                    <p className="mt-3 flex items-center justify-between text-xs text-ink-3">
                      {r.url ? (
                        <a href={r.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                          {r.source}
                        </a>
                      ) : (
                        <span>{r.source}</span>
                      )}
                      {r.rating && <span className="num font-semibold text-ink-2">{r.rating}</span>}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-10 px-5" aria-labelledby="facts">
            <h2 id="facts" className="sr-only">기본 정보</h2>
            <dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-2.5 text-[15px]">
              {ins.grapes.length > 0 && <Fact k="품종" v={ins.grapes.join(", ")} />}
              {ins.pairing.length > 0 && <Fact k="어울리는 음식" v={ins.pairing.join(", ")} />}
              {ins.abv && <Fact k="도수" v={ins.abv} />}
              {ins.priceRange && <Fact k="가격대" v={ins.priceRange} />}
            </dl>
          </section>

          {ins.sources.length > 0 && (
            <section className="mt-10 px-5" aria-labelledby="sources">
              <h2 id="sources" className="text-sm font-semibold text-ink-2">출처</h2>
              <ul className="mt-2 space-y-1.5 text-[13px] text-ink-3">
                {ins.sources.map((s) => (
                  <li key={s.url} className="truncate">
                    <a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                      {s.title || new URL(s.url).hostname}
                    </a>
                  </li>
                ))}
              </ul>
              {insightsAt && (
                <p className="mt-3 text-xs text-ink-3">
                  {new Date(insightsAt).toLocaleDateString("ko-KR")}에 웹에서 모은 정보예요. 점수는 사이트마다 기준이 달라요.
                </p>
              )}
            </section>
          )}
        </>
      )}
    </>
  );
}

const TASTE_ROWS: { key: keyof Insights["taste"]; left: string; right: string }[] = [
  { key: "body", left: "가벼움", right: "묵직함" },
  { key: "tannin", left: "부드러움", right: "떫음" },
  { key: "sweetness", left: "드라이", right: "달콤함" },
  { key: "acidity", left: "산도 낮음", right: "산도 높음" },
];

function TasteSection({ taste }: { taste: Insights["taste"] }) {
  const rows = TASTE_ROWS.filter((r) => taste[r.key] != null);
  if (!rows.length) return null;
  return (
    <section className="mt-10 px-5" aria-labelledby="taste">
      <h2 id="taste" className="text-lg font-bold">맛의 구조</h2>
      <ul className="mt-4 space-y-4">
        {rows.map((r, i) => {
          const v = taste[r.key]!;
          return (
            <li key={r.key}>
              <div className="flex justify-between text-[13px] text-ink-2">
                <span>{r.left}</span>
                <span>{r.right}</span>
              </div>
              <div className="relative mt-2 h-2 rounded-full bg-shelf" role="img" aria-label={`${r.left}에서 ${r.right} 사이, 5 중 ${v}`}>
                <motion.span
                  className="absolute top-1/2 h-4 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink"
                  initial={{ left: "50%", opacity: 0 }}
                  animate={{ left: `${((v - 1) / 4) * 100}%`, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 120, damping: 16, delay: i * 0.06 }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt className="text-ink-3">{k}</dt>
      <dd>{v}</dd>
    </>
  );
}

function AutoTextarea({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  const grow = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  };
  return (
    <textarea
      key={value}
      ref={grow}
      aria-label={label}
      rows={2}
      defaultValue={value}
      placeholder={placeholder}
      onInput={(e) => grow(e.currentTarget)}
      onBlur={(e) => e.target.value !== value && onChange(e.target.value)}
      className="mt-4 w-full resize-none bg-transparent text-[15px] leading-relaxed outline-none placeholder:text-ink-3"
    />
  );
}

function EditFields({ wine, onPatch, onDelete }: { wine: Wine; onPatch: (p: Partial<Wine>) => void; onDelete: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const field = "h-11 w-full rounded-xl border border-line bg-white px-3 text-[16px] outline-none focus:border-ink";
  return (
    <div className="mt-6 space-y-3">
      <Field label="이름">
        <input className={field} defaultValue={wine.name} onBlur={(e) => e.target.value.trim() && onPatch({ name: e.target.value.trim() })} />
      </Field>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <Field label="생산자">
          <input className={field} defaultValue={wine.producer} onBlur={(e) => onPatch({ producer: e.target.value.trim() || undefined })} />
        </Field>
        <Field label="빈티지">
          <input
            className={`${field} num`}
            inputMode="numeric"
            maxLength={4}
            defaultValue={wine.vintage}
            onBlur={(e) => onPatch({ vintage: e.target.value.trim() || undefined })}
          />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="지역">
          <input className={field} defaultValue={wine.region} onBlur={(e) => onPatch({ region: e.target.value.trim() || undefined })} />
        </Field>
        <Field label="나라">
          <input className={field} defaultValue={wine.country} onBlur={(e) => onPatch({ country: e.target.value.trim() || undefined })} />
        </Field>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm text-ink-2">종류</legend>
        <div className="flex flex-wrap gap-1.5">
          {WINE_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={wine.type === t.id}
              onClick={() => onPatch({ type: t.id as WineType })}
              className="rounded-full border border-line px-3.5 py-1.5 text-sm aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-shelf"
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="pt-4">
        {confirm ? (
          <div className="flex items-center gap-2">
            <button type="button" onClick={onDelete} className="rounded-full bg-claret px-4 py-2.5 text-sm font-semibold text-white">
              삭제
            </button>
            <button type="button" onClick={() => setConfirm(false)} className="rounded-full px-4 py-2.5 text-sm font-medium">
              취소
            </button>
            <span className="text-sm text-ink-3">기록이 모두 사라져요</span>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirm(true)} className="text-sm font-medium text-claret">
            이 와인 삭제
          </button>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-ink-2">{label}</span>
      {children}
    </label>
  );
}
