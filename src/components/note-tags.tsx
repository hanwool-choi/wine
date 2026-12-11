"use client";
import { motion } from "motion/react";
import { useState } from "react";
import { cleanTags, NOTE_GROUPS, PRESET_NOTES } from "@/lib/tasting-notes";
import { Sheet } from "./sheet";
import { Button } from "./ui";

/** The picked cup notes under a memo, plus a chip that opens the picker. */
export function NoteChips({ tags, onOpen, name }: { tags: string[]; onOpen: () => void; name: string }) {
  return (
    <div className="flex flex-wrap gap-1.5 px-1 pt-2">
      {tags.map((t) => (
        <button
          key={t}
          type="button"
          onClick={onOpen}
          className="press h-8 rounded-full bg-accent-soft px-3 text-[14px] font-medium text-accent"
        >
          {t}
        </button>
      ))}
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${name} 컵노트 고르기`}
        className="press flex h-8 items-center gap-1 rounded-full border border-dashed border-g300 px-3 text-[14px] font-medium text-g600"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden>
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
        {tags.length ? "노트" : "컵노트 고르기"}
      </button>
    </div>
  );
}

export function NoteSheet({
  open,
  name,
  tags,
  suggested,
  onClose,
  onSave,
}: {
  open: boolean;
  name: string;
  tags: string[];
  suggested: string[];
  onClose: () => void;
  onSave: (tags: string[]) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} label={`${name} 컵노트`}>
      <NoteBody name={name} initial={tags} suggested={suggested} onDone={(t) => (onSave(t), onClose())} />
    </Sheet>
  );
}

// Mounted only while open, so it always starts from the saved picks.
function NoteBody({ name, initial, suggested, onDone }: { name: string; initial: string[]; suggested: string[]; onDone: (t: string[]) => void }) {
  const [picked, setPicked] = useState(initial);
  const [draft, setDraft] = useState("");
  const toggle = (t: string) => setPicked((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]));
  const addDraft = () => {
    const t = draft.trim();
    if (!t) return;
    setPicked((p) => cleanTags([...p, t]));
    setDraft("");
  };

  const own = picked.filter((t) => !PRESET_NOTES.has(t) && !suggested.includes(t));
  const groups = [
    ...(suggested.length ? [{ group: "이 와인에서 자주 말하는 향", notes: suggested }] : []),
    ...(own.length ? [{ group: "직접 적은 노트", notes: own }] : []),
    ...NOTE_GROUPS,
  ];

  return (
    <div className="flex min-h-0 flex-col">
      <div className="px-5">
        <h2 className="text-[22px] font-bold tracking-[-0.02em]">{name}의 컵노트</h2>
        <p className="mt-1 text-[14px] text-g500">느낀 대로 눌러 주세요. 없으면 직접 적어도 돼요.</p>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addDraft();
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={20}
            placeholder="직접 입력 (예: 젖은 낙엽)"
            enterKeyHint="done"
            aria-label="컵노트 직접 입력"
            className="h-11 min-w-0 flex-1 rounded-xl border border-transparent bg-fill px-3.5 text-[16px] text-g900 outline-none transition-colors placeholder:text-g400 focus:border-accent focus:bg-white"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="press h-11 shrink-0 rounded-xl bg-accent-soft px-4 text-[15px] font-semibold text-accent disabled:opacity-40"
          >
            추가
          </button>
        </form>
      </div>

      <div className="no-scrollbar mt-2 max-h-[52vh] overflow-y-auto px-5 pb-4">
        {groups.map((g) => (
          <section key={g.group} className="pt-4">
            <h3 className="text-[13px] font-semibold text-g500">{g.group}</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {g.notes.map((t) => {
                const on = picked.includes(t);
                return (
                  <motion.button
                    key={t}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(t)}
                    whileTap={{ scale: 0.94 }}
                    className={`h-9 rounded-full px-3.5 text-[15px] font-medium transition-colors ${
                      on ? "bg-accent text-white" : "bg-fill text-g700"
                    }`}
                  >
                    {t}
                  </motion.button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="px-5 pt-2">
        <Button size="lg" className="w-full" onClick={() => onDone(cleanTags(picked))}>
          {picked.length ? `${picked.length}개 저장` : "저장"}
        </Button>
      </div>
    </div>
  );
}
