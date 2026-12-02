//! System accent colour as "#rrggbb", or None when the OS does not expose one.

#[cfg(windows)]
pub fn read() -> Option<String> {
    let key = windows_registry::CURRENT_USER.open(r"Software\Microsoft\Windows\DWM").ok()?;
    // AccentColor is 0xAABBGGRR.
    let abgr = key.get_u32("AccentColor").ok()?;
    let [r, g, b, _] = abgr.to_le_bytes();
    Some(format!("#{r:02x}{g:02x}{b:02x}"))
}

#[cfg(target_os = "linux")]
pub fn read() -> Option<String> {
    // GNOME 47+ stores a named accent; map it to libadwaita's palette.
    let out = std::process::Command::new("gsettings")
        .args(["get", "org.gnome.desktop.interface", "accent-color"])
        .output()
        .ok()?;
    let name = String::from_utf8(out.stdout).ok()?;
    let hex = match name.trim().trim_matches('\'') {
        "blue" => "#3584e4",
        "teal" => "#2190a4",
        "green" => "#3a944a",
        "yellow" => "#c88800",
        "orange" => "#ed5b00",
        "red" => "#e62d42",
        "pink" => "#d56199",
        "purple" => "#9141ac",
        "slate" => "#6f8396",
        _ => return None,
    };
    Some(hex.into())
}

#[cfg(not(any(windows, target_os = "linux")))]
pub fn read() -> Option<String> {
    None
}
