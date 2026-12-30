//! Lyricify Lines: one `[start,end]` range per line.
//!
//! ```text
//! [type:LyricifyLines]
//! [54260,57380]Stop and stare
//! ```

use std::sync::LazyLock;

use regex_lite::Regex;

use super::shared::BACKGROUND_PARENS;
use crate::model::{LyricLine, LyricSyllable, Persist};
use crate::text::{content_lines, fmt_num, js_trim, num, JS_DOT};

const HEADER: &str = "[type:LyricifyLines]";

static LINE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(&format!(r"^\[([0-9]+),([0-9]+)\]({JS_DOT}*)$")).unwrap());

pub fn parse(content: &str) -> Persist {
    let mut data = Persist::default();
    for line in content_lines(content) {
        if line.starts_with('#') || line.starts_with('{') || line == HEADER {
            continue;
        }
        let Some(c) = LINE.captures(line) else {
            continue;
        };
        let (start, end) = (num(&c[1]), num(&c[2]));
        let raw = c.get(3).unwrap().as_str();
        let bg = BACKGROUND_PARENS.captures(raw);
        let text = bg.as_ref().map_or(raw, |b| b.get(1).unwrap().as_str());
        let mut l = LyricLine::new(
            start,
            end,
            vec![LyricSyllable::new(js_trim(text), start, end)],
        );
        l.background = bg.is_some();
        data.lines.push(l);
    }
    data
}

pub fn stringify(data: &Persist) -> String {
    let body = data.lines.iter().map(|line| {
        let text = line.text();
        let text = if line.background {
            format!("({text})")
        } else {
            text
        };
        format!(
            "[{},{}]{text}",
            fmt_num(line.start_time),
            fmt_num(line.end_time)
        )
    });
    std::iter::once(HEADER.to_owned())
        .chain(body)
        .collect::<Vec<_>>()
        .join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trips() {
        let src = "[type:LyricifyLines]\n[54260,57380]Stop and stare\n[57380,62840](I think)";
        let p = parse(src);
        assert!(p.lines[1].background);
        assert_eq!(stringify(&p), src);
    }
}
