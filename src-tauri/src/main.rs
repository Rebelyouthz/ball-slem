#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{Manager, Window};

/// The two things a page cannot do for itself in a program of its own.
#[tauri::command]
fn leave(window: Window) {
    window.app_handle().exit(0);
}

#[tauri::command]
fn fill(window: Window, on: Option<bool>) -> bool {
    let next = on.unwrap_or(!window.is_fullscreen().unwrap_or(false));
    let _ = window.set_fullscreen(next);
    next
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![leave, fill])
        .run(tauri::generate_context!())
        .expect("Abyssal Slime could not open its window");
}
