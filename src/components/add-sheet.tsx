"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Candidate, Wine, WineType } from "@/lib/types";
import { authHeaders } from "@/lib/settings";
import { fileToDataUrl } from "@/lib/image";
import { guessType, newId, splitVintage } from "@/lib/wine-utils";
import { BottleImage } from "./bottle-image";
import { Sheet } from "./sheet";
import { Spinner } from "./ui";

interface Label {
  found: boolean;
  name: string | null;
  producer: string | null;
  vintage: string | null;
  type: WineType | null;
  country: string | null;
  region: string | null;
}

type WebState = { term: string; status: "loading" | "done" | "error"; list: Candidate[]; error?: string };

// Web lookups cost an API call, so each search term is fetched once per page load.
const webCache = new Map<string, Candidate[]>();

/** True when a result plausibly is the wine typed, so the paid web lookup isn't needed. */
function matches(term: string, c: Candidate) {
  const hay = `${c.name} ${c.producer ?? ""}`.toLowerCase();
  const words = splitVintage(term).name.toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
  return words.length > 0 && words.every((w) => hay.includes(w));
}

export function AddSheet({ open, wish = false, onClose, onAdd }: { open: boolean; wish?: boolean; onClose: () => void; onAdd: (w: Wine) => void }) {
  return (
    <Sheet open={open} onClose={onClose} label={wish ? "마실 와인 추가" : "와인 추가"}>
      <AddBody onAdd={onAdd} wish={wish} />
    </Sheet>
  );
}

