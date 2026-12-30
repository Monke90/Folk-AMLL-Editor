//! Lyricify Syllable: syllable timing, background and duet lines.
//!
//! ```text
//! [0]Lately (358,1336)I've (1694,487)been(2181,673)
//! ```
//!
//! The number in brackets is the line's property:
//! 0 unset, 1 left, 2 right (duet), then 3-5 the same but not background,
//! and 6-8 the same as background lines.

use std::sync::LazyLock;

use regex_lite::Regex;

use crate::model::{LyricLine, LyricSyllable, Persist};
use crate::text::{content_lines, fmt_num, is_blank, js_trim, num, JS_DOT};

static LINE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(&format!(r"^\[([0-9]+)\]({JS_DOT}*)$")).unwrap());
static SYL: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(&format!(r"({JS_DOT}*?)\(([0-9]+),([0-9]+)\)")).unwrap());

pub fn parse(content: &str) -> Persist {
    let mut data = Persist::default();
    for line in content_lines(content) {
        let Some(c) = LINE.captures(line) else {
            continue;
        };
        let prop = num(&c[1]);
        let prop = if (0.0..=8.0).contains(&prop) {
            prop as u8
        } else {
            0
        };
        let duet = prop % 3 == 2;
        let background = prop >= 6;

        let mut syls: Vec<LyricSyllable> = Vec::new();
        for m in SYL.captures_iter(&c[2]) {
            let raw = &m[1];
            let start = num(&m[2]);
            let end = start + num(&m[3]);
            if raw.starts_with(' ') && syls.last().is_none_or(|s| s.text != " ") {
                syls.push(LyricSyllable::space());
            }
            syls.push(LyricSyllable::new(js_trim(raw), start, end));
            if raw.ends_with(' ') {
                syls.push(LyricSyllable::space());
            }
        }
        let start = syls.first().map_or(0.0, |s| s.start_time);
        let end = syls.last().map_or(0.0, |s| s.end_time);
        if background && !syls.is_empty() {
            let first = &mut syls[0].text;
            if first.starts_with('(') {
                first.remove(0);
            }
            let last = &mut syls.last_mut().unwrap().text;
            if last.ends_with(')') {
                last.pop();
            }
        }
        let mut l = LyricLine::new(start, end, syls);
        l.duet = duet;
        l.background = background;
        data.lines.push(l);
    }
    data
}

pub fn stringify(data: &Persist) -> String {
    let has_duet = data.lines.iter().any(|l| l.duet);
    let has_background = data.lines.iter().any(|l| l.background);
    data.lines
        .iter()
        .map(|line| {
            let mut prop = 0;
            if has_duet {
                prop += if line.duet { 2 } else { 1 };
            }
            if has_background {
                prop += if line.background { 6 } else { 3 };
            }
            // a blank syllable joins the one before it, unless it comes first
            let mut printed: Vec<(String, f64, f64)> = Vec::new();
            for s in &line.syllables {
                match printed.last_mut() {
                    Some(prev) if is_blank(&s.text) => prev.0.push_str(&s.text),
                    _ => printed.push((s.text.clone(), s.start_time, s.end_time - s.start_time)),
                }
            }
            let body: String = printed
                .iter()
                .map(|(text, start, dur)| format!("{text}({},{})", fmt_num(*start), fmt_num(*dur)))
                .collect();
            format!("[{prop}]{body}")
        })
        .collect::<Vec<_>>()
        .join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_properties() {
        let p = parse("[8](Oh (100,200)yeah)(300,100)\n[4]Hi(0,10)");
        assert!(p.lines[0].duet && p.lines[0].background);
        assert_eq!(p.lines[0].text(), "Oh yeah");
        assert_eq!(p.lines[0].start_time, 100.0);
        assert!(!p.lines[1].duet && !p.lines[1].background);
        assert_eq!(stringify(&p), "[8]Oh (100,200)yeah(300,100)\n[4]Hi(0,10)");
    }
}
