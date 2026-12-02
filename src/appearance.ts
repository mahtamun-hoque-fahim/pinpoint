import { getCurrentWindow, type Theme } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export type ThemePref = "system" | "dark" | "light";
export interface Prefs {
  theme: ThemePref;
  /** Widget background opacity, 0.2 to 1. */
  opacity: number;
  /** "system" follows the OS accent; otherwise a "#rrggbb" colour. */
  accent: string;
}

const KEY = "pinpoint.prefs";
const DEFAULTS: Prefs = { theme: "system", opacity: 0.7, accent: "system" };
const FALLBACK_ACCENT = "#5fd39a";

// localStorage is shared by both windows (same origin), and its "storage" event syncs them.
export function loadPrefs(): Prefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULTS;
  }
}

export function savePrefs(p: Prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Storage unavailable: the change still applies for this session.
  }
  applyAppearance();
}

let osTheme: Theme = "dark";
// null when the OS exposes no accent colour.
let osAccent: string | null = null;

export const systemAccent = () => osAccent ?? FALLBACK_ACCENT;

export function applyAppearance() {
  const p = loadPrefs();
  const root = document.documentElement;
  root.dataset.theme = p.theme === "system" ? osTheme : p.theme;
  root.style.setProperty("--surface-alpha", String(p.opacity));
  root.style.setProperty("--sys-accent", p.accent === "system" ? systemAccent() : p.accent);
}

/** Follow OS theme and accent (Tauri reads them natively on Windows and Linux) plus saved prefs. */
export function initAppearance() {
  const win = getCurrentWindow();
  const setOs = (t: Theme | null) => {
    osTheme = t ?? "dark";
    applyAppearance();
  };
  win.theme().then(setOs);
  win.onThemeChanged(({ payload }) => setOs(payload));
  window.addEventListener("storage", (e) => e.key === KEY && applyAppearance());

  const applyAccent = (hex: string | null) => {
    osAccent = hex;
    applyAppearance();
  };
  invoke<string | null>("accent_color").then(applyAccent);
  listen<string | null>("accent-changed", ({ payload }) => applyAccent(payload));
  applyAppearance();
}
