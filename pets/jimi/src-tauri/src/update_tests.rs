use super::*;
use serde_json::{json, Value};
use std::{fs, path::PathBuf};

const PREVIOUS: &str = "1.0.2";

// 使用正式配置中的公钥和地址。测试版本只影响内存中的模拟应用。
fn app(version: &str) -> tauri::App<tauri::test::MockRuntime> {
    let config: Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
    assert_eq!(config["version"], CURRENT);
    let mut context = tauri::test::mock_context(tauri::test::noop_assets());
    context.package_info_mut().version = version.parse().unwrap();
    context.config_mut().plugins = serde_json::from_value(config["plugins"].clone()).unwrap();
    tauri::test::mock_builder()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .build(context)
        .unwrap()
}

#[test]
fn only_official_stable_assets_for_the_selected_channel() {
    let url = format!("{BASE}/v1.2.3/Ouse-Pets-1.2.3-windows-x64-setup.exe");
    assert!(Package::Installed.accepts("1.2.3", &url));
    assert!(Package::Portable.accepts("1.2.3", &url.replace("setup.exe", "portable.zip")));
    assert!(!Package::Portable.accepts("1.2.3", &url));
    assert!(!Package::Installed.accepts("1.2.4", &url));
    assert!(!Package::Installed.accepts("1.2.3", &url.replace("https:", "http:")));
    assert!(!Package::Installed.accepts("1.2.3", &url.replace("github.com", "example.org")));
    assert!(!Package::Installed.accepts("1.2.3-beta", &url.replace("1.2.3", "1.2.3-beta")));
    assert!(portable_exe(b"not a signed zip").is_err());
}

#[test]
fn auto_opt_out_allows_manual_checks_but_never_duplicates_downloads() {
    let mut state = State::new(true);
    assert!(state.can_check(true));
    for phase in [
        Phase::Checking,
        Phase::Downloading,
        Phase::Ready,
        Phase::Installing,
    ] {
        state.status.phase = phase;
        assert!(!state.can_check(true));
        assert!(!state.can_check(false));
    }
    state.status.phase = Phase::Error;
    assert!(state.can_check(false));
    state.disable();
    assert!(!state.can_check(true));
    assert!(state.can_check(false));
    assert!(state.pending.is_none());
    let prefs: crate::display::Preferences = serde_json::from_str(r#"{"top":false}"#).unwrap();
    assert!(prefs.updates && !prefs.top);
}

#[test]
fn current_and_older_releases_are_ignored() {
    let app = app(CURRENT);
    let updater = app
        .updater_builder()
        .target(Package::Installed.platform())
        .build()
        .unwrap();
    for version in [CURRENT, PREVIOUS, "1.0.0"] {
        let release = json!({"version":version, "platforms":{}});
        assert!(updater.restore_update(release).unwrap().is_none());
    }
}

fn release_path() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join(format!("../release/v{CURRENT}"))
}

fn validate(package: Package, mut update: Update, mut bytes: Vec<u8>) {
    assert_eq!(update.version, CURRENT);
    assert!(package.accepts(&update.version, update.download_url.as_str()));
    update.verify(&bytes).unwrap();
    if matches!(package, Package::Portable) {
        let file = portable_exe(&bytes).unwrap();
        let expected =
            PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("target/release/jimi-pet.exe");
        assert!(fs::read(file.path()).unwrap() == fs::read(expected).unwrap());
    } else {
        assert!(bytes.starts_with(b"MZ"));
    }
    let last = bytes.len() - 1;
    bytes[last] ^= 1;
    assert!(update.verify(&bytes).is_err());
    bytes[last] ^= 1;
    update.version = "0.0.0".to_owned();
    assert!(update.verify(&bytes).is_err());
}

// 本地发布前必须通过，与日常单元测试分开，不访问用户档案也不运行安装器。
#[test]
#[ignore = "requires signed local release artifacts"]
fn verify_local_release() {
    let folder = release_path();
    let manifest: Value =
        serde_json::from_slice(&fs::read(folder.join("latest.json")).unwrap()).unwrap();
    let app = app(PREVIOUS);
    for package in [Package::Installed, Package::Portable] {
        let updater = app
            .updater_builder()
            .target(package.platform())
            .build()
            .unwrap();
        let update = updater.restore_update(manifest.clone()).unwrap().unwrap();
        let file = update
            .download_url
            .path_segments()
            .unwrap()
            .next_back()
            .unwrap();
        let bytes = fs::read(folder.join(file)).unwrap();
        validate(package, update, bytes);
    }
}

#[test]
#[ignore = "downloads the published GitHub release"]
fn verify_github_release() {
    let previous = app(PREVIOUS);
    let current = app(CURRENT);
    tauri::async_runtime::block_on(async {
        for package in [Package::Installed, Package::Portable] {
            let updater = previous
                .updater_builder()
                .target(package.platform())
                .timeout(Duration::from_secs(90))
                .build()
                .unwrap();
            let update = updater.check().await.unwrap().expect("no new version");
            let bytes = update.download(|_, _| {}, || {}).await.unwrap();
            let file = update
                .download_url
                .path_segments()
                .unwrap()
                .next_back()
                .unwrap();
            assert!(bytes == fs::read(release_path().join(file)).unwrap());
            validate(package, update, bytes);
            let same = current
                .updater_builder()
                .target(package.platform())
                .timeout(Duration::from_secs(30))
                .build()
                .unwrap();
            assert!(same.check().await.unwrap().is_none());
        }
    });
}
