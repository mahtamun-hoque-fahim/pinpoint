import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { getCurrentWindow, type Theme } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

// Tauri reads the OS theme itself (Windows registry, xdg portal color-scheme on Linux),
// which is more reliable than prefers-color-scheme inside WebKitGTK.
const applyTheme = (t: Theme | null) => (document.documentElement.dataset.theme = t ?? "dark");
const win = getCurrentWindow();
win.theme().then(applyTheme);
win.onThemeChanged(({ payload }) => applyTheme(payload));

// null means the OS exposes no accent; keep the CSS default green.
const applyAccent = (hex: string | null) => {
  if (hex) document.documentElement.style.setProperty("--sys-accent", hex);
};
invoke<string | null>("accent_color").then(applyAccent);
listen<string | null>("accent-changed", ({ payload }) => applyAccent(payload));

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
