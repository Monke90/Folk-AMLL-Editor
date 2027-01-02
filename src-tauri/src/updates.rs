//! Silent updates. An update whose release notes start with `[silent]` shows no prompt: the
//! page finds it (src/core/updater) and queues it here, and it is installed when the window
//! closes, without reopening the app afterwards.

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Manager, Runtime, Window};
use tauri_plugin_updater::UpdaterExt;

#[derive(Default)]
pub struct QuietUpdate(AtomicBool);

/// The page found an update marked silent: install it when the window closes
#[tauri::command]
pub fn queue_quiet_update(state: tauri::State<'_, QuietUpdate>) {
    state.0.store(true, Ordering::SeqCst);
}

/// Called when the window is asked to close. Returns true when it took over the close: the
/// window is hidden at once, the update installs, then the app exits.
pub fn on_close_requested<R: Runtime>(window: &Window<R>) -> bool {
    let app = window.app_handle().clone();
    // Only once: a second close while installing just waits for it
    if !app.state::<QuietUpdate>().0.swap(false, Ordering::SeqCst) {
        return false;
    }
    let _ = window.hide();
    tauri::async_runtime::spawn(install_and_exit(app));
    true
}

async fn install_and_exit<R: Runtime>(app: AppHandle<R>) {
    let result = async {
        let updater = app.updater_builder().restart_after_install(false).build()?;
        if let Some(update) = updater.check().await? {
            // On Windows this starts the installer and ends the process itself
            update.download_and_install(|_, _| {}, || {}).await?;
        }
        Ok::<(), tauri_plugin_updater::Error>(())
    }
    .await;
    if let Err(e) = result {
        eprintln!("Silent update failed: {e}");
    }
    app.exit(0);
}
