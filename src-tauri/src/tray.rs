use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, Wry,
};

/// Tray icon: left click shows or hides the widget; the menu adds settings, updates and quit.
pub fn create(app: &tauri::App) -> tauri::Result<()> {
    let toggle = MenuItem::with_id(app, "toggle", "Hide widget", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
    let update = MenuItem::with_id(app, "update", "Check for updates", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit pinpoint", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[&toggle, &settings, &update, &PredefinedMenuItem::separator(app)?, &quit],
    )?;

    let toggle_click = toggle.clone();
    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("pinpoint")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "toggle" => toggle_widget(app, &toggle),
            "settings" => {
                show_widget(app, &toggle);
                // The widget's webview owns the settings window setup.
                let _ = app.emit_to("main", "open-settings", ());
            }
            "update" => check_for_update(app.clone(), update.clone()),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(move |tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                toggle_widget(tray.app_handle(), &toggle_click);
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

fn toggle_widget(app: &AppHandle, item: &MenuItem<Wry>) {
    let Some(main) = app.get_webview_window("main") else { return };
    if main.is_visible().unwrap_or(true) {
        let _ = main.hide();
        let _ = item.set_text("Show widget");
    } else {
        show_widget(app, item);
    }
}

fn show_widget(app: &AppHandle, item: &MenuItem<Wry>) {
    let Some(main) = app.get_webview_window("main") else { return };
    let _ = main.show();
    #[cfg(windows)]
    crate::sink(main.hwnd().map(|h| h.0));
    let _ = item.set_text("Hide widget");
}

/// Manual update check; the menu item itself shows progress and the result.
fn check_for_update(app: AppHandle, item: MenuItem<Wry>) {
    use tauri_plugin_updater::UpdaterExt;
    let _ = item.set_enabled(false);
    let _ = item.set_text("Checking for updates...");
    tauri::async_runtime::spawn(async move {
        let label = match app.updater() {
            Ok(updater) => match updater.check().await {
                Ok(Some(update)) => {
                    let _ = item.set_text(format!("Installing v{}...", update.version));
                    match update.download_and_install(|_, _| {}, || {}).await {
                        Ok(()) => app.restart(),
                        Err(_) => "Update failed, try again".to_string(),
                    }
                }
                Ok(None) => format!("Up to date (v{})", app.package_info().version),
                Err(_) => "Update check failed, try again".to_string(),
            },
            Err(_) => "Update check failed, try again".to_string(),
        };
        let _ = item.set_text(label);
        let _ = item.set_enabled(true);
    });
}
