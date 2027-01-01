//! Discord Rich Presence for the desktop app. Talks to the locally running Discord client.

use discord_rich_presence::{activity, DiscordIpc, DiscordIpcClient};
use std::sync::Mutex;
use std::time::{Duration, Instant};

/// The Discord application ID of "Folk AMLL Tool".
/// Create an application with that name at https://discord.com/developers/applications and
/// paste its "Application ID" here (or set FOLK_DISCORD_CLIENT_ID when building).
const DISCORD_CLIENT_ID: &str = match option_env!("FOLK_DISCORD_CLIENT_ID") {
    Some(id) => id,
    None => "1561459642838552766",
};
const RETRY_DELAY: Duration = Duration::from_secs(15);

/// What to show, built by the page (src/core/discord/activity.ts), which holds the settings.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscordActivityPayload {
    details: Option<String>,
    state: Option<String>,
    /// "playing", "listening", "watching" or "competing"
    activity_type: Option<String>,
    /// What the member list shows after the verb: "name", "details" or "state"
    status_display: Option<String>,
    large_image: Option<String>,
    large_text: Option<String>,
    small_image: Option<String>,
    small_text: Option<String>,
    #[serde(default)]
    buttons: Vec<DiscordButton>,
    start_timestamp: Option<i64>,
    end_timestamp: Option<i64>,
}

#[derive(serde::Deserialize)]
pub struct DiscordButton {
    label: String,
    url: String,
}

/// Discord wants 2 to 128 characters; shorter text is padded, longer text is cut
fn fit(text: &str) -> Option<String> {
    let text = text.trim();
    if text.is_empty() {
        return None;
    }
    let mut out: String = text.chars().take(128).collect();
    while out.chars().count() < 2 {
        out.push(' ');
    }
    Some(out)
}

/// Images: an asset name from the Discord application, or an https address
fn image(value: &Option<String>) -> Option<String> {
    let v = value.as_deref()?.trim();
    let ok = !v.is_empty()
        && v.len() <= 256
        && (v.starts_with("https://") || v.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-'));
    ok.then(|| v.to_string())
}

#[derive(Default)]
pub struct DiscordConnection {
    client: Option<DiscordIpcClient>,
    retry_after: Option<Instant>,
}

#[derive(Default)]
pub struct DiscordState(Mutex<DiscordConnection>);

fn configured() -> bool {
    !DISCORD_CLIENT_ID.starts_with("REPLACE_WITH")
}

fn connect() -> Result<DiscordIpcClient, String> {
    let mut client = DiscordIpcClient::new(DISCORD_CLIENT_ID);
    client.connect().map_err(|e| e.to_string())?;
    Ok(client)
}

#[tauri::command]
pub fn set_discord_activity(
    payload: DiscordActivityPayload,
    discord: tauri::State<'_, DiscordState>,
) -> Result<(), String> {
    if !configured() {
        return Err("No Discord application ID is set in this build".into());
    }
    let mut connection = discord.0.lock().map_err(|e| e.to_string())?;
    if connection.client.is_none() {
        if connection.retry_after.is_some_and(|t| t > Instant::now()) {
            return Ok(());
        }
        match connect() {
            Ok(client) => {
                connection.client = Some(client);
                connection.retry_after = None;
            }
            Err(_) => {
                // Discord is not running; try again later
                connection.retry_after = Some(Instant::now() + RETRY_DELAY);
                return Ok(());
            }
        }
    }

    let kind = match payload.activity_type.as_deref() {
        Some("playing") => activity::ActivityType::Playing,
        Some("watching") => activity::ActivityType::Watching,
        Some("competing") => activity::ActivityType::Competing,
        _ => activity::ActivityType::Listening,
    };
    let display = match payload.status_display.as_deref() {
        Some("name") => activity::StatusDisplayType::Name,
        Some("state") => activity::StatusDisplayType::State,
        _ => activity::StatusDisplayType::Details,
    };
    let details = payload.details.as_deref().and_then(fit);
    let state = payload.state.as_deref().and_then(fit);
    let large_image = image(&payload.large_image);
    let small_image = image(&payload.small_image);
    let large_text = payload.large_text.as_deref().and_then(fit);
    let small_text = payload.small_text.as_deref().and_then(fit);
    // At most two buttons, with short labels and https links
    let buttons: Vec<(String, String)> = payload
        .buttons
        .iter()
        .filter(|b| b.url.starts_with("https://") && b.url.len() <= 512)
        .filter_map(|b| {
            let label: String = b.label.trim().chars().take(32).collect();
            (!label.is_empty()).then(|| (label, b.url.clone()))
        })
        .take(2)
        .collect();

    let mut rich_presence = activity::Activity::new()
        .activity_type(kind)
        .status_display_type(display);
    if let Some(d) = details.as_deref() {
        rich_presence = rich_presence.details(d);
    }
    if let Some(s) = state.as_deref() {
        rich_presence = rich_presence.state(s);
    }
    if large_image.is_some() || small_image.is_some() {
        let mut assets = activity::Assets::new();
        if let Some(i) = large_image.as_deref() {
            assets = assets.large_image(i);
            if let Some(t) = large_text.as_deref() {
                assets = assets.large_text(t);
            }
        }
        if let Some(i) = small_image.as_deref() {
            assets = assets.small_image(i);
            if let Some(t) = small_text.as_deref() {
                assets = assets.small_text(t);
            }
        }
        rich_presence = rich_presence.assets(assets);
    }
    if !buttons.is_empty() {
        rich_presence = rich_presence.buttons(
            buttons
                .iter()
                .map(|(l, u)| activity::Button::new(l.as_str(), u.as_str()))
                .collect(),
        );
    }
    if let Some(start) = payload.start_timestamp {
        let mut timestamps = activity::Timestamps::new().start(start);
        if let Some(end) = payload.end_timestamp {
            timestamps = timestamps.end(end);
        }
        rich_presence = rich_presence.timestamps(timestamps);
    }

    let result = connection
        .client
        .as_mut()
        .expect("Discord client was just connected")
        .set_activity(rich_presence)
        .map_err(|e| e.to_string());
    if result.is_err() {
        connection.client = None;
        connection.retry_after = Some(Instant::now() + RETRY_DELAY);
    }
    result
}

#[tauri::command]
pub fn clear_discord_activity(discord: tauri::State<'_, DiscordState>) -> Result<(), String> {
    let mut connection = discord.0.lock().map_err(|e| e.to_string())?;
    if let Some(client) = connection.client.as_mut() {
        let result = client.clear_activity().map_err(|e| e.to_string());
        if result.is_err() {
            connection.client = None;
        }
        return result;
    }
    Ok(())
}
