use std::{fs, path::PathBuf};
use tauri::{Manager, WindowEvent};
use tauri_plugin_window_state::{AppHandleExt, StateFlags};

// shortcut: path is fixed at compile time to the repo checkout, move to app data dir if the app is ever distributed
fn roadmap_path() -> PathBuf {
    PathBuf::from(concat!(env!("CARGO_MANIFEST_DIR"), "/../roadmap.json"))
}

#[tauri::command]
fn load_roadmap() -> Result<String, String> {
    fs::read_to_string(roadmap_path()).map_err(|e| format!("read roadmap.json: {e}"))
}

#[tauri::command]
fn save_roadmap(json: String) -> Result<(), String> {
    // Refuse to overwrite the source of truth with invalid JSON.
    serde_json::from_str::<serde_json::Value>(&json).map_err(|e| format!("invalid JSON: {e}"))?;
    let path = roadmap_path();
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json).map_err(|e| format!("write temp file: {e}"))?;
    // Rename so a crash mid-write never leaves a half-written roadmap.json.
    fs::rename(&tmp, &path).map_err(|e| format!("replace roadmap.json: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_window_state::Builder::new().build())
        .setup(|app| {
            // Only the release exe registers itself; a dev build would point login at target/debug.
            #[cfg(not(debug_assertions))]
            {
                use tauri_plugin_autostart::ManagerExt;
                let autostart = app.autolaunch();
                if !autostart.is_enabled().unwrap_or(false) {
                    let _ = autostart.enable();
                }
            }
            let _ = app;
            Ok(())
        })
        .on_window_event(|window, event| {
            // Widget has no close button and dies on logoff, so save position whenever it moves.
            if let WindowEvent::Moved(_) = event {
                let _ = window.app_handle().save_window_state(StateFlags::POSITION);
            }
        })
        .invoke_handler(tauri::generate_handler![load_roadmap, save_roadmap])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
