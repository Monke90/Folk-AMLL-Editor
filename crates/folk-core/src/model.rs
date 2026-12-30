//! The lyric data model, matching `Persist`, `LyricLine` and `LyricSyllable`
//! in `src/core/types` field for field (camelCase on the wire).

use indexmap::IndexMap;
use serde::{Deserialize, Serialize};

/// Metadata keys in insertion order, each with one or more values.
pub type MetadataMap = IndexMap<String, Vec<String>>;

/// A whole lyric document.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Persist {
    pub metadata: MetadataMap,
    pub lines: Vec<LyricLine>,
}

/// One lyric line.
///
/// `id` is left empty by the parsers: the editor assigns ids when it adopts
/// the lines into its store.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct LyricLine {
    pub id: String,
    pub translation: String,
    pub romanization: String,
    pub background: bool,
    pub duet: bool,
    /// Not always the first syllable's start time.
    pub start_time: f64,
    /// Not always the last syllable's end time.
    pub end_time: f64,
    pub syllables: Vec<LyricSyllable>,
    pub ignore_in_timing: bool,
    pub bookmarked: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub comment: Option<String>,
    /// Extend the end time to the next line's start time.
    pub connect_next: bool,
}

/// One syllable (word or part of a word) of a line.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct LyricSyllable {
    pub id: String,
    pub start_time: f64,
    pub end_time: f64,
    pub text: String,
    pub romanization: String,
    /// Placeholder beats, used for timing multi-mora Japanese kanji.
    pub placeholding_beat: f64,
    #[serde(rename = "currentplaceholdingBeat")]
    pub current_placeholding_beat: f64,
    pub bookmarked: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub comment: Option<String>,
}

impl LyricSyllable {
    pub fn new(text: impl Into<String>, start_time: f64, end_time: f64) -> Self {
        Self {
            text: text.into(),
            start_time,
            end_time,
            ..Default::default()
        }
    }

    /// A one-space syllable with no timing, used between words.
    pub fn space() -> Self {
        Self::new(" ", 0.0, 0.0)
    }

    /// Whether the syllable carries timing and visible text.
    fn is_timed(&self) -> bool {
        (truthy(self.start_time) || truthy(self.end_time))
            && !crate::text::js_trim(&self.text).is_empty()
    }
}

impl LyricLine {
    pub fn new(start_time: f64, end_time: f64, syllables: Vec<LyricSyllable>) -> Self {
        Self {
            start_time,
            end_time,
            syllables,
            ..Default::default()
        }
    }

    /// The line's text: its syllables joined.
    pub fn text(&self) -> String {
        self.syllables.iter().map(|s| s.text.as_str()).collect()
    }

    /// Set the line's start and end time from its first and last timed syllables.
    pub fn align_time(&mut self) {
        if let Some(s) = self.syllables.iter().find(|s| s.is_timed()) {
            self.start_time = s.start_time;
        }
        if let Some(s) = self.syllables.iter().rev().find(|s| s.is_timed()) {
            self.end_time = s.end_time;
        }
    }
}

/// JavaScript truthiness of a number.
fn truthy(n: f64) -> bool {
    n != 0.0 && !n.is_nan()
}
