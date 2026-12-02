mod accent;

use std::{fs, path::PathBuf, thread, time::Duration};
use tauri::{Emitter, Manager, WindowEvent};
use tauri_plugin_window_state::{AppHandleExt, StateFlags};

/// The repo's roadmap.json, baked in as the starting copy for a fresh install.
const SEED_ROADMAP: &str = include_str!("../../roadmap.json");

/// roadmap.json in the per-user app data folder, created from the seed on first run.
fn roadmap_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| format!("app data dir: {e}"))?;
    let path = dir.join("roadmap.json");
    if !path.exists() {
        fs::create_dir_all(&dir).map_err(|e| format!("create {}: {e}", dir.display()))?;
        fs::write(&path, SEED_ROADMAP).map_err(|e| format!("seed roadmap.json: {e}"))?;
    }
    Ok(path)
}

#[tauri::command]
fn load_roadmap(app: tauri::AppHandle) -> Result<String, String> {
    fs::read_to_string(roadmap_path(&app)?).map_err(|e| format!("read roadmap.json: {e}"))
}

#[tauri::command]
fn save_roadmap(app: tauri::AppHandle, json: String) -> Result<(), String> {
    // Refuse to overwrite the source of truth with invalid JSON.
    serde_json::from_str::<serde_json::Value>(&json).map_err(|e| format!("invalid JSON: {e}"))?;
    let path = roadmap_path(&app)?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json).map_err(|e| format!("write temp file: {e}"))?;
    // Rename so a crash mid-write never leaves a half-written roadmap.json.
    fs::rename(&tmp, &path).map_err(|e| format!("replace roadmap.json: {e}"))?;
    // Keep the widget and settings windows in sync.
    let _ = app.emit("roadmap-changed", ());
    Ok(())
}

#[tauri::command]
fn accent_color() -> Option<String> {
    accent::read()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            // Only geometry: restoring all flags re-applied stale "decorations" to the frameless settings window.
            tauri_plugin_window_state::Builder::new()
                .with_state_flags(StateFlags::POSITION | StateFlags::SIZE)
                .build(),
        )
        .setup(|app| {
            // Only the release exe registers itself; a dev build would point login at target/debug.
            #[cfg(not(debug_assertions))]
            {
                use tauri_plugin_autostart::ManagerExt;
                let autostart = app.autolaunch();
                if !autostart.is_enabled().unwrap_or(false) {
                    let _ = autostart.enable();
                }

                // Silent auto-update on launch; failures (offline, no release yet) are ignored.
                use tauri_plugin_updater::UpdaterExt;
                let handle = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    let Ok(updater) = handle.updater() else { return };
                    if let Ok(Some(update)) = updater.check().await {
                        if update.download_and_install(|_, _| {}, || {}).await.is_ok() {
                            handle.restart();
                        }
                    }
                });
            }
            // shortcut: polls every 3s instead of hooking OS change notifications, fine for one tiny widget
            let handle = app.handle().clone();
            thread::spawn(move || {
                let mut last = accent::read();
                loop {
                    thread::sleep(Duration::from_secs(3));
                    let now = accent::read();
                    if now != last {
                        let _ = handle.emit("accent-changed", &now);
                        last = now;
                    }
                }
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            // Widget has no close button and dies on logoff, so save geometry whenever it changes.
            if matches!(event, WindowEvent::Moved(_) | WindowEvent::Resized(_)) {
                let _ = window.app_handle().save_window_state(StateFlags::POSITION | StateFlags::SIZE);
            }
        })
        .invoke_handler(tauri::generate_handler![load_roadmap, save_roadmap, accent_color])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
