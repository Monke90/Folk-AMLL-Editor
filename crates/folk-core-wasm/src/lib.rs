//! WebAssembly entry points for `folk-core`. Lyric data crosses the boundary
//! as JSON, which both sides read and write faster than object-by-object.

use wasm_bindgen::prelude::*;

/// Parse lyric file `content` in the format keyed `format` (`lrc`, `lrcA2`,
/// `yrc`, `qrc`, `lyl`, `lys`, `lqe` or `spl`). Returns `Persist` JSON.
#[wasm_bindgen(js_name = parseLyrics)]
pub fn parse_lyrics(format: &str, content: &str) -> Result<String, JsError> {
    folk_core::parse_to_json(format, content).map_err(|e| JsError::new(&e.to_string()))
}

/// Print `Persist` JSON in the format keyed `format`.
#[wasm_bindgen(js_name = stringifyLyrics)]
pub fn stringify_lyrics(format: &str, persist_json: &str) -> Result<String, JsError> {
    folk_core::stringify_json(format, persist_json).map_err(|e| JsError::new(&e.to_string()))
}

/// The format keys this build supports.
#[wasm_bindgen(js_name = supportedFormats)]
pub fn supported_formats() -> Vec<String> {
    folk_core::Format::ALL
        .iter()
        .map(|f| f.key().to_owned())
        .collect()
}
