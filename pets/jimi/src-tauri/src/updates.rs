//! 下载和验签在原生端进行。网页只能查询状态、切换偏好或应用已验证的更新。
use crate::display::Settings;
use semver::Version;
use serde::{Deserialize, Serialize};
use std::{
    io::{self, Cursor, Read},
    sync::Mutex,
    time::Duration,
};
use tauri::{
    utils::{config::BundleType, platform::bundle_type},
    AppHandle, Emitter, Manager, WebviewWindow,
};
use tauri_plugin_updater::{Update, UpdaterExt};

#[cfg(test)]
#[path = "update_tests.rs"]
mod tests;

const CURRENT: &str = env!("CARGO_PKG_VERSION");
const BASE: &str = "https://github.com/0use-TE/ouse-pets/releases/download";
const INTERVAL: Duration = Duration::from_secs(12 * 3600);

#[derive(Clone, Copy)]
enum Package {
    Installed,
    Portable,
}

impl Package {
    fn current() -> Self {
        if matches!(bundle_type(), Some(BundleType::Nsis)) {
            Self::Installed
        } else {
            Self::Portable
        }
    }

    fn platform(self) -> &'static str {
        match self {
            Self::Installed => "windows-x86_64",
            Self::Portable => "windows-x86_64-portable",
        }
    }

    fn accepts(self, version: &str, url: &str) -> bool {
        let Ok(v) = Version::parse(version) else {
            return false;
        };
        let suffix = match self {
            Self::Installed => "setup.exe",
            Self::Portable => "portable.zip",
        };
        v.pre.is_empty()
            && v.build.is_empty()
            && url == format!("{BASE}/v{v}/Ouse-Pets-{v}-windows-x64-{suffix}")
    }
}

#[derive(Clone, Copy, Serialize, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Phase {
    Idle,
    Checking,
    Latest,
    Downloading,
    Ready,
    Installing,
    Error,
}

#[derive(Clone, Serialize)]
pub struct Status {
    current: &'static str,
    enabled: bool,
    phase: Phase,
    next: Option<String>,
    progress: Option<u8>,
    error: Option<&'static str>,
}

struct Pending {
    update: Update,
    bytes: Vec<u8>,
    package: Package,
}

struct State {
    status: Status,
    pending: Option<Pending>,
    task: Option<tauri::async_runtime::JoinHandle<()>>,
    generation: u64,
}

type Service = Mutex<State>;

impl State {
    fn new(enabled: bool) -> Self {
        Self {
            status: Status {
                current: CURRENT,
                enabled,
                phase: Phase::Idle,
                next: None,
                progress: None,
                error: None,
            },
            pending: None,
            task: None,
            generation: 0,
        }
    }

    fn notify(&self, app: &AppHandle) {
        let _ = app.emit_to("pet", "update-status", &self.status);
    }

    fn can_check(&self, automatic: bool) -> bool {
        (!automatic || self.status.enabled)
            && matches!(
                self.status.phase,
                Phase::Idle | Phase::Latest | Phase::Error
            )
    }

    fn disable(&mut self) {
        self.generation += 1;
        if let Some(task) = self.task.take() {
            task.abort();
        }
        self.pending = None;
        self.status = State::new(false).status;
    }
}

pub fn setup(app: &AppHandle, enabled: bool) {
    app.manage(Service::new(State::new(enabled)));
    if cfg!(any(debug_assertions, feature = "smoke")) {
        return;
    }
    let handle = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(15)).await;
        loop {
            check(&handle, true);
            tokio::time::sleep(INTERVAL).await;
        }
    });
}

fn check(app: &AppHandle, automatic: bool) {
    let service = app.state::<Service>();
    let mut state = service.lock().unwrap();
    if !state.can_check(automatic) {
        return;
    }
    state.generation += 1;
    let generation = state.generation;
    state.status.phase = Phase::Checking;
    state.status.error = None;
    state.status.next = None;
    state.status.progress = None;
    state.notify(app);
    let handle = app.clone();
    state.task = Some(tauri::async_runtime::spawn(async move {
        let result = download(&handle, generation).await;
        let service = handle.state::<Service>();
        let mut state = service.lock().unwrap();
        if state.generation != generation {
            return;
        }
        state.task = None;
        state.status.progress = None;
        state.status.phase = match result {
            Ok(None) => Phase::Latest,
            Ok(Some(pending)) => {
                state.pending = Some(pending);
                Phase::Ready
            }
            Err(msg) => {
                state.status.error = Some(msg);
                Phase::Error
            }
        };
        state.notify(&handle);
    }));
}

