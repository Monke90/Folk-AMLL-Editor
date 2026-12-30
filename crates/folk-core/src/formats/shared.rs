//! Pieces several formats share.

use std::sync::LazyLock;

use regex_lite::Regex;

use crate::model::{LyricLine, LyricSyllable};
use crate::text::{fmt_num, full_width_parens, is_blank, js_trim, num, JS_DOT};
use crate::time::{ms2str, str2ms};

/// One piece of a line with inline timestamps: a time or the text between times.
#[derive(Debug, Clone, PartialEq)]
pub enum Item {
    Time(f64),
    Text(String),
}

/// Split a line such as `<00:01.00>Hello <00:01.50>world<00:02.00>` into items.
///
/// `stamp` must capture the time in group 1; text runs until a character in
/// `stops`. A stop character that does not open a valid timestamp is kept as
/// text (the TypeScript parsers looped forever on one).
pub fn tokenize(mut rest: &str, stamp: &Regex, stops: &[char]) -> Vec<Item> {
    let mut items = Vec::new();
    while !rest.is_empty() {
        if let Some(c) = stamp.captures(rest) {
            let whole = c.get(0).unwrap().as_str();
            items.push(Item::Time(str2ms(&c[1]).unwrap_or(0.0)));
            rest = &rest[whole.len()..];
            continue;
        }
        let mut len = rest.find(|ch| stops.contains(&ch)).unwrap_or(rest.len());
        if len == 0 {
            // a stop character with no timestamp after it: take it as text
            let first = rest.chars().next().unwrap().len_utf8();
            len = first
                + rest[first..]
                    .find(|ch| stops.contains(&ch))
                    .unwrap_or(rest.len() - first);
        }
        let text = &rest[..len];
        match items.last_mut() {
            Some(Item::Text(prev)) => prev.push_str(text),
            _ => items.push(Item::Text(text.to_owned())),
        }
        rest = &rest[len..];
    }
    items
}

/// Push a parsed word, with the space syllables its surrounding spaces imply.
///
/// A leading space only becomes a syllable after a visible one, as in the
/// LRC A2 and SPL parsers.
pub fn push_word(syls: &mut Vec<LyricSyllable>, raw: &str, start: f64, end: f64) {
    if raw.starts_with(' ') && syls.last().is_some_and(|s| !is_blank(&s.text)) {
        syls.push(LyricSyllable::space());
    }
    syls.push(LyricSyllable::new(js_trim(raw), start, end));
    if raw.ends_with(' ') {
        syls.push(LyricSyllable::space());
    }
}

/// Merge each blank syllable into the one before it, keeping the first even if blank.
pub fn merge_blank_syllables(line: &LyricLine) -> Vec<LyricSyllable> {
    let mut out: Vec<LyricSyllable> = Vec::new();
    for s in &line.syllables {
        match out.last_mut() {
            Some(prev) if is_blank(&s.text) => prev.text.push_str(&s.text),
            _ => out.push(s.clone()),
        }
    }
    out
}

/// A parser for the `[start,duration]` line formats from NetEase (YRC) and QQ Music (QRC).
pub struct DurationFormat {
    line: Regex,
    syl: Regex,
    /// Capture groups of the syllable regex: (text, start, duration).
    groups: (usize, usize, usize),
}

impl DurationFormat {
    pub fn yrc() -> Self {
        Self {
            line: Regex::new(r"^\[([0-9]+),([0-9]+)\]").unwrap(),
            syl: Regex::new(r"\(([0-9]+),([0-9]+),0\)([^(]*)").unwrap(),
            groups: (3, 1, 2),
        }
    }

    pub fn qrc() -> Self {
        Self {
            line: Regex::new(r"^\[([0-9]+),([0-9]+)\]").unwrap(),
            syl: Regex::new(r"([^(]*)\(([0-9]+),([0-9]+)\)").unwrap(),
            groups: (1, 2, 3),
        }
    }

    pub fn parse_lines(&self, content: &str) -> Vec<LyricLine> {
        crate::text::content_lines(content)
            .into_iter()
            .filter_map(|line| {
                let c = self.line.captures(line)?;
                let start = num(&c[1]);
                let dur = num(&c[2]);
                let rest = &line[c.get(0).unwrap().end()..];
                let mut syls = Vec::new();
                for m in self.syl.captures_iter(rest) {
                    let raw = &m[self.groups.0];
                    let s_start = num(&m[self.groups.1]);
                    let s_end = s_start + num(&m[self.groups.2]);
                    if raw.starts_with(' ') {
                        syls.push(LyricSyllable::space());
                    }
                    syls.push(LyricSyllable::new(js_trim(raw), s_start, s_end));
                    if raw.ends_with(' ') {
                        syls.push(LyricSyllable::space());
                    }
                }
                Some(LyricLine::new(start, start + dur, syls))
            })
            .collect()
    }
}

/// Print `[start,duration]` lines; `syl` formats one syllable from (text, start, duration).
pub fn stringify_duration_lines(
    lines: &[LyricLine],
    syl: impl Fn(&str, &str, &str) -> String,
) -> String {
    lines
        .iter()
        .map(|line| {
            let mut parts: Vec<String> = Vec::new();
            for s in &line.syllables {
                if is_blank(&s.text) && !parts.is_empty() {
                    parts.last_mut().unwrap().push_str(&s.text);
                    continue;
                }
                let text = full_width_parens(&s.text);
                parts.push(syl(
                    &text,
                    &fmt_num(s.start_time),
                    &fmt_num(s.end_time - s.start_time),
                ));
            }
            let head = format!(
                "[{},{}]",
                fmt_num(line.start_time),
                fmt_num(line.end_time - line.start_time)
            );
            let body = parts.concat();
            if line.background {
                format!("{head}（{body}）")
            } else {
                format!("{head}{body}")
            }
        })
        .collect::<Vec<_>>()
        .join("\n")
}

/// `<mm:ss.fff>` for an inline syllable time.
pub fn angle_time(ms: f64) -> String {
    format!("<{}>", ms2str(ms))
}

/// One pair of half- or full-width parentheses around a whole line, marking a background line.
pub static BACKGROUND_PARENS: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(&format!(r"^[(（]({JS_DOT}+)[)）]$")).unwrap());
