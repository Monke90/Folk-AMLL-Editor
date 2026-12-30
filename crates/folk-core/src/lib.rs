//! The core of Folk AMLL Editor: the lyric data model and the lyric file
//! formats, shared by the web build (through WebAssembly) and the desktop app.

pub mod formats;
pub mod model;
pub mod text;
pub mod time;

pub use formats::Format;
pub use model::{LyricLine, LyricSyllable, MetadataMap, Persist};

/// Errors from the JSON entry points.
#[derive(Debug)]
pub enum Error {
    UnknownFormat(String),
    Json(serde_json::Error),
}

impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Error::UnknownFormat(key) => write!(f, "unknown lyric format: {key}"),
            Error::Json(e) => write!(f, "invalid lyric data: {e}"),
        }
    }
}

impl std::error::Error for Error {}

fn format(key: &str) -> Result<Format, Error> {
    Format::from_key(key).ok_or_else(|| Error::UnknownFormat(key.to_owned()))
}

/// Parse a lyric file and return the result as `Persist` JSON.
pub fn parse_to_json(format_key: &str, content: &str) -> Result<String, Error> {
    let data = format(format_key)?.parse(content);
    serde_json::to_string(&data).map_err(Error::Json)
}

/// Print `Persist` JSON in a lyric format.
pub fn stringify_json(format_key: &str, json: &str) -> Result<String, Error> {
    let format = format(format_key)?;
    let data: Persist = serde_json::from_str(json).map_err(Error::Json)?;
    Ok(format.stringify(&data))
}
