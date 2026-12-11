"use client";
import { useSyncExternalStore } from "react";
import type { Wine } from "./types";
import { authHeaders } from "./settings";

const LOCAL_KEY = "cellar:wines";
const SYNCED_KEY = "cellar:synced";
const PENDING_KEY = "cellar:pending";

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

function markPending(id: string, pending: boolean) {
  const ids = new Set<string>(JSON.parse(localStorage.getItem(PENDING_KEY) || "[]"));
  if (pending) ids.add(id);
  else ids.delete(id);
  localStorage.setItem(PENDING_KEY, JSON.stringify([...ids]));
}

/** Sends one bottle to the server; if that fails it is retried on the next sync. */
async function push(w: Wine) {
  markPending(w.id, true);
  const res = await fetch("/api/wines", {
    method: "PUT",
    headers: { "content-type": "application/json", ...authHeaders() },
    body: JSON.stringify(w),
  });
  if (!res.ok) throw new Error(String(res.status));
  markPending(w.id, false);
}

export async function reload() {
  const local = readLocal();
  if (state.mode === "loading") set({ wines: local });
  try {
    const res = await fetch("/api/wines", { headers: authHeaders(), cache: "no-store" });
    if (res.status === 401) return set({ mode: "locked" });
    const data = (await res.json()) as { shared: boolean; wines?: Wine[]; deleted?: string[] };
    if (!data.shared) return set({ mode: "local", wines: local });
    const remote = data.wines ?? [];
    const deleted = new Set(data.deleted ?? []);
    const remoteIds = new Set(remote.map((w) => w.id));
    // Bottles the server hasn't seen: everything on the first connection, afterwards only
    // edits made while offline (never ones the other phone deleted).
    const firstSync = !localStorage.getItem(SYNCED_KEY);
    const pending = new Set<string>(JSON.parse(localStorage.getItem(PENDING_KEY) || "[]"));
    const unsent = local.filter((w) => !deleted.has(w.id) && (firstSync ? !remoteIds.has(w.id) : pending.has(w.id)));
    await Promise.all(unsent.map(push));
    localStorage.setItem(SYNCED_KEY, "1");
    localStorage.setItem(PENDING_KEY, "[]");
    const byId = new Map(remote.map((w) => [w.id, w]));
    for (const w of unsent) if ((byId.get(w.id)?.updatedAt ?? 0) <= w.updatedAt) byId.set(w.id, w);
    const merged = [...byId.values()];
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
    window.addEventListener("online", () => void reload());
  }
  return () => listeners.delete(cb);
}

export function upsert(wine: Wine) {
  const exists = state.wines.some((w) => w.id === wine.id);
  const wines = exists ? state.wines.map((w) => (w.id === wine.id ? wine : w)) : [wine, ...state.wines];
  writeLocal(wines);
  set({ wines });
  if (state.mode === "shared") push(wine).catch(() => set({ error: "지금은 이 폰에만 저장됐어요. 연결되면 자동으로 올릴게요." }));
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
