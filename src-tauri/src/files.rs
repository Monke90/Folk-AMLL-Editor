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
    write_replacing(&path, bytes)
}

/// Writes `bytes` to a new hidden file next to `path`, then moves it over `path`. The
/// temporary name holds the whole file name plus a unique part, and is only ever created
/// new, so it can't clash with another save or with a file the user made. It is removed if
/// anything fails.
fn write_replacing(path: &std::path::Path, bytes: &[u8]) -> Result<(), String> {
    use std::io::Write;
    let name = path.file_name().ok_or("Not a file")?.to_string_lossy().into_owned();
    let dir = path.parent().ok_or("No folder")?;
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let mut attempt = 0u32;
    let (tmp, mut file) = loop {
        let tmp = dir.join(format!(".{name}.{}-{stamp}-{attempt}.folk-tmp", std::process::id()));
        match std::fs::OpenOptions::new().write(true).create_new(true).open(&tmp) {
            Ok(file) => break (tmp, file),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists && attempt < 16 => attempt += 1,
            Err(e) => return Err(e.to_string()),
        }
    };
    let written = file
        .write_all(bytes)
        .and_then(|_| file.sync_all())
        .map_err(|e| e.to_string());
    drop(file);
    let result = written.and_then(|_| std::fs::rename(&tmp, path).map_err(|e| e.to_string()));
    if result.is_err() {
        let _ = std::fs::remove_file(&tmp);
    }
    result
}

#[cfg(test)]
mod tests {
    use super::write_replacing;

    fn scratch(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("folk-files-test-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn leaves_neighbours_alone() {
        let dir = scratch("neighbours");
        // Files the old temporary name would have used or clashed with
        std::fs::write(dir.join("song.folk-tmp"), b"mine").unwrap();
        std::fs::write(dir.join("song.lrc"), b"lrc").unwrap();
        write_replacing(&dir.join("song.ttml"), b"ttml").unwrap();
        write_replacing(&dir.join("song.lrc"), b"lrc 2").unwrap();
        assert_eq!(std::fs::read(dir.join("song.folk-tmp")).unwrap(), b"mine");
        assert_eq!(std::fs::read(dir.join("song.ttml")).unwrap(), b"ttml");
        assert_eq!(std::fs::read(dir.join("song.lrc")).unwrap(), b"lrc 2");
        let mut names: Vec<_> = std::fs::read_dir(&dir)
            .unwrap()
            .map(|e| e.unwrap().file_name().into_string().unwrap())
            .collect();
        names.sort();
        assert_eq!(names, ["song.folk-tmp", "song.lrc", "song.ttml"]);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn cleans_up_when_the_move_fails() {
        let dir = scratch("cleanup");
        // A folder where the file should go makes the final move fail
        std::fs::create_dir_all(dir.join("taken.ttml").join("inside")).unwrap();
        assert!(write_replacing(&dir.join("taken.ttml"), b"x").is_err());
        let left: Vec<_> = std::fs::read_dir(&dir)
            .unwrap()
            .map(|e| e.unwrap().file_name().into_string().unwrap())
            .collect();
        assert_eq!(left, ["taken.ttml"]);
        let _ = std::fs::remove_dir_all(&dir);
    }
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
