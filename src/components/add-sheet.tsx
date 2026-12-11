"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Candidate, Wine, WineType } from "@/lib/types";
import { authHeaders } from "@/lib/settings";
import { fileToDataUrl } from "@/lib/image";
import { guessType, newId, splitVintage } from "@/lib/wine-utils";
import { BottleImage } from "./bottle-image";
import { Sheet } from "./sheet";

interface Label {
  found: boolean;
  name: string | null;
  producer: string | null;
  vintage: string | null;
  type: WineType | null;
  country: string | null;
  region: string | null;
}

export function AddSheet({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (w: Wine) => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="와인 추가">
      <AddBody onAdd={onAdd} />
    </Sheet>
  );
}

// Mounted only while the sheet is open, so every visit starts with a clean search.
function AddBody({ onAdd }: { onAdd: (w: Wine) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ term: string; list: Candidate[] }>({ term: "", list: [] });
  const [searching, setSearching] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [label, setLabel] = useState<Label | null>(null);
  const [reading, setReading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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

  function create(from: { name: string; producer?: string; vintage?: string; imageUrl?: string; imageGuess?: boolean; country?: string; hint?: string }) {
    const now = Date.now();
    const split = splitVintage(from.name);
    const typed = splitVintage(q);
    onAdd({
      id: newId(),
      name: split.name || from.name,
      producer: from.producer ?? label?.producer ?? undefined,
      vintage: from.vintage ?? split.vintage ?? typed.vintage ?? label?.vintage ?? undefined,
      type: label?.type ?? guessType(`${from.name} ${from.hint ?? ""}`),
      country: from.country ?? label?.country ?? undefined,
      region: label?.region ?? undefined,
      imageUrl: from.imageUrl,
      imageGuess: from.imageGuess,
      photo: photo ?? undefined,
      ratings: {},
      notes: {},
      drankAt: new Date().toISOString().slice(0, 10),
      createdAt: now,
      updatedAt: now,
    });
  }

  const term = q.trim();
  const shownResults = term.length >= 2 ? results.list : [];
  // "Nothing found" only once the search for exactly this text has come back.
  const searchedNothing = term.length >= 2 && results.term === term && results.list.length === 0;

  return (
    <>
      <div className="px-5 pb-3">
        <h2 className="text-xl font-bold tracking-tight">어떤 와인을 마셨나요?</h2>
        <div className="mt-4 flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">와인 이름</span>
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="이름이나 생산자, 빈티지"
              enterKeyHint="search"
              className="h-12 w-full rounded-2xl border border-line bg-white px-4 text-[16px] outline-none placeholder:text-ink-3 focus:border-ink"
            />
            {(searching || reading) && (
              <span className="absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-line border-t-ink" />
            )}
          </label>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ink text-shelf active:scale-95"
            aria-label="라벨 사진으로 찾기"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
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
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-3 flex items-center gap-3 rounded-2xl bg-glass p-2.5">
                {photo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt="찍은 라벨" className="h-14 w-11 rounded-lg object-cover" />
                )}
                <p className="text-sm leading-snug text-ink-2">
                  {reading ? "라벨을 읽고 있어요" : notice ?? "라벨에서 찾은 이름으로 검색했어요. 사진은 이 와인에 함께 저장돼요."}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <ul className="no-scrollbar min-h-40 flex-1 overflow-y-auto px-3 pb-4">
        {term.length >= 1 && (
          <li>
            <button
              type="button"
              onClick={() => create({ name: term })}
              className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left active:bg-glass"
            >
              <span className="grid h-16 w-12 place-items-center rounded-xl border border-dashed border-ink-3 text-xl text-ink-2">+</span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">‘{term}’ 그대로 추가</span>
                <span className="block text-sm text-ink-3">사진과 외부 평가는 나중에 채울 수 있어요</span>
              </span>
            </button>
          </li>
        )}
        {shownResults.map((c, i) => (
          <motion.li key={c.key} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025 }}>
            <button
              type="button"
              onClick={() =>
                create({
                  name: c.name,
                  producer: c.producer,
                  vintage: c.vintage,
                  imageUrl: c.imageUrl,
                  imageGuess: c.source === "wikipedia",
                  country: c.country,
                  hint: c.description,
                })
              }
              className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left active:bg-glass"
            >
              <BottleImage src={c.imageUrl} type={guessType(`${c.name} ${c.description ?? ""}`)} alt="" className="h-16 w-12 shrink-0 rounded-xl !bg-glass" />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-semibold leading-snug">{c.name}</span>
                <span className="mt-0.5 block truncate text-sm text-ink-3">
                  {c.producer ?? c.description ?? (c.source === "wikipedia" ? "위키백과" : "Open Food Facts")}
                </span>
              </span>
            </button>
          </motion.li>
        ))}
        {searchedNothing && (
          <li className="px-3 py-6 text-sm leading-relaxed text-ink-3">
            공개 데이터에서 맞는 병을 찾지 못했어요. 위의 ‘그대로 추가’를 누르면 외부 평점과 사진을 웹에서 찾아 채워요.
          </li>
        )}
      </ul>
    </>
  );
}
