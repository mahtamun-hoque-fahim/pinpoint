import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { getCurrentWindow, type Theme } from "@tauri-apps/api/window";

// Tauri reads the OS theme itself (Windows registry, xdg portal color-scheme on Linux),
// which is more reliable than prefers-color-scheme inside WebKitGTK.
const applyTheme = (t: Theme | null) => (document.documentElement.dataset.theme = t ?? "dark");
const win = getCurrentWindow();
win.theme().then(applyTheme);
win.onThemeChanged(({ payload }) => applyTheme(payload));

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
