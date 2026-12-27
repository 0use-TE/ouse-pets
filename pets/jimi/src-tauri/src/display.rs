use crate::surface::Surface;
use serde::{Deserialize, Serialize};
use std::{fs, sync::Mutex};
use tauri::{AppHandle, Manager, WebviewWindow};

#[derive(Deserialize, Serialize)]
#[serde(default)]
pub struct Preferences {
    pub top: bool,
    pub updates: bool,
    monitor: Option<String>,
    // 自主换屏只在本次运行有效，重启仍回到用户手动选择的屏幕。
    #[serde(skip)]
    visiting: Option<String>,
}

impl Default for Preferences {
    fn default() -> Self {
        Self {
            top: true,
            updates: true,
            monitor: None,
            visiting: None,
        }
    }
}

impl Preferences {
    pub fn load(app: &AppHandle) -> Self {
        app.path()
            .app_config_dir()
            .ok()
            .and_then(|p| fs::read(p.join("desktop.json")).ok())
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default()
    }

    pub fn save(&self, app: &AppHandle) {
        if let Ok(dir) = app.path().app_config_dir() {
            let _ = fs::create_dir_all(&dir);
            let _ = fs::write(dir.join("desktop.json"), serde_json::to_vec(self).unwrap());
        }
    }
}

pub type Settings = Mutex<Preferences>;

// 工作区不含任务栏，统一使用物理坐标。拔掉副屏时暂回主屏。
pub fn fit(app: &AppHandle, pet: &WebviewWindow, cycle: bool) -> tauri::Result<()> {
    place(app, pet, cycle, false)
}
pub fn wander(app: &AppHandle, pet: &WebviewWindow) -> tauri::Result<()> {
    place(app, pet, true, true)
}
fn place(app: &AppHandle, pet: &WebviewWindow, cycle: bool, automatic: bool) -> tauri::Result<()> {
    let monitors = app.available_monitors()?;
    if monitors.is_empty() {
        return Ok(());
    }
    let state = app.state::<Settings>();
    let name = {
        let s = state.lock().unwrap();
        s.visiting.as_ref().or(s.monitor.as_ref()).cloned()
    };
    let primary = app.primary_monitor()?;
    let selected = monitors
        .iter()
        .position(|m| name.is_some() && m.name() == name.as_ref())
        .or_else(|| {
            monitors
                .iter()
                .position(|m| Some(m.position()) == primary.as_ref().map(|p| p.position()))
        })
        .unwrap_or(0);
    let monitor = &monitors[(selected + usize::from(cycle)) % monitors.len()];
    if cycle {
        let mut settings = state.lock().unwrap();
        if automatic {
            settings.visiting = monitor.name().cloned();
        } else {
            settings.visiting = None;
            settings.monitor = monitor.name().cloned();
            settings.save(app);
        }
    }
    let area = monitor.work_area();
    if pet.inner_position()? != area.position {
        pet.set_position(area.position)?;
    }
    if pet.inner_size()? != area.size {
        pet.set_size(area.size)?;
    }
    {
        let state = app.state::<Surface>();
        let mut frame = state.lock().unwrap();
        frame.origin = area.position;
        let p = monitor.position();
        let size = monitor.size();
        frame.monitor = [p.x, p.y, p.x + size.width as i32, p.y + size.height as i32];
        frame.screens = monitors.len();
    }
    Ok(())
}
