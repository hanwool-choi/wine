"use client";
import { useState } from "react";
import type { Wine, WineType } from "@/lib/types";
import { WINE_TYPES } from "@/lib/types";
import { Sheet } from "./sheet";
import { Button } from "./ui";

export function EditSheet({ open, wine, onClose, onSave }: { open: boolean; wine: Wine; onClose: () => void; onSave: (p: Partial<Wine>) => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="와인 정보 편집">
      <EditBody wine={wine} onDone={(p) => (onSave(p), onClose())} />
    </Sheet>
  );
}

// Mounted only while open, so the form always starts from the saved values.
function EditBody({ wine, onDone }: { wine: Wine; onDone: (p: Partial<Wine>) => void }) {
  const [f, setF] = useState({
    name: wine.name,
    producer: wine.producer ?? "",
    vintage: wine.vintage ?? "",
    region: wine.region ?? "",
    country: wine.country ?? "",
    type: wine.type,
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="flex min-h-0 flex-col">
      <div className="overflow-y-auto px-5 pb-4">
        <h2 className="text-[22px] font-bold tracking-[-0.02em]">와인 정보</h2>
        <div className="mt-5 space-y-4">
          <Field label="이름" value={f.name} onChange={set("name")} />
          <div className="grid grid-cols-[1fr_6.5rem] gap-3">
            <Field label="생산자" value={f.producer} onChange={set("producer")} />
            <Field label="빈티지" value={f.vintage} onChange={set("vintage")} inputMode="numeric" maxLength={4} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="지역" value={f.region} onChange={set("region")} />
            <Field label="나라" value={f.country} onChange={set("country")} />
          </div>
          <fieldset>
            <legend className="mb-2 text-[14px] font-medium text-g600">종류</legend>
            <div className="grid grid-cols-3 gap-2">
              {WINE_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={f.type === t.id}
                  onClick={() => setF({ ...f, type: t.id as WineType })}
                  className="press h-11 rounded-xl bg-fill text-[15px] font-medium text-g700 aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      </div>
      <div className="px-5 pt-2">
        <Button
          className="w-full"
          disabled={!f.name.trim()}
          onClick={() =>
            onDone({
              name: f.name.trim(),
              producer: f.producer.trim() || undefined,
              vintage: f.vintage.trim() || undefined,
              region: f.region.trim() || undefined,
              country: f.country.trim() || undefined,
              type: f.type,
            })
          }
        >
          저장
        </Button>
      </div>
    </div>
  );
}

function Field({ label, ...rest }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-g600">{label}</span>
      <input
        className="h-12 w-full rounded-xl border border-transparent bg-fill px-3.5 text-[16px] text-g900 outline-none transition-colors focus:border-accent focus:bg-white"
        {...rest}
      />
    </label>
  );
}
