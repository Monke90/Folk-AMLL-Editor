//! Opening and saving lyric files in the desktop app.
//!
//! The page picks files through native dialogs and reads and writes them here, so the
//! web view never shows its "let this site edit the file" prompt. Only files the person
//! picked in a dialog or dropped on the window can be read or written.

use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Emitter, Runtime, State};
use tauri_plugin_dialog::DialogExt;

#[derive(Default)]
pub struct FileState {
    allowed: Mutex<HashSet<PathBuf>>,
}

impl FileState {
    pub fn allow(&self, path: &Path) {
        if let Ok(mut set) = self.allowed.lock() {
            set.insert(path.to_path_buf());
        }
    }
    fn check(&self, path: &Path) -> Result<(), String> {
        let ok = self.allowed.lock().map(|s| s.contains(path)).unwrap_or(false);
        if ok {
            Ok(())
        } else {
            Err("This file was not picked in a dialog".into())
        }
    }
}

#[derive(Deserialize)]
pub struct Filter {
    name: String,
    extensions: Vec<String>,
}

#[derive(Serialize, Clone)]
pub struct PickedFile {
    path: String,
    name: String,
}

fn picked(path: PathBuf) -> PickedFile {
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    PickedFile {
        path: path.to_string_lossy().into_owned(),
        name,
    }
}

fn clean_ext(e: &str) -> String {
    e.trim_start_matches('.').to_string()
}

/// Shows the Open dialog. Returns nothing when the person cancels.
#[tauri::command]
pub async fn file_pick_open<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, FileState>,
    filters: Vec<Filter>,
) -> Result<Option<PickedFile>, String> {
    let mut dialog = app.dialog().file();
    for f in &filters {
        let exts: Vec<String> = f.extensions.iter().map(|e| clean_ext(e)).collect();
        let refs: Vec<&str> = exts.iter().map(String::as_str).collect();
        dialog = dialog.add_filter(&f.name, &refs);
    }
    let Some(file) = dialog.blocking_pick_file() else {
        return Ok(None);
    };
    let path = file.into_path().map_err(|e| e.to_string())?;
    state.allow(&path);
    Ok(Some(picked(path)))
}

/// Shows the Save dialog. Returns nothing when the person cancels.
#[tauri::command]
pub async fn file_pick_save<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, FileState>,
    filters: Vec<Filter>,
    suggested_name: String,
) -> Result<Option<PickedFile>, String> {
    let mut dialog = app.dialog().file().set_file_name(&suggested_name);
    for f in &filters {
        let exts: Vec<String> = f.extensions.iter().map(|e| clean_ext(e)).collect();
        let refs: Vec<&str> = exts.iter().map(String::as_str).collect();
        dialog = dialog.add_filter(&f.name, &refs);
    }
    let Some(file) = dialog.blocking_save_file() else {
        return Ok(None);
    };
    let path = file.into_path().map_err(|e| e.to_string())?;
    state.allow(&path);
    Ok(Some(picked(path)))
}

/// Reads a picked file and sends its bytes back as they are.
#[tauri::command]
pub async fn file_read(state: State<'_, FileState>, path: String) -> Result<Response, String> {
    let path = PathBuf::from(path);
    state.check(&path)?;
    let bytes = std::fs::read(&path).map_err(|e| e.to_string())?;
    Ok(Response::new(bytes))
}

/// Writes the request body to a picked file. The path comes in the `x-folk-path` header,
/// percent-encoded. The file is written next to itself first and then moved into place,
/// so a crash never leaves half a file.
#[tauri::command]
pub async fn file_write(state: State<'_, FileState>, request: Request<'_>) -> Result<(), String> {
    let raw = request
        .headers()
        .get("x-folk-path")
        .and_then(|v| v.to_str().ok())
        .ok_or("No path given")?;
    let path = PathBuf::from(percent_decode(raw)?);
    state.check(&path)?;
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("Expected the file's bytes".into());
    };
    let tmp = path.with_extension("folk-tmp");
    std::fs::write(&tmp, bytes).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &path).map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        e.to_string()
    })
}

fn percent_decode(s: &str) -> Result<String, String> {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).map_err(|e| e.to_string())?;
            out.push(u8::from_str_radix(hex, 16).map_err(|e| e.to_string())?);
            i += 3;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8(out).map_err(|e| e.to_string())
}

/// Files dropped on the window: they may be read and written, and the page is told.
pub fn on_drop<R: Runtime>(app: &AppHandle<R>, state: &FileState, paths: &[PathBuf]) {
    let files: Vec<PickedFile> = paths
        .iter()
        .filter(|p| p.is_file())
        .map(|p| {
            state.allow(p);
            picked(p.clone())
        })
        .collect();
    if !files.is_empty() {
        let _ = app.emit("folk-file-drop", files);
    }
}
