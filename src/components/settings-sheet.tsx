"use client";
import { useRef, useState } from "react";
import type { Wine } from "@/lib/types";
import { saveSettings, useSettings } from "@/lib/settings";
import type { SyncMode } from "@/lib/use-cellar";
import { Sheet } from "./sheet";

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
  const field = "h-11 w-full rounded-xl border border-line bg-white px-3 text-[16px] outline-none focus:border-ink";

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
      <div className="overflow-y-auto px-5 pb-6">
        <h2 className="text-xl font-bold tracking-tight">설정</h2>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold">두 사람의 이름</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {(["a", "b"] as const).map((who) => (
              <input
                key={who}
                aria-label={who === "a" ? "첫 번째 사람" : "두 번째 사람"}
                className={field}
                defaultValue={settings.names[who]}
                maxLength={8}
                onBlur={(e) =>
                  saveSettings({ ...settings, names: { ...settings.names, [who]: e.target.value.trim() || (who === "a" ? "나" : "수하💜") } })
                }
              />
            ))}
          </div>
        </fieldset>

        <div className="mt-7">
          <p className="text-sm font-semibold">함께 쓰기</p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
            {mode === "shared"
              ? "서버에 저장 중이에요. 같은 주소로 들어오면 두 폰에서 같은 셀러를 봐요."
              : mode === "locked"
                ? "서버 셀러가 잠겨 있어요. 암호를 입력해 주세요."
                : "지금은 이 기기에만 저장돼요. 서버에 공유 저장소를 연결하면 두 폰에서 같이 볼 수 있어요."}
          </p>
          <label className="mt-3 block">
            <span className="mb-1.5 block text-sm text-ink-2">셀러 암호</span>
            <input
              type="password"
              className={field}
              defaultValue={settings.passcode}
              autoComplete="off"
              onBlur={(e) => {
                if (e.target.value === settings.passcode) return;
                saveSettings({ ...settings, passcode: e.target.value });
                onReload();
              }}
            />
          </label>
        </div>

        <div className="mt-7 flex flex-wrap gap-2">
          <button type="button" onClick={exportJson} className="rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-shelf">
            기록 내보내기
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="rounded-full border border-line px-4 py-2.5 text-sm font-semibold">
            기록 가져오기
          </button>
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
                list.forEach((w) => byId.set(w.id, w));
                onImport([...byId.values()]);
                setMsg(`${list.length}병을 가져왔어요.`);
              } catch {
                setMsg("이 파일은 셀러 기록 형식이 아니에요.");
              }
            }}
          />
        </div>
        {msg && <p className="mt-3 text-sm text-ink-2">{msg}</p>}
      </div>
    </Sheet>
  );
}
