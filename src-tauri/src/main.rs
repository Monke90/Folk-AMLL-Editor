// Hides the extra console window on Windows release builds
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod discord;
mod auth;
mod files;
mod performance;
mod updates;

use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

/// The webview ignores `window.open` and `target="_blank"` links, so send external
/// http(s) links to the user's default browser instead.
const OPEN_EXTERNAL_LINKS: &str = r#"
(function () {
  const openExternal = (url) => {
    try {
      window.__TAURI_INTERNALS__.invoke('plugin:opener|open_url', { url: url });
    } catch (e) {
      console.error('Could not open link', e);
    }
  };
  const external = (href) => {
    try {
      const u = new URL(href, location.href);
      return /^https?:$/.test(u.protocol) && u.origin !== location.origin ? u.href : null;
    } catch (_) {
      return null;
    }
  };
  window.open = function (url) {
    const target = url && external(String(url));
    if (target) openExternal(target);
    return null;
  };
  document.addEventListener(
    'click',
    (event) => {
      const a = event.target && event.target.closest && event.target.closest('a[href]');
      const target = a && external(a.href);
      if (target) {
        event.preventDefault();
        openExternal(target);
      }
    },
    true
  );
})();
"#;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        // Updates: checked and installed from the page (src/core/updater), then restarted
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(discord::DiscordState::default())
        .manage(files::FileState::default())
        .manage(updates::QuietUpdate::default())
        .invoke_handler(tauri::generate_handler![
            auth::discord_sign_in,
            discord::set_discord_activity,
            discord::clear_discord_activity,
            performance::set_high_performance,
            files::file_pick_open,
            files::file_pick_save,
            files::file_read,
            files::file_write,
            updates::queue_quiet_update
        ])
        // Files dropped on the window open in the editor (src/core/file/backends/desktop.ts)
        .on_window_event(|window, event| match event {
            tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) => {
                let app = window.app_handle();
                files::on_drop(app, &app.state::<files::FileState>(), paths);
            }
            // A silent update waiting to be installed goes in when the window closes
            tauri::WindowEvent::CloseRequested { api, .. } => {
                if updates::on_close_requested(window) {
                    api.prevent_close();
                }
            }
            _ => {}
        })
        .setup(|app| {
            let builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("Folk AMLL Editor")
                .inner_size(1400.0, 900.0)
                .min_inner_size(900.0, 600.0)
                // The editor draws its own title bar and window buttons
                .decorations(false)
                .initialization_script(OPEN_EXTERNAL_LINKS);
            // On Windows the native file-drop handler turns off the page's own drag and
            // drop, which moving syllables and lines needs. Files dropped there go through
            // the page instead (src/core/file/backends/desktop.ts).
            #[cfg(target_os = "windows")]
            let builder = builder.disable_drag_drop_handler();
            let builder = performance::apply(app.handle(), builder);
            builder.build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Folk AMLL Editor");
}
