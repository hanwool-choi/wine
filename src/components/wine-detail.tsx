"use client";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Insights, Person, Wine } from "@/lib/types";
import { WINE_TYPES } from "@/lib/types";
import { authHeaders, useSettings } from "@/lib/settings";
import { fileToDataUrl } from "@/lib/image";
import { formatCount, formatScore, mergeInsights, scoreFraction, touch } from "@/lib/wine-utils";
import { BottleImage, TINT } from "./bottle-image";
import { EditSheet } from "./edit-sheet";
import { NoteChips, NoteSheet } from "./note-tags";
import { PourGlass } from "./pour-glass";
import { Sheet } from "./sheet";
import { BackIcon, Button, Card, CardTitle, Spinner } from "./ui";

type LoadState = { status: "idle" } | { status: "loading" } | { status: "error"; message: string; noKey?: boolean };

// Opening a wine for the first time fetches its outside ratings once; later visits reuse the saved copy.
const attempted = new Set<string>();

export function WineDetail({
  wine,
  onChange,
  onDelete,
  onClose,
  onDrank,
}: {
  wine: Wine;
  onChange: (w: Wine) => void;
  onDelete: () => void;
  onClose: () => void;
  onDrank: () => void;
}) {
  const { names } = useSettings();
  const [autoFetch] = useState(() => !wine.insights && !attempted.has(wine.id));
  const [load, setLoad] = useState<LoadState>(autoFetch ? { status: "loading" } : { status: "idle" });
  const [editing, setEditing] = useState(false);
  const [notesFor, setNotesFor] = useState<Person | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const latest = useRef(wine);
  useLayoutEffect(() => {
    latest.current = wine;
  });

  const { scrollY } = useScroll({ container: scroller });
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 360));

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
  const tag = (who: Person, v: string[]) => patch({ tags: { ...latest.current.tags, [who]: v.length ? v : undefined } });

  const ins = wine.insights;
  const place = [wine.region, wine.country].filter(Boolean).join(", ");
  const typeLabel = WINE_TYPES.find((t) => t.id === wine.type)?.label;

  return (
    <motion.div
      ref={scroller}
      className="fixed inset-0 z-30 overflow-y-auto bg-canvas"
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", stiffness: 420, damping: 42 }}
    >
      <nav
        className={`pt-safe sticky top-0 z-10 transition-colors duration-200 ${scrolled ? "bg-canvas/85 backdrop-blur-xl" : "bg-canvas"}`}
      >
        <div className="mx-auto flex h-12 max-w-xl items-center justify-between px-2">
          <button type="button" onClick={onClose} className="press grid h-11 w-11 place-items-center rounded-full text-g900" aria-label="목록으로">
            <BackIcon />
          </button>
          <motion.span
            animate={{ opacity: scrolled ? 1 : 0 }}
            className="min-w-0 flex-1 truncate px-2 text-center text-[17px] font-semibold"
            aria-hidden={!scrolled}
          >
            {wine.name}
          </motion.span>
          <button type="button" onClick={() => setEditing(true)} className="press h-11 rounded-full px-3 text-[16px] font-semibold text-accent">
            편집
          </button>
        </div>
      </nav>

      <div className="mx-auto max-w-xl space-y-3 px-4 pb-16">
        <Card className="overflow-hidden">
          <div className="relative">
            <motion.div layoutId={`bottle-${wine.id}`}>
              <BottleImage src={wine.photo || wine.imageUrl} type={wine.type} alt={wine.name} className="h-[min(44vh,340px)] w-full" />
            </motion.div>
            <button
              type="button"
              onClick={() => photoRef.current?.click()}
              className="press absolute right-3 bottom-3 rounded-full bg-white/90 px-3.5 py-2 text-[13px] font-semibold text-g800 shadow-[0_2px_10px_rgba(0,0,0,0.08)] backdrop-blur"
            >
              {wine.photo ? "사진 바꾸기" : "사진 찍기"}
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
          <div className="px-5 pt-5 pb-6">
            <p className="flex items-center gap-1.5 text-[14px] font-medium text-g600">
              <span className="h-2 w-2 rounded-full" style={{ background: TINT[wine.type] }} aria-hidden />
              {typeLabel}
              {wine.vintage && <span className="num">{wine.vintage}</span>}
            </p>
            <h1 className="mt-2 text-[26px] leading-[1.25] font-bold tracking-[-0.03em] text-balance">{wine.name}</h1>
            {(wine.producer || place) && (
              <p className="mt-1.5 text-[16px] leading-snug text-g600">{[wine.producer, place].filter(Boolean).join(" / ")}</p>
            )}
          </div>
          {wine.wish && (
            <div className="mx-5 mb-5 rounded-[14px] bg-accent-soft p-4">
              <p className="text-[15px] font-semibold text-accent">아직 안 마신 와인이에요</p>
              {wine.wishNote && <p className="mt-0.5 text-[14px] text-g700">{wine.wishNote}</p>}
              <Button size="md" className="mt-3 w-full" onClick={onDrank}>
                마셨어요, 기록할게요
              </Button>
            </div>
          )}
        </Card>

        {!wine.wish && (
        <Card aria-labelledby="ours">
          <CardTitle id="ours">우리 평가</CardTitle>
          <p className="px-5 text-[14px] text-g500">잔을 위아래로 밀어서 채워 주세요</p>
          <div className="mt-4 grid grid-cols-2">
            {(["a", "b"] as const).map((who, i) => (
              <div key={who} className={`flex flex-col items-center px-3 pb-2 ${i ? "border-l border-g200" : ""}`}>
                <p className="text-[15px] font-semibold text-g700">{names[who]}</p>
                <div className="mt-3">
                  <PourGlass value={wine.ratings[who] ?? 0} onChange={(v) => rate(who, v)} label={names[who]} />
                </div>
                <p className="num mt-2 text-[28px] leading-none font-bold tracking-tight text-wine">
                  {wine.ratings[who] ? wine.ratings[who]!.toFixed(1) : <span className="text-g300">0.0</span>}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-4 px-4 pb-2">
            {(["a", "b"] as const).map((who) => (
              <div key={who}>
                <AutoTextarea value={wine.notes[who] ?? ""} onChange={(v) => note(who, v)} label={`${names[who]} 메모`} prefix={names[who]} />
                <NoteChips tags={wine.tags?.[who] ?? []} name={names[who]} onOpen={() => setNotesFor(who)} />
              </div>
            ))}
          </div>
          <label className="mt-2 flex items-center justify-between border-t border-g200 px-5 py-4">
            <span className="text-[16px] text-g800">마신 날</span>
            <input
              type="date"
              value={wine.drankAt ?? ""}
              onChange={(e) => patch({ drankAt: e.target.value })}
              className="num bg-transparent text-right text-[16px] font-medium text-accent outline-none"
            />
          </label>
        </Card>
        )}

        {!wine.wish && <DayRecord wine={wine} onPatch={patch} />}

        <OutsideCards ins={ins} insightsAt={wine.insightsAt} load={load} onFetch={fetchInsights} />

        <Card>
          <button type="button" onClick={() => setConfirmDelete(true)} className="press-row w-full rounded-[var(--radius-card)] px-5 py-4 text-left text-[16px] font-medium text-red">
            이 와인 삭제
          </button>
        </Card>
      </div>

      <NoteSheet
        open={notesFor !== null}
        name={notesFor ? names[notesFor] : ""}
        tags={notesFor ? (wine.tags?.[notesFor] ?? []) : []}
        suggested={(ins?.flavors ?? []).flatMap((g) => g.notes).slice(0, 10)}
        onClose={() => setNotesFor(null)}
        onSave={(t) => notesFor && tag(notesFor, t)}
      />

      <EditSheet open={editing} wine={wine} onClose={() => setEditing(false)} onSave={(p) => patch(p)} />

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} label="삭제 확인">
        <div className="px-5 pt-2 pb-2">
          <h2 className="text-[20px] font-bold tracking-[-0.02em]">‘{wine.name}’을 삭제할까요?</h2>
          <p className="mt-2 text-[15px] text-g600">두 사람의 별점과 메모도 함께 지워져요.</p>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <Button tone="secondary" size="md" onClick={() => setConfirmDelete(false)}>
              취소
            </Button>
            <Button size="md" className="!bg-red" onClick={onDelete}>
              삭제
            </Button>
          </div>
        </div>
      </Sheet>
    </motion.div>
  );
}

function OutsideCards({ ins, insightsAt, load, onFetch }: { ins?: Insights; insightsAt?: number; load: LoadState; onFetch: () => void }) {
  return (
    <>
      <Card aria-labelledby="outside" aria-busy={load.status === "loading"}>
        <CardTitle
          id="outside"
          action={
            ins && load.status !== "loading" ? (
              <button type="button" onClick={onFetch} className="press rounded-lg px-2 py-1 text-[14px] font-medium text-g500">
                새로고침
              </button>
            ) : null
          }
        >
          다른 곳의 평가
        </CardTitle>

        <AnimatePresence mode="wait" initial={false}>
          {load.status === "loading" ? (
            <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-5 pt-2 pb-6">
              <p className="flex items-center gap-2 text-[15px] text-g600">
                <Spinner /> Vivino, 평론가 점수를 찾고 있어요
              </p>
              <div className="mt-5 space-y-4">
                {[0.75, 0.55, 0.65].map((w, i) => (
                  <div key={i}>
                    <div className="h-4 animate-pulse rounded-md bg-fill" style={{ width: `${w * 60}%`, animationDelay: `${i * 120}ms` }} />
                    <div className="mt-2.5 h-1.5 animate-pulse rounded-full bg-fill" style={{ width: `${w * 100}%`, animationDelay: `${i * 120}ms` }} />
                  </div>
                ))}
              </div>
            </motion.div>
          ) : load.status === "error" ? (
            <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-5 pt-2 pb-5">
              <p className="text-[15px] leading-relaxed text-g600">{load.message}</p>
              {!load.noKey && (
                <Button tone="secondary" size="sm" className="mt-3" onClick={onFetch}>
                  다시 시도
                </Button>
              )}
            </motion.div>
          ) : !ins ? (
            <motion.div key="empty" className="px-5 pt-2 pb-5">
              <p className="text-[15px] text-g600">Vivino, 평론가 점수와 리뷰, 향을 웹에서 찾아 정리해요.</p>
              <Button size="md" className="mt-4 w-full" onClick={onFetch}>
                불러오기
              </Button>
            </motion.div>
          ) : (
            <motion.div key="data" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pb-2">
              {ins.summary && <p className="px-5 pt-2 text-[16px] leading-[1.65] text-g800">{ins.summary}</p>}
              {ins.platforms.length > 0 ? (
                <ul className="mt-3">
                  {ins.platforms.map((p, i) => {
                    const f = scoreFraction(p);
                    const count = formatCount(p.count);
                    const Row = p.url ? "a" : "div";
                    return (
                      <li key={`${p.name}-${i}`}>
                        <Row {...(p.url ? { href: p.url, target: "_blank", rel: "noreferrer" } : {})} className="press-row block px-5 py-3">
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="min-w-0">
                              <span className="text-[16px] font-semibold text-g900">{p.name}</span>
                              <span className="ml-2 text-[13px] text-g500">{count ? `${count} 평가` : p.scale === 100 ? "평론가" : ""}</span>
                            </span>
                            <span className="num shrink-0 text-[17px] font-bold text-g900">{formatScore(p)}</span>
                          </div>
                          <div className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-fill">
                            {f != null && (
                              <motion.span
                                className="absolute inset-y-0 left-0 rounded-full bg-accent"
                                initial={{ width: 0 }}
                                animate={{ width: `${f * 100}%` }}
                                transition={{ duration: 0.9, delay: 0.1 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
                              />
                            )}
                          </div>
                        </Row>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="px-5 pt-2 pb-3 text-[15px] text-g500">공개된 점수를 찾지 못했어요</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {ins && load.status !== "loading" && (
        <>
          <TasteCard taste={ins.taste} />

          {ins.flavors.length > 0 && (
            <Card aria-labelledby="flavors" className="pb-5">
              <CardTitle id="flavors">향과 맛</CardTitle>
              <dl className="mt-2 space-y-3.5 px-5">
                {ins.flavors.map((g) => (
                  <div key={g.group}>
                    <dt className="text-[14px] text-g500">{g.group}</dt>
                    <dd className="mt-1.5 flex flex-wrap gap-1.5">
                      {g.notes.map((n) => (
                        <span key={n} className="rounded-lg bg-fill px-2.5 py-1.5 text-[14px] font-medium text-g800">
                          {n}
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}

          {ins.reviews.length > 0 && (
            <Card aria-labelledby="reviews" className="pb-2">
              <CardTitle id="reviews">리뷰 요약</CardTitle>
              <ul className="divide-y divide-g200">
                {ins.reviews.map((r, i) => (
                  <li key={i} className="px-5 py-3.5">
                    <p className="text-[15px] leading-[1.6] text-g800">{r.text}</p>
                    <p className="mt-1.5 flex items-center gap-2 text-[13px] text-g500">
                      {r.url ? (
                        <a href={r.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                          {r.source}
                        </a>
                      ) : (
                        <span>{r.source}</span>
                      )}
                      {r.rating && <span className="num font-semibold text-g700">{r.rating}</span>}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {(ins.grapes.length > 0 || ins.pairing.length > 0 || ins.abv || ins.priceRange) && (
            <Card aria-labelledby="facts" className="pb-2">
              <CardTitle id="facts">기본 정보</CardTitle>
              <dl className="divide-y divide-g200">
                {ins.grapes.length > 0 && <Fact k="품종" v={ins.grapes.join(", ")} />}
                {ins.pairing.length > 0 && <Fact k="어울리는 음식" v={ins.pairing.join(", ")} />}
                {ins.abv && <Fact k="도수" v={ins.abv} />}
                {ins.priceRange && <Fact k="가격대" v={ins.priceRange} />}
              </dl>
            </Card>
          )}

          {ins.sources.length > 0 && (
            <div className="px-2 pt-1">
              <p className="text-[13px] font-semibold text-g500">출처</p>
              <ul className="mt-1.5 space-y-1 text-[13px] text-g500">
                {ins.sources.map((s) => (
                  <li key={s.url} className="truncate">
                    <a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                      {s.title || new URL(s.url).hostname}
                    </a>
                  </li>
                ))}
              </ul>
              {insightsAt && (
                <p className="mt-2 text-[12px] leading-relaxed text-g400">
                  {new Date(insightsAt).toLocaleDateString("ko-KR")}에 웹에서 모은 정보예요. 점수 기준은 사이트마다 달라요.
                </p>
              )}
            </div>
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

function TasteCard({ taste }: { taste: Insights["taste"] }) {
  const rows = TASTE_ROWS.filter((r) => taste[r.key] != null);
  if (!rows.length) return null;
  return (
    <Card aria-labelledby="taste" className="pb-5">
      <CardTitle id="taste">맛의 구조</CardTitle>
      <ul className="mt-3 space-y-5 px-5">
        {rows.map((r, i) => {
          const v = taste[r.key]!;
          return (
            <li key={r.key}>
              <div className="flex justify-between text-[14px] text-g600">
                <span>{r.left}</span>
                <span>{r.right}</span>
              </div>
              <div className="relative mt-2.5 h-2 rounded-full bg-fill" role="img" aria-label={`${r.left}에서 ${r.right} 사이, 5 중 ${v}`}>
                <motion.span
                  className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[5px] border-accent bg-white shadow-[0_1px_4px_rgba(166,30,61,0.35)]"
                  initial={{ left: "50%", opacity: 0 }}
                  animate={{ left: `${((v - 1) / 4) * 100}%`, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 140, damping: 18, delay: i * 0.06 }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-4 px-5 py-3.5 text-[15px]">
      <dt className="w-24 shrink-0 text-g500">{k}</dt>
      <dd className="text-g800">{v}</dd>
    </div>
  );
}

function AutoTextarea({ value, onChange, label, prefix }: { value: string; onChange: (v: string) => void; label: string; prefix: string }) {
  const grow = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  };
  return (
    <label className="flex gap-3 rounded-[14px] bg-fill px-4 py-3">
      <span className="shrink-0 pt-px text-[14px] font-semibold text-g600">{prefix}</span>
      <textarea
        key={value}
        ref={grow}
        aria-label={label}
        rows={1}
        defaultValue={value}
        placeholder="한 줄 메모"
        onInput={(e) => grow(e.currentTarget)}
        onBlur={(e) => e.target.value !== value && onChange(e.target.value)}
        className="w-full resize-none bg-transparent text-[15px] leading-normal text-g900 outline-none placeholder:text-g400"
      />
    </label>
  );
}

/** Where you drank it, what you ate and where you bought it, so "어디서 얼마에 샀더라" has an answer. */
function DayRecord({ wine, onPatch }: { wine: Wine; onPatch: (p: Partial<Wine>) => void }) {
  const foodRef = useRef<HTMLInputElement>(null);
  const fields: { key: "place" | "food" | "boughtAt" | "price"; label: string; placeholder: string }[] = [
    { key: "place", label: "어디서", placeholder: "집, 식당 이름" },
    { key: "food", label: "함께 먹은 것", placeholder: "스테이크, 치즈" },
    { key: "boughtAt", label: "산 곳", placeholder: "이마트 성수점" },
    { key: "price", label: "가격", placeholder: "29,900원" },
  ];
  return (
    <Card aria-labelledby="day" className="overflow-hidden">
      <CardTitle id="day">그날의 기록</CardTitle>
      <div className="mt-1 divide-y divide-g200">
        {fields.map((f) => (
          <label key={f.key} className="flex items-center gap-4 px-5 py-3">
            <span className="w-24 shrink-0 text-[15px] text-g600">{f.label}</span>
            <input
              key={wine[f.key] ?? ""}
              defaultValue={wine[f.key] ?? ""}
              placeholder={f.placeholder}
              maxLength={60}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v !== (wine[f.key] ?? "")) onPatch({ [f.key]: v || undefined });
              }}
              className="min-w-0 flex-1 bg-transparent text-right text-[16px] text-g900 outline-none placeholder:text-g400"
            />
          </label>
        ))}
      </div>
      <div className="border-t border-g200 p-4">
        {wine.foodPhoto ? (
          <div className="relative overflow-hidden rounded-[14px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={wine.foodPhoto} alt="그날 사진" className="max-h-80 w-full object-cover" />
            <div className="absolute right-2 bottom-2 flex gap-1.5">
              <button type="button" onClick={() => foodRef.current?.click()} className="press rounded-full bg-white/90 px-3 py-1.5 text-[13px] font-semibold text-g800 backdrop-blur">
                바꾸기
              </button>
              <button type="button" onClick={() => onPatch({ foodPhoto: undefined })} className="press rounded-full bg-white/90 px-3 py-1.5 text-[13px] font-semibold text-red backdrop-blur">
                지우기
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => foodRef.current?.click()}
            className="press flex h-24 w-full flex-col items-center justify-center gap-1 rounded-[14px] border border-dashed border-g300 text-[14px] font-medium text-g600"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="M5 17l4.5-4.5 3 3L15 13l4 4" strokeLinejoin="round" />
            </svg>
            그날 사진 추가
          </button>
        )}
        <input
          ref={foodRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onPatch({ foodPhoto: await fileToDataUrl(f, 900, 0.78) });
          }}
        />
      </div>
    </Card>
  );
}
