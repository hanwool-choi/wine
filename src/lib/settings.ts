"use client";
import { useSyncExternalStore } from "react";

export interface Settings {
  names: { a: string; b: string };
  passcode: string;
}

const KEY = "cellar:settings";
const DEFAULTS: Settings = { names: { a: "나", b: "수하💜" }, passcode: "" };
const listeners = new Set<() => void>();
let cache: Settings | null = null;

function read(): Settings {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
    // Earlier default name; devices that never changed it pick up the new one.
    if (cache!.names.b === "아내") cache = { ...cache!, names: { ...cache!.names, b: DEFAULTS.names.b } };
  } catch {
    cache = DEFAULTS;
  }
  return cache!;
}

export function getSettings() {
  return typeof window === "undefined" ? DEFAULTS : read();
}

export function saveSettings(next: Settings) {
  cache = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export function useSettings() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => DEFAULTS,
  );
}

export function authHeaders(): HeadersInit {
  const code = getSettings().passcode;
  return code ? { "x-cellar-passcode": code } : {};
}
