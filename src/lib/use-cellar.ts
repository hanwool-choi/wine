"use client";
import { useSyncExternalStore } from "react";
import type { Wine } from "./types";
import { authHeaders } from "./settings";

const LOCAL_KEY = "cellar:wines";

export type SyncMode = "loading" | "local" | "shared" | "locked";

interface State {
  wines: Wine[];
  mode: SyncMode;
  error: string | null;
}

/**
 * The cellar lives on the server when shared storage is configured, so both phones see the same list.
 * Without it, it lives in this browser. Either way a local copy keeps the app instant and offline-friendly.
 */
const SERVER_STATE: State = { wines: [], mode: "loading", error: null };
let state: State = SERVER_STATE;
let started = false;
const listeners = new Set<() => void>();

function set(p: Partial<State>) {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}

function readLocal(): Wine[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]") as Wine[];
  } catch {
    return [];
  }
}

function writeLocal(wines: Wine[]) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(wines));
  } catch {
    // Storage full (large photos). The in-memory list still works for this session.
  }
}

async function push(w: Wine) {
  const res = await fetch("/api/wines", {
    method: "PUT",
    headers: { "content-type": "application/json", ...authHeaders() },
    body: JSON.stringify(w),
  });
  if (!res.ok) throw new Error(String(res.status));
}

export async function reload() {
  const local = readLocal();
  if (state.mode === "loading") set({ wines: local });
  try {
    const res = await fetch("/api/wines", { headers: authHeaders(), cache: "no-store" });
    if (res.status === 401) return set({ mode: "locked" });
    const data = (await res.json()) as { shared: boolean; wines?: Wine[] };
    if (!data.shared) return set({ mode: "local", wines: local });
    const remote = data.wines ?? [];
    // First connection: carry over anything recorded on this phone before sharing was set up.
    const remoteIds = new Set(remote.map((w) => w.id));
    const orphans = local.filter((w) => !remoteIds.has(w.id));
    await Promise.all(orphans.map(push));
    const merged = [...remote, ...orphans];
    writeLocal(merged);
    set({ mode: "shared", wines: merged });
  } catch {
    set({ mode: "local", wines: local });
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!started) {
    started = true;
    void reload();
    window.addEventListener("focus", () => state.mode === "shared" && void reload());
  }
  return () => listeners.delete(cb);
}

export function upsert(wine: Wine) {
  const exists = state.wines.some((w) => w.id === wine.id);
  const wines = exists ? state.wines.map((w) => (w.id === wine.id ? wine : w)) : [wine, ...state.wines];
  writeLocal(wines);
  set({ wines });
  if (state.mode === "shared") push(wine).catch(() => set({ error: "서버에 저장하지 못했어요. 연결을 확인해 주세요." }));
}

export function remove(id: string) {
  const wines = state.wines.filter((w) => w.id !== id);
  writeLocal(wines);
  set({ wines });
  if (state.mode === "shared") {
    fetch(`/api/wines?id=${encodeURIComponent(id)}`, { method: "DELETE", headers: authHeaders() }).catch(() =>
      set({ error: "서버에서 삭제하지 못했어요." }),
    );
  }
}

export function replaceAll(wines: Wine[]) {
  writeLocal(wines);
  set({ wines });
  if (state.mode === "shared") wines.forEach((w) => void push(w).catch(() => set({ error: "일부 기록을 서버에 올리지 못했어요." })));
}

export const clearError = () => set({ error: null });

export function useCellar() {
  return useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
}
