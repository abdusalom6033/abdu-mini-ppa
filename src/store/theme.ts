// Yorug' / qorong'i rejim. "Avto" bo'lsa Telegram'ning rejimiga ergashadi.
import { create } from "zustand";
import { setChrome, telegramColorScheme } from "@/lib/tg";

export type ThemeMode = "auto" | "light" | "dark";
export type Scheme = "light" | "dark";

export const THEME_KEY = "abdu-theme";

const CHROME: Record<Scheme, { bg: string; surface: string }> = {
  light: { bg: "#fff8f1", surface: "#ffffff" },
  dark: { bg: "#17110d", surface: "#221913" },
};

function readMode(): ThemeMode {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "auto";
  } catch {
    return "auto";
  }
}

function systemScheme(): Scheme {
  return telegramColorScheme() ?? (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

function resolve(mode: ThemeMode): Scheme {
  return mode === "auto" ? systemScheme() : mode;
}

function apply(scheme: Scheme): void {
  document.documentElement.dataset.theme = scheme;
  setChrome(CHROME[scheme].bg, CHROME[scheme].surface);
}

interface ThemeState {
  mode: ThemeMode;
  resolved: Scheme;
  setMode: (mode: ThemeMode) => void;
  /** Telegram yoki tizim rejimi o'zgarganda */
  refresh: () => void;
}

export const useTheme = create<ThemeState>((set, get) => {
  const mode = readMode();
  return {
    mode,
    resolved: resolve(mode),
    setMode: (next) => {
      try {
        if (next === "auto") window.localStorage.removeItem(THEME_KEY);
        else window.localStorage.setItem(THEME_KEY, next);
      } catch {
        // saqlab bo'lmadi: shu seans uchun ishlaydi
      }
      const resolved = resolve(next);
      apply(resolved);
      set({ mode: next, resolved });
    },
    refresh: () => {
      const resolved = resolve(get().mode);
      apply(resolved);
      set({ resolved });
    },
  };
});