async fn download(app: &AppHandle, generation: u64) -> Result<Option<Pending>, &'static str> {
    // 隔离的原生测试只检查设置交互。真实下载由发布验证测试单独执行。
    if cfg!(feature = "smoke") {
        return Ok(None);
    }
    if !cfg!(target_arch = "x86_64") {
        return Err("暂不支持此架构");
    }
    let package = Package::current();
    let updater = app
        .updater_builder()
        .target(package.platform())
        .timeout(Duration::from_secs(25))
        .build()
        .map_err(|_| "更新配置有误")?;
    let Some(mut update) = updater.check().await.map_err(|_| "无法检查更新")? else {
        return Ok(None);
    };
    if !package.accepts(&update.version, update.download_url.as_str()) {
        return Err("更新地址有误");
    }
    {
        let service = app.state::<Service>();
        let mut state = service.lock().unwrap();
        if generation != state.generation {
            return Ok(None);
        }
        state.status.next = Some(update.version.clone());
        state.status.phase = Phase::Downloading;
        state.notify(app);
    }
    let mut received = 0u64;
    let mut percent = 0;
    update.timeout = Some(Duration::from_secs(180));
    let bytes = update
        .download(
            |len, total| {
                received += len as u64;
                if let Some(total) = total.filter(|n| *n > 0) {
                    let now = (received * 100 / total).min(99) as u8;
                    if now == percent {
                        return;
                    }
                    percent = now;
                    let service = app.state::<Service>();
                    let mut state = service.lock().unwrap();
                    if generation == state.generation {
                        state.status.progress = Some(now);
                        state.notify(app);
                    }
                }
            },
            || {},
        )
        .await
        .map_err(|err| {
            use tauri_plugin_updater::Error;
            match err {
                Error::Network(_) | Error::Reqwest(_) => "下载失败",
                _ => "更新校验失败",
            }
        })?;
    Ok(Some(Pending {
        update,
        bytes,
        package,
    }))
}

// 便携版只从已验签的 ZIP 读取预定文件。保留用户当前的目录和文件名。
fn portable_exe(bytes: &[u8]) -> io::Result<tempfile::NamedTempFile> {
    let mut zip = zip::ZipArchive::new(Cursor::new(bytes))?;
    let exe = zip.by_name("小小同桌.exe")?;
    let length = exe.size();
    if !(1..=64 * 1024 * 1024).contains(&length) {
        return Err(io::Error::other("便携程序大小异常"));
    }
    let mut temp = tempfile::Builder::new().suffix(".exe").tempfile()?;
    if io::copy(&mut exe.take(length + 1), &mut temp)? != length {
        return Err(io::Error::other("便携程序不完整"));
    }
    temp.as_file().sync_all()?;
    Ok(temp)
}

fn apply(app: &AppHandle, pending: Pending, restart: bool) -> Result<(), &'static str> {
    let Pending {
        update,
        bytes,
        package,
    } = pending;
    match package {
        Package::Installed => {
            // Tauri 在安装前再次验签。只有显式点击「重启更新」才重新打开桌宠。
            update
                .restart_after_install(restart)
                .install(bytes)
                .map_err(|_| "安装失败")
        }
        Package::Portable => {
            update.verify(&bytes).map_err(|_| "更新校验失败")?;
            let file = portable_exe(&bytes).map_err(|_| "解压失败")?;
            self_replace::self_replace(file.path()).map_err(|_| "无法替换便携程序")?;
            drop(file);
            if restart {
                app.restart();
            } else {
                app.exit(0);
            }
            Ok(())
        }
    }
}

fn install(app: &AppHandle, restart: bool) {
    let service = app.state::<Service>();
    let mut state = service.lock().unwrap();
    if state.status.phase == Phase::Installing {
        return;
    }
    if !restart && (!state.status.enabled || state.pending.is_none()) {
        drop(state);
        app.exit(0);
        return;
    }
    let Some(pending) = state.pending.take() else {
        return;
    };
    state.status.phase = Phase::Installing;
    state.notify(app);
    drop(state);
    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        if let Err(msg) = apply(&app, pending, restart) {
            let service = app.state::<Service>();
            let mut state = service.lock().unwrap();
            state.status.phase = Phase::Error;
            state.status.error = Some(msg);
            state.notify(&app);
            drop(state);
            if !restart {
                app.exit(0);
            }
        }
    });
}

pub fn on_quit(app: &AppHandle) {
    install(app, false);
}

pub fn ready_on_quit(app: &AppHandle) -> bool {
    let service = app.state::<Service>();
    let state = service.lock().unwrap();
    state.status.enabled && state.pending.is_some()
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Action {
    Status,
    Check,
    Enable,
    Disable,
    Install,
}

#[tauri::command]
pub fn manage_updates(
    app: AppHandle,
    window: WebviewWindow,
    action: Action,
) -> Result<Status, &'static str> {
    if window.label() != "pet" {
        return Err("窗口错误");
    }
    let service = app.state::<Service>();
    match action {
        Action::Status => (),
        Action::Check => check(&app, false),
        Action::Install => install(&app, true),
        Action::Enable | Action::Disable => {
            let enabled = matches!(action, Action::Enable);
            let mut state = service.lock().unwrap();
            if state.status.phase == Phase::Installing {
                return Err("正在更新");
            }
            {
                let settings = app.state::<Settings>();
                let mut prefs = settings.lock().unwrap();
                prefs.updates = enabled;
                prefs.save(&app);
            }
            if enabled {
                state.status.enabled = true;
            } else {
                state.disable();
            }
            state.notify(&app);
            drop(state);
            if enabled {
                check(&app, true);
            }
        }
    }
    let status = service.lock().unwrap().status.clone();
    Ok(status)
}
