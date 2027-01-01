//! Discord sign-in for the desktop app. The app has no web address for Discord to send the
//! user back to, so Discord's page opens in a window of its own here, with the website's
//! callback address as the way back. When that window is about to load the callback, the
//! token is read from the address and handed to the page as a "folk-discord-auth" event;
//! the callback page itself never loads. The window gets no access to the app (the
//! capabilities only cover "main").
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
};
use tauri::{AppHandle, Emitter, Manager, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent};

const LABEL: &str = "discord-auth";
const CALLBACK: &str = "https://folk-amll-tool.xyz/discord-callback.html";

#[derive(Clone, serde::Serialize)]
struct AuthResult {
    state: Option<String>,
    access_token: Option<String>,
    expires_in: Option<String>,
    error: Option<String>,
}

fn read(url: &Url) -> AuthResult {
    // The token comes after the #, errors in the query
    let mut pairs: Vec<(String, String)> = url.query_pairs().into_owned().collect();
    if let Some(fragment) = url.fragment() {
        pairs.extend(url::form_urlencoded::parse(fragment.as_bytes()).into_owned());
    }
    let get = |k: &str| pairs.iter().find(|(key, _)| key == k).map(|(_, v)| v.clone());
    AuthResult {
        state: get("state"),
        access_token: get("access_token"),
        expires_in: get("expires_in"),
        error: get("error"),
    }
}

/// Opens Discord's sign-in; the answer comes back as the "folk-discord-auth" event.
#[tauri::command]
pub fn discord_sign_in(app: AppHandle, url: String) -> Result<(), String> {
    let target = Url::parse(&url).map_err(|e| e.to_string())?;
    if target.scheme() != "https" || target.host_str() != Some("discord.com") {
        return Err("not a Discord address".into());
    }
    if let Some(old) = app.get_webview_window(LABEL) {
        let _ = old.close();
    }
    // The attempt's own ID: a window closed because a newer attempt replaced it says which
    // attempt it was, so the page doesn't take it as the newer one being cancelled
    let attempt = target
        .query_pairs()
        .find(|(k, _)| k == "state")
        .map(|(_, v)| v.into_owned());
    let done = Arc::new(AtomicBool::new(false));
    let nav_app = app.clone();
    let nav_done = done.clone();
    let window = WebviewWindowBuilder::new(&app, LABEL, WebviewUrl::External(target))
        .title("Sign in with Discord")
        .inner_size(520.0, 780.0)
        .resizable(true)
        .center()
        .on_navigation(move |next| {
            if !next.as_str().starts_with(CALLBACK) {
                return true;
            }
            if !nav_done.swap(true, Ordering::SeqCst) {
                let _ = nav_app.emit_to("main", "folk-discord-auth", read(next));
            }
            // Closing from inside this callback can stall the webview; do it next
            let closer = nav_app.clone();
            std::thread::spawn(move || {
                if let Some(w) = closer.get_webview_window(LABEL) {
                    let _ = w.close();
                }
                if let Some(main) = closer.get_webview_window("main") {
                    let _ = main.set_focus();
                }
            });
            false
        })
        .build()
        .map_err(|e| e.to_string())?;
    let close_app = app.clone();
    window.on_window_event(move |event| {
        if matches!(event, WindowEvent::Destroyed) && !done.swap(true, Ordering::SeqCst) {
            let _ = close_app.emit_to(
                "main",
                "folk-discord-auth",
                AuthResult {
                    state: attempt.clone(),
                    access_token: None,
                    expires_in: None,
                    error: Some("access_denied".into()),
                },
            );
        }
    });
    Ok(())
}
