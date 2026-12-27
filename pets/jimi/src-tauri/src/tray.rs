use crate::{
    display::{fit, Settings},
    hide_pet,
    popup::{self, View},
    show_pet,
    surface::Surface,
};
use serde::Deserialize;
use tauri::{
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WebviewWindow,
};
use tauri_plugin_autostart::ManagerExt;

pub fn settings(app: &AppHandle) -> View {
    let (visible, pass) = {
        let state = app.state::<Surface>();
        let frame = state.lock().unwrap();
        (frame.visible, frame.pass)
    };
    let top = app.state::<Settings>().lock().unwrap().top;
    View::Menu {
        visible,
        pass,
        top,
        updating: crate::updates::ready_on_quit(app),
        auto: app.autolaunch().is_enabled().unwrap_or(false),
        multi: app.available_monitors().is_ok_and(|list| list.len() > 1),
    }
}

fn pet_action(app: &AppHandle, id: &str) {
    let Some(pet) = app.get_webview_window("pet") else {
        return;
    };
    let _ = show_pet(app);
    if matches!(id, "menu" | "buddy" | "book") {
        app.state::<Surface>().lock().unwrap().pass = false;
        if !cfg!(feature = "smoke") {
            let _ = pet.set_focus();
        }
    }
    let _ = app.emit_to("pet", "jimi-command", id);
}

#[derive(Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Action {
    Menu,
    Buddy,
    Book,
    Recall,
    Toggle,
    Screen,
    Top,
    Pass,
    Auto,
    Export,
    Import,
    Quit,
    Cancel,
    Accept,
}

#[tauri::command]
pub fn popup_action(
    app: AppHandle,
    window: WebviewWindow,
    id: u32,
    action: Action,
) -> Result<Option<View>, String> {
    if window.label() != "tray" {
        return Err("窗口错误".into());
    }
    let Some(view) = popup::active_view(&app, id) else {
        return Ok(None);
    };
    if matches!(action, Action::Cancel | Action::Accept) {
        popup::dismiss(
            &app,
            matches!((action, view), (Action::Accept, View::Confirm { .. })),
        );
        return Ok(None);
    }
    if !matches!(view, View::Menu { .. }) {
        return Ok(None);
    }

    // 切换设置时保留菜单，其他操作先关闭菜单再把焦点交给目标窗口。
    match action {
        Action::Top => {
            let on = !app.state::<Settings>().lock().unwrap().top;
            if let Some(win) = app.get_webview_window("pet") {
                win.set_always_on_top(on).map_err(|_| "无法更改置顶")?;
            }
            let state = app.state::<Settings>();
            let mut prefs = state.lock().unwrap();
            prefs.top = on;
            prefs.save(&app);
        }
        Action::Pass => {
            let state = app.state::<Surface>();
            {
                let mut frame = state.lock().unwrap();
                frame.pass = !frame.pass;
            }
            let _ = app.emit_to("pet", "jimi-command", "dismiss");
        }
        Action::Auto => {
            let launch = app.autolaunch();
            let enabled = launch.is_enabled().map_err(|_| "无法读取启动项")?;
            if enabled {
                launch.disable()
            } else {
                launch.enable()
            }
            .map_err(|_| "无法更改开机启动")?;
        }
        cmd => {
            popup::dismiss(&app, false);
            match cmd {
                Action::Quit => crate::updates::on_quit(&app),
                Action::Toggle => {
                    let visible = app.state::<Surface>().lock().unwrap().visible;
                    if visible {
                        hide_pet(app);
                    } else {
                        pet_action(&app, "show-all");
                    }
                }
                Action::Screen => {
                    if let Some(pet) = app.get_webview_window("pet") {
                        let _ = fit(&app, &pet, true);
                        let _ = show_pet(&app);
                    }
                }
                Action::Menu => pet_action(&app, "menu"),
                Action::Buddy => pet_action(&app, "buddy"),
                Action::Book => pet_action(&app, "book"),
                Action::Recall => pet_action(&app, "recall"),
                Action::Export => pet_action(&app, "export"),
                Action::Import => pet_action(&app, "import"),
                _ => unreachable!(),
            }
            return Ok(None);
        }
    }
    Ok(Some(settings(&app)))
}

pub fn on_event(icon: &tauri::tray::TrayIcon<tauri::Wry>, event: TrayIconEvent) {
    if let TrayIconEvent::Click {
        button,
        position,
        button_state: MouseButtonState::Up,
        ..
    } = event
    {
        let app = icon.app_handle();
        match button {
            MouseButton::Left => {
                popup::dismiss(app, false);
                let pass = app.state::<Surface>().lock().unwrap().pass;
                pet_action(app, if pass { "book" } else { "menu" });
            }
            MouseButton::Right => {
                let _ = app.emit_to("pet", "jimi-command", "dismiss");
                popup::menu(app, position);
            }
            _ => {}
        }
    }
}

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    TrayIconBuilder::with_id("jimi")
        .icon(app.default_window_icon().unwrap().clone())
        .tooltip("小小同桌 · 左键基米，右键管理基米和扣嘚")
        .show_menu_on_left_click(false)
        .show_menu_on_right_click(false)
        .on_tray_icon_event(on_event)
        .build(app)?;
    Ok(())
}