// Mounted only while the sheet is open, so every visit starts with a clean search.
function AddBody({ onAdd, wish }: { onAdd: (w: Wine) => void; wish: boolean }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ term: string; list: Candidate[] }>({ term: "", list: [] });
  const [searching, setSearching] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [label, setLabel] = useState<Label | null>(null);
  const [reading, setReading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [web, setWeb] = useState<WebState | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const webCtrl = useRef<AbortController | null>(null);

  async function searchWeb(term: string) {
    if (term.length < 2) return;
    webCtrl.current?.abort();
    const cached = webCache.get(term.toLowerCase());
    if (cached) {
      setWeb({ term, status: "done", list: cached });
      return;
    }
    const ctrl = new AbortController();
    webCtrl.current = ctrl;
    setWeb({ term, status: "loading", list: [] });
    try {
      const res = await fetch(`/api/search/web?q=${encodeURIComponent(term)}`, { headers: authHeaders(), signal: ctrl.signal });
      const data = (await res.json()) as { results?: Candidate[]; error?: string };
      if (!res.ok || !data.results) {
        setWeb({ term, status: "error", list: [], error: data.error ?? "웹에서 찾지 못했어요." });
        return;
      }
      webCache.set(term.toLowerCase(), data.results);
      setWeb({ term, status: "done", list: data.results });
    } catch {
      if (!ctrl.signal.aborted) setWeb({ term, status: "error", list: [], error: "연결이 끊겼어요. 다시 시도해 주세요." });
    }
  }

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const data = (await res.json()) as { results: Candidate[] };
        setResults({ term, list: data.results });
      } catch {
        // Aborted by a newer keystroke, or offline; adding by name still works.
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  // When the open databases come back without the wine, look it up on the web after a short pause.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 3 || results.term !== term || results.list.some((c) => matches(term, c))) return;
    if (web?.term === term) return;
    const t = setTimeout(() => void searchWeb(term), 700);
    return () => clearTimeout(t);
  }, [q, results, web?.term]);

  useEffect(() => () => webCtrl.current?.abort(), []);

  async function onPhoto(file: File) {
    setNotice(null);
    const dataUrl = await fileToDataUrl(file);
    setPhoto(dataUrl);
    setReading(true);
    try {
      const res = await fetch("/api/identify", {
        method: "POST",
        headers: { "content-type": "application/json", ...authHeaders() },
        body: JSON.stringify({ image: dataUrl }),
      });
      const data = (await res.json()) as { label?: Label; error?: string };
      if (!res.ok || !data.label) {
        setNotice(data.error ?? "라벨을 읽지 못했어요. 이름으로 검색해 주세요.");
      } else if (!data.label.found || !data.label.name) {
        setNotice("사진에서 와인 라벨을 찾지 못했어요. 이름을 입력해 주세요.");
      } else {
        setLabel(data.label);
        setQ([data.label.producer, data.label.name, data.label.vintage].filter(Boolean).join(" "));
      }
    } catch {
      setNotice("라벨을 읽지 못했어요. 이름으로 검색해 주세요.");
    } finally {
      setReading(false);
    }
  }

  function create(from: {
    name: string;
    producer?: string;
    vintage?: string;
    imageUrl?: string;
    imageGuess?: boolean;
    country?: string;
    region?: string;
    type?: WineType;
    hint?: string;
  }) {
    const now = Date.now();
    const split = splitVintage(from.name);
    const typed = splitVintage(q);
    onAdd({
      id: newId(),
      name: split.name || from.name,
      producer: from.producer ?? label?.producer ?? undefined,
      vintage: from.vintage ?? split.vintage ?? typed.vintage ?? label?.vintage ?? undefined,
      type: from.type ?? label?.type ?? guessType(`${from.name} ${from.hint ?? ""}`),
      country: from.country ?? label?.country ?? undefined,
      region: from.region ?? label?.region ?? undefined,
      imageUrl: from.imageUrl,
      imageGuess: from.imageGuess,
      photo: photo ?? undefined,
      ratings: {},
      notes: {},
      drankAt: wish ? undefined : new Date().toISOString().slice(0, 10),
      wish: wish || undefined,
      createdAt: now,
      updatedAt: now,
    });
  }

  const term = q.trim();
  const shownResults = term.length >= 2 ? results.list : [];
  // "Nothing found" only once the search for exactly this text has come back.
  const searchedNothing = term.length >= 2 && results.term === term && results.list.length === 0;
  const webHere = web && web.term === term ? web : null;
  const pick = (c: Candidate) =>
    create({
      name: c.name,
      producer: c.producer,
      vintage: c.vintage,
      imageUrl: c.imageUrl,
      imageGuess: c.source !== "openfoodfacts",
      country: c.country,
      region: c.region,
      type: c.type,
      hint: c.description,
    });

  return (
    <>
      <div className="px-5 pb-3">
        <h2 className="text-[22px] font-bold tracking-[-0.02em]">{wish ? "어떤 와인을 마셔 볼까요?" : "어떤 와인을 마셨나요?"}</h2>
        <div className="mt-4 flex gap-2">
          <label className="flex h-12 flex-1 items-center gap-2 rounded-[14px] bg-fill px-3.5">
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0 text-g500" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4 4" strokeLinecap="round" />
            </svg>
            <span className="sr-only">와인 이름</span>
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void searchWeb(q.trim());
                }
              }}
              placeholder="이름, 생산자, 빈티지"
              enterKeyHint="search"
              className="h-full w-full bg-transparent text-[16px] text-g900 outline-none placeholder:text-g500"
            />
            {(searching || reading) && <Spinner className="shrink-0" />}
          </label>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="press grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-accent-soft text-accent"
            aria-label="라벨 사진으로 찾기"
          >
            <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
              <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.3-2h5.2l1.3 2h1.6A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z" />
              <circle cx="12" cy="12.5" r="3.4" />
            </svg>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onPhoto(f);
              e.target.value = "";
            }}
          />
        </div>

        <AnimatePresence>
          {(photo || notice) && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="mt-3 flex items-center gap-3 rounded-[14px] bg-accent-soft p-3">
                {photo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt="찍은 라벨" className="h-12 w-9 rounded-md object-cover" />
                )}
                <p className="text-[14px] leading-snug text-g800">
                  {reading ? "라벨을 읽고 있어요" : notice ?? "라벨에서 찾은 이름으로 검색했어요. 사진도 함께 저장돼요."}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <ul className="no-scrollbar min-h-48 flex-1 overflow-y-auto pb-4">
        {term.length >= 1 && (
          <li>
            <button type="button" onClick={() => create({ name: term })} className="press-row flex w-full items-center gap-4 px-5 py-3 text-left">
              <span className="grid h-[60px] w-[46px] shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
                  <path d="M12 5v14M5 12h14" strokeLinecap="round" />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[16px] font-semibold text-g900">‘{term}’ 추가하기</span>
                <span className="mt-0.5 block text-[14px] text-g500">사진과 평점은 자동으로 찾아 채워요</span>
              </span>
            </button>
          </li>
        )}
        {webHere && (
          <>
            <li className="flex items-center gap-2 px-5 pt-4 pb-1 text-[13px] font-semibold text-g500">
              웹 검색 결과
              {webHere.status === "loading" && <Spinner className="!h-3.5 !w-3.5" />}
            </li>
            {webHere.status === "loading" &&
              [0, 1, 2].map((i) => (
                <li key={i} className="flex items-center gap-4 px-5 py-2.5" aria-hidden>
                  <span className="h-[60px] w-[46px] shrink-0 animate-pulse rounded-xl bg-fill" />
                  <span className="flex-1 space-y-2">
                    <span className="block h-4 w-2/3 animate-pulse rounded bg-fill" />
                    <span className="block h-3.5 w-1/3 animate-pulse rounded bg-fill" />
                  </span>
                </li>
              ))}
            {webHere.status === "error" && (
              <li className="px-5 py-3 text-[14px] text-g500">
                {webHere.error}{" "}
                <button type="button" onClick={() => void searchWeb(term)} className="font-semibold text-accent">
                  다시 시도
                </button>
              </li>
            )}
            {webHere.status === "done" && webHere.list.length === 0 && (
              <li className="px-5 py-3 text-[14px] text-g500">웹에서도 찾지 못했어요. 위의 ‘추가하기’로 이름만 저장할 수 있어요.</li>
            )}
            {webHere.list.map((c, i) => (
              <ResultRow key={c.key} c={c} i={i} onPick={pick} />
            ))}
          </>
        )}
        {shownResults.length > 0 && <li className="px-5 pt-4 pb-1 text-[13px] font-semibold text-g500">공개 데이터</li>}
        {shownResults.map((c, i) => (
          <ResultRow key={c.key} c={c} i={i} onPick={pick} />
        ))}
        {term.length >= 2 && !webHere && (searchedNothing || shownResults.length > 0) && (
          <li>
            <button type="button" onClick={() => void searchWeb(term)} className="press-row flex w-full items-center gap-4 px-5 py-3 text-left">
              <span className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-xl bg-fill text-g600">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <circle cx="12" cy="12" r="8.5" />
                  <path d="M3.5 12h17M12 3.5c2.4 2.5 3.6 5.3 3.6 8.5s-1.2 6-3.6 8.5c-2.4-2.5-3.6-5.3-3.6-8.5s1.2-6 3.6-8.5z" />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold text-g900">찾는 와인이 없나요?</span>
                <span className="mt-0.5 block text-[14px] text-g500">웹에서 더 찾아볼게요</span>
              </span>
            </button>
          </li>
        )}
      </ul>
    </>
  );
}

function ResultRow({ c, i, onPick }: { c: Candidate; i: number; onPick: (c: Candidate) => void }) {
  const sub = [c.producer, c.vintage, c.description ?? c.country].filter(Boolean).join(" · ");
  return (
    <motion.li initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025 }}>
      <button type="button" onClick={() => onPick(c)} className="press-row flex w-full items-center gap-4 px-5 py-2.5 text-left">
        <BottleImage
          src={c.imageUrl}
          type={c.type ?? guessType(`${c.name} ${c.description ?? ""}`)}
          alt=""
          className="h-[60px] w-[46px] shrink-0 rounded-xl"
        />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[16px] leading-snug font-semibold text-g900">{c.name}</span>
          <span className="mt-0.5 block truncate text-[14px] text-g500">
            {sub || (c.source === "wikipedia" ? "위키백과" : "Open Food Facts")}
          </span>
        </span>
      </button>
    </motion.li>
  );
}
