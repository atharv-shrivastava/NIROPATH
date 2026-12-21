"use client";

import { useSyncExternalStore } from "react";

export type NiropathTheme = "light" | "dark";

const STORAGE_KEY = "niropath_theme_v1";
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getStoredTheme(): NiropathTheme {
  if (typeof window === "undefined") return "light";
  const attr = document.documentElement.dataset.theme;
  if (attr === "dark" || attr === "light") return attr;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // ignore storage errors
  }
  return "light";
}

export function setAppTheme(theme: NiropathTheme) {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = theme;
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }
  emit();
}

export function toggleAppTheme() {
  const next: NiropathTheme = getStoredTheme() === "dark" ? "light" : "dark";
  setAppTheme(next);
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      if (e.newValue === "dark" || e.newValue === "light") {
        document.documentElement.dataset.theme = e.newValue;
      }
      callback();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function useAppTheme(): NiropathTheme {
  return useSyncExternalStore(subscribe, getStoredTheme, () => "light");
}
