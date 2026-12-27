#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod display;
mod popup;
mod scenery;
#[cfg(feature = "smoke")]
mod smoke;
mod surface;
mod transfer;
mod tray;
mod updates;

use display::{fit, Preferences, Settings};
use surface::Surface;
use tauri::{AppHandle, Emitter, Manager, WebviewWindow, WindowEvent};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

fn show_pet(app: &AppHandle) -> tauri::Result<()> {
    if let Some(pet) = app.get_webview_window("pet") {
        app.state::<Surface>().lock().unwrap().visible = true;
        if pet.is_minimized()? {
            pet.unminimize()?;
        }
        if !cfg!(feature = "smoke") && !pet.is_visible()? {
            pet.show()?;
        }
    }
    Ok(())
}

#[tauri::command]
fn pet_ready(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    if window.label() != "pet" {
        return Err("窗口错误".into());
    }
    show_pet(&app).map_err(|e| e.to_string())
}

#[tauri::command]
fn focus_book(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    if window.label() != "pet" {
        return Err("窗口错误".into());
    }
    app.state::<Surface>().lock().unwrap().pass = false;
    show_pet(&app).map_err(|e| e.to_string())?;
    if !cfg!(feature = "smoke") {
        window.set_focus().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn hide_pet(app: AppHandle) {
    if let Some(pet) = app.get_webview_window("pet") {
        {
            let state = app.state::<Surface>();
            let mut frame = state.lock().unwrap();
            frame.visible = false;
            frame.reset();
        }
        let _ = pet.set_ignore_cursor_events(true);
        let _ = pet.hide();
    }
}

#[tauri::command]
fn startup_error(app: AppHandle) {
    hide_pet(app.clone());
    if !cfg!(feature = "smoke") {
        let exit = app.clone();
        app.dialog()
            .message("小小同桌加载失败，请重新启动。")
            .kind(MessageDialogKind::Error)
            .show(move |_| exit.exit(1));
    }
}

fn main() {
    let context = tauri::generate_context!();
    #[cfg(feature = "smoke")]
    let context = smoke::isolate(context);
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            let _ = show_pet(app);
            let _ = app.emit_to("pet", "jimi-command", "menu");
        }))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Surface::default())
        .manage(popup::State::default())
        .invoke_handler(tauri::generate_handler![
            pet_ready,
            focus_book,
            hide_pet,
            startup_error,
            surface::update_regions,
            scenery::activity_preferences,
            scenery::wander_screen,
            popup::popup_ready,
            popup::popup_layout,
            tray::popup_action,
            transfer::export_save,
            transfer::read_save,
            transfer::confirm_import,
            transfer::transfer_error,
            updates::manage_updates,
        ])
        .setup(|app| {
            let pet = app.get_webview_window("pet").expect("缺少桌宠窗口");
            pet.set_ignore_cursor_events(true)?;
            let prefs = Preferences::load(app.handle());
            pet.set_always_on_top(prefs.top)?;
            let auto_updates = prefs.updates;
            app.manage(Settings::new(prefs));
            updates::setup(app.handle(), auto_updates);
            fit(app.handle(), &pet, false)?;
            tray::create(app.handle())?;
            #[cfg(feature = "smoke")]
            smoke::start(app.handle(), &pet);
            surface::run(app.handle().clone(), pet);
            Ok(())
        })
        .on_window_event(|win, e| match (win.label(), e) {
            ("pet", WindowEvent::CloseRequested { api, .. }) => {
                api.prevent_close();
                hide_pet(win.app_handle().clone());
            }
            ("tray", WindowEvent::Focused(false)) => popup::dismiss(win.app_handle(), false),
            ("tray", WindowEvent::CloseRequested { api, .. }) => {
                api.prevent_close();
                popup::dismiss(win.app_handle(), false);
            }
            _ => {}
        });
    #[cfg(feature = "smoke")]
    let builder = builder.on_page_load(smoke::on_load);
    builder.run(context).expect("小小同桌启动失败");
}
