"use client";
import { useRef, useState } from "react";
import type { Wine } from "@/lib/types";
import { saveSettings, useSettings } from "@/lib/settings";
import type { SyncMode } from "@/lib/use-cellar";
import { Sheet } from "./sheet";
import { Chevron } from "./ui";

const STATUS: Record<SyncMode, { dot: string; text: string }> = {
  shared: { dot: "bg-[#16a34a]", text: "클라우드에 저장 중이에요. 두 사람 폰에서 같은 셀러가 보여요." },
  local: { dot: "bg-g400", text: "클라우드에 연결되지 않아 이 폰에만 저장되고 있어요." },
  locked: { dot: "bg-red", text: "셀러가 암호로 잠겨 있어요. 아래에 암호를 입력해 주세요." },
  loading: { dot: "bg-g300", text: "연결을 확인하고 있어요." },
};

export function SettingsSheet({
  open,
  onClose,
  wines,
  mode,
  onImport,
  onReload,
}: {
  open: boolean;
  onClose: () => void;
  wines: Wine[];
  mode: SyncMode;
  onImport: (w: Wine[]) => void;
  onReload: () => void;
}) {
  const settings = useSettings();
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const input = "h-12 w-full rounded-xl border border-transparent bg-fill px-3.5 text-[16px] outline-none transition-colors focus:border-accent focus:bg-white";

  function exportJson() {
    const blob = new Blob([JSON.stringify(wines, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cellar-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <Sheet open={open} onClose={onClose} label="설정">
      <div className="overflow-y-auto px-5 pb-4">
        <h2 className="text-[22px] font-bold tracking-[-0.02em]">설정</h2>

        <div className="mt-5 flex items-start gap-2.5 rounded-[14px] bg-fill p-4">
          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${STATUS[mode].dot}`} aria-hidden />
          <p className="text-[15px] leading-relaxed text-g700">{STATUS[mode].text}</p>
        </div>

        <h3 className="mt-7 text-[14px] font-semibold text-g600">두 사람 이름</h3>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["a", "b"] as const).map((who) => (
            <input
              key={who}
              aria-label={who === "a" ? "첫 번째 사람" : "두 번째 사람"}
              className={input}
              defaultValue={settings.names[who]}
              maxLength={10}
              onBlur={(e) =>
                saveSettings({ ...settings, names: { ...settings.names, [who]: e.target.value.trim() || (who === "a" ? "나" : "수하💜") } })
              }
            />
          ))}
        </div>

        <h3 className="mt-7 text-[14px] font-semibold text-g600">셀러 암호</h3>
        <input
          type="password"
          aria-label="셀러 암호"
          placeholder="서버에 암호를 설정한 경우에만"
          className={`${input} mt-2 placeholder:text-g400`}
          defaultValue={settings.passcode}
          autoComplete="off"
          onBlur={(e) => {
            if (e.target.value === settings.passcode) return;
            saveSettings({ ...settings, passcode: e.target.value });
            onReload();
          }}
        />

        <h3 className="mt-7 text-[14px] font-semibold text-g600">백업</h3>
        <div className="mt-2 overflow-hidden rounded-[14px] bg-fill">
          <button type="button" onClick={exportJson} className="press-row flex w-full items-center justify-between px-4 py-3.5 text-left text-[16px] text-g900">
            기록 내보내기 <Chevron />
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="press-row flex w-full items-center justify-between border-t border-g200 px-4 py-3.5 text-left text-[16px] text-g900"
          >
            기록 가져오기 <Chevron />
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              const list = JSON.parse(await f.text()) as Wine[];
              if (!Array.isArray(list) || list.some((w) => !w.id || !w.name)) throw new Error();
              const byId = new Map(wines.map((w) => [w.id, w]));
              list.forEach((w) => byId.set(w.id, { ...w, updatedAt: Date.now() }));
              onImport([...byId.values()]);
              setMsg(`${list.length}병을 가져왔어요`);
            } catch {
              setMsg("셀러 기록 파일이 아니에요");
            }
          }}
        />
        {msg && <p className="mt-3 text-[14px] text-accent">{msg}</p>}
      </div>
    </Sheet>
  );
}
