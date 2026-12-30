//! LRC with the A2 extension: inline syllable timestamps.
//!
//! ```text
//! [02:38.850]<02:38.850>Words <02:39.030>are <02:39.120>made<02:40.080>
//! ```
//! Syllables run from the time on their left to the time on their right.

use std::sync::LazyLock;

use regex_lite::Regex;

use super::shared::{angle_time, merge_blank_syllables, push_word, tokenize, Item};
use crate::model::{LyricLine, Persist};
use crate::text::{content_lines, js_trim, JS_DOT};
use crate::time::{ms2str, str2ms};

// Only one-letter tags match, as in the TypeScript parser.
static TAG: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(&format!(r"^\[([a-zA-Z]):({JS_DOT}+)\]$")).unwrap());
static LINE_STAMP: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^\[([0-9]{1,3}:[0-9]{1,2}\.[0-9]{1,3})\]").unwrap());
static SYL_STAMP: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^<([0-9]{1,3}:[0-9]{1,2}\.[0-9]{1,3})>").unwrap());

fn metadata_key(tag: &str) -> String {
    match tag.to_ascii_lowercase().as_str() {
        "ti" => "title",
        "ar" => "artist",
        "al" => "album",
        "au" => "author",
        "lr" => "lyricist",
        "by" => "lrcAuthor",
        _ => tag,
    }
    .to_owned()
}

pub fn parse(content: &str) -> Persist {
    let mut data = Persist::default();
    for line in content_lines(content) {
        if line.starts_with('#') || line.starts_with('{') {
            continue;
        }
        if let Some(c) = TAG.captures(line) {
            data.metadata
                .entry(metadata_key(&c[1]))
                .or_default()
                .push(js_trim(&c[2]).to_owned());
            continue;
        }
        let Some(c) = LINE_STAMP.captures(line) else {
            continue;
        };
        let line_start = str2ms(&c[1]).unwrap_or(0.0);
        let rest = js_trim(&line[c.get(0).unwrap().end()..]);
        let items = tokenize(rest, &SYL_STAMP, &['<']);

        let mut syls = Vec::new();
        for (i, item) in items.iter().enumerate() {
            let Item::Text(text) = item else { continue };
            let start = match i.checked_sub(1).map(|j| &items[j]) {
                None => line_start,
                Some(Item::Time(t)) => *t,
                Some(Item::Text(_)) => continue,
            };
            let end = match items.get(i + 1) {
                None => start,
                Some(Item::Time(t)) => *t,
                Some(Item::Text(_)) => continue,
            };
            push_word(&mut syls, text, start, end);
        }
        let line_end = syls.last().map_or(line_start, |s| s.end_time);
        data.lines.push(LyricLine::new(line_start, line_end, syls));
    }
    data
}

pub fn stringify(data: &Persist) -> String {
    data.lines
        .iter()
        .map(|line| {
            let mut out = format!("[{}]", ms2str(line.start_time));
            let syls = merge_blank_syllables(line);
            let Some(last) = syls.last() else { return out };
            for s in &syls {
                out.push_str(&angle_time(s.start_time));
                out.push_str(&s.text);
            }
            out.push_str(&angle_time(last.end_time));
            out
        })
        .collect::<Vec<_>>()
        .join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trips_a_line() {
        let src = "[00:00.000]<00:00.040>When <00:00.160>the <00:00.820>truth<00:01.290>";
        let p = parse(src);
        let texts: Vec<&str> = p.lines[0]
            .syllables
            .iter()
            .map(|s| s.text.as_str())
            .collect();
        assert_eq!(texts, ["When", " ", "the", " ", "truth"]);
        assert_eq!(p.lines[0].end_time, 1290.0);
        assert_eq!(stringify(&p), src);
    }

    #[test]
    fn does_not_hang_on_a_stray_angle_bracket() {
        let p = parse("[00:01.000]<00:01.000>a <b<00:02.000>");
        assert_eq!(p.lines[0].text(), "a <b");
    }
}
