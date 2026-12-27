//! 只取前台窗口的外框，不读取标题、进程名、画面或其他应用内容。
use crate::surface::{Region, Surface};
use serde::Serialize;
use tauri::{AppHandle, Manager, State, WebviewWindow};
use windows_sys::Win32::{
    Foundation::RECT,
    Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS},
    UI::WindowsAndMessaging::{
        GetClassNameW, GetDesktopWindow, GetForegroundWindow, GetShellWindow, GetWindowLongW,
        GetWindowRect, GetWindowThreadProcessId, IsIconic, IsWindowVisible, IsZoomed, GWL_STYLE,
        WS_CAPTION,
    },
};

#[derive(Clone, Copy, Default)]
pub struct Options {
    pub fullscreen: bool,
    pub edges: bool,
    pub avoid: bool,
    pub travel: bool,
}

#[derive(Clone, Serialize, PartialEq, Eq, Default, Debug)]
pub struct View {
    pub quiet: bool,
    pub screens: usize,
    pub edges: Vec<[i32; 3]>,
}

#[tauri::command]
pub fn activity_preferences(
    window: WebviewWindow,
    state: State<'_, Surface>,
    fullscreen: bool,
    edges: bool,
    avoid: bool,
    travel: bool,
) {
    if window.label() == "pet" {
        let mut frame = state.lock().unwrap();
        frame.options = Options {
            fullscreen,
            edges,
            avoid,
            travel,
        };
        // WebView 重新载入后需要完整的新快照。
        frame.refresh = true;
    }
}

#[tauri::command]
pub async fn wander_screen(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    if window.label() != "pet" {
        return Ok(());
    }
    {
        let surface = app.state::<Surface>();
        let frame = surface.lock().unwrap();
        if !frame.visible || !frame.options.travel || frame.quiet || frame.screens < 2 {
            return Ok(());
        }
    }
    crate::display::wander(&app, &window).map_err(|e| e.to_string())
}

fn foreground() -> Option<(Region, bool)> {
    unsafe {
        let win = GetForegroundWindow();
        if win.is_null()
            || win == GetDesktopWindow()
            || win == GetShellWindow()
            || IsWindowVisible(win) == 0
            || IsIconic(win) != 0
        {
            return None;
        }
        let mut pid = 0;
        if GetWindowThreadProcessId(win, &mut pid) == 0 || pid == std::process::id() {
            return None;
        }
        let mut class = [0u16; 64];
        let length = GetClassNameW(win, class.as_mut_ptr(), class.len() as i32);
        let class = String::from_utf16_lossy(&class[..length.max(0) as usize]);
        if matches!(
            class.as_str(),
            "WorkerW" | "Progman" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd"
        ) {
            return None;
        }
        // DWM 给出可见边界，避免把窗口外不可见的缩放边框当作落脚点。
        let mut rect = RECT::default();
        if DwmGetWindowAttribute(
            win,
            DWMWA_EXTENDED_FRAME_BOUNDS as u32,
            std::ptr::addr_of_mut!(rect).cast(),
            std::mem::size_of::<RECT>() as u32,
        ) < 0
            && GetWindowRect(win, &mut rect) == 0
        {
            return None;
        }
        let standard_max =
            IsZoomed(win) != 0 && GetWindowLongW(win, GWL_STYLE) as u32 & WS_CAPTION != 0;
        Some(([rect.left, rect.top, rect.right, rect.bottom], standard_max))
    }
}

fn view(
    monitor: Region,
    origin: [i32; 2],
    screens: usize,
    opts: Options,
    front: Option<(Region, bool)>,
) -> View {
    let mut result = View {
        screens,
        ..View::default()
    };
    let [l, t, r, b] = monitor;
    let Some(([x, y, right, bottom], zoom)) = front else {
        return result;
    };
    if l >= r || t >= b || x >= r || right <= l || y >= b || bottom <= t {
        return result;
    }
    if !zoom && x <= l + 1 && y <= t + 1 && right >= r - 1 && bottom >= b - 1 {
        result.quiet = opts.fullscreen;
    } else if opts.edges && !zoom && y > origin[1] && right - x >= 120 && bottom - y >= 60 {
        result.edges.push([
            x.max(l) - origin[0],
            right.min(r) - origin[0],
            y - origin[1],
        ]);
    }
    result
}

pub fn sample(state: &Surface) -> Option<View> {
    let (monitor, origin, screens, opts, visible) = {
        let f = state.lock().unwrap();
        (
            f.monitor,
            [f.origin.x, f.origin.y],
            f.screens,
            f.options,
            f.visible,
        )
    };
    let front = if visible && (opts.fullscreen || opts.edges) && !cfg!(feature = "smoke") {
        foreground()
    } else {
        None
    };
    let result = view(monitor, origin, screens, opts, front);
    let mut f = state.lock().unwrap();
    f.quiet = result.quiet;
    if f.refresh || f.last_view.as_ref() != Some(&result) {
        f.refresh = false;
        f.last_view = Some(result.clone());
        return Some(result);
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    fn opts() -> Options {
        Options {
            fullscreen: true,
            edges: true,
            ..Options::default()
        }
    }

    #[test]
    fn fullscreen_is_local_and_maximized_windows_leave_the_pets_visible() {
        let screen = [0, 0, 1920, 1080];
        let see = |rect, zoom| view(screen, [0, 0], 2, opts(), Some((rect, zoom)));
        assert!(see(screen, false).quiet);
        assert!(!see(screen, true).quiet);
        assert!(!see([0, 0, 1920, 1032], false).quiet);
        assert!(!see([-1920, 0, 0, 1080], false).quiet);
        assert!(!view(screen, [0, 0], 2, opts(), None).quiet);
        assert!(!view(screen, [0, 0], 1, Options::default(), Some((screen, false))).quiet);
    }

    #[test]
    fn ledges_are_relative_to_the_work_area_even_on_the_left_monitor() {
        let screen = [-1920, -135, 0, 945];
        let front = Some(([-1520, 30, 20, 725], false));
        assert_eq!(
            view(screen, [-1920, -95], 2, opts(), front).edges,
            vec![[400, 1920, 125]]
        );
        assert!(view(screen, [-1920, -95], 2, Options::default(), front)
            .edges
            .is_empty());
        assert!(view(
            screen,
            [-1920, -95],
            2,
            opts(),
            Some(([0, 0, 600, 900], false))
        )
        .edges
        .is_empty());
    }
}
