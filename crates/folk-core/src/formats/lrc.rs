//! Basic LRC: line-level timestamps only.
//!
//! ```text
//! [02:01.079]Get in the line, to dream alive
//! [02:06.103][02:08.916][02:11.135]On the journey   (one line, repeated)
//! ```

use std::sync::LazyLock;

use regex_lite::Regex;

use super::shared::BACKGROUND_PARENS;
use crate::model::{LyricLine, LyricSyllable, Persist};
use crate::text::{content_lines, js_trim, pad_num, JS_DOT};
use crate::time::str2ms;

static TAG: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^\[([a-z]+):([^\]]+)\]$").unwrap());
static STAMP: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(&format!(
        r"^\[([0-9]{{1,3}}:[0-9]{{1,2}}[.:][0-9]{{1,3}})\]({JS_DOT}*)$"
    ))
    .unwrap()
});

pub fn parse(content: &str) -> Persist {
    let mut data = Persist::default();
    for line in content_lines(content) {
        if line.starts_with('#') || line.starts_with('{') {
            continue;
        }
        if let Some(c) = TAG.captures(line) {
            data.metadata
                .entry(c[1].to_owned())
                .or_default()
                .push(js_trim(&c[2]).to_owned());
            continue;
        }
        let mut rest = line;
        let mut stamps = Vec::new();
        while let Some(c) = STAMP.captures(rest) {
            stamps.push(str2ms(&c[1]).unwrap_or(0.0));
            rest = c.get(2).unwrap().as_str();
        }
        if stamps.is_empty() {
            continue;
        }
        let mut text = js_trim(rest);
        let background = match BACKGROUND_PARENS.captures(text) {
            Some(c) => {
                text = c.get(1).unwrap().as_str();
                true
            }
            None => false,
        };
        for ts in stamps {
            let mut l = LyricLine::new(ts, ts, vec![LyricSyllable::new(text, ts, ts)]);
            l.background = background;
            data.lines.push(l);
        }
    }
    // stable, and equal for -0 and 0, as Array.prototype.sort with `a - b`
    data.lines.sort_by(|a, b| {
        a.start_time
            .partial_cmp(&b.start_time)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    for i in 1..data.lines.len() {
        let next_start = data.lines[i].start_time;
        let prev = &mut data.lines[i - 1];
        prev.end_time = next_start;
        prev.syllables[0].end_time = next_start;
    }
    let length = data
        .metadata
        .get("length")
        .and_then(|v| v.first())
        .and_then(|s| str2ms(s));
    if let (Some(len), Some(last)) = (length, data.lines.last_mut()) {
        if len != 0.0 {
            last.end_time = len;
            last.syllables[0].end_time = len;
        }
    }
    data
}

pub fn stringify(data: &Persist) -> String {
    data.lines
        .iter()
        .map(|line| {
            let t = line.start_time;
            let min = (t / 60000.0).floor();
            let sec = ((t % 60000.0) / 1000.0).floor();
            let ms = t % 1000.0;
            let text = line.text();
            let text = if line.background {
                format!("({text})")
            } else {
                text
            };
            format!(
                "[{}:{}.{}]{text}",
                pad_num(min, 2),
                pad_num(sec, 2),
                pad_num(ms, 3)
            )
        })
        .collect::<Vec<_>>()
        .join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn repeats_lines_and_chains_end_times() {
        let p = parse("[ar:Me]\n[00:02.00][00:01.00]Hi\n[00:03.000](bg)");
        assert_eq!(p.metadata["ar"], ["Me"]);
        let starts: Vec<f64> = p.lines.iter().map(|l| l.start_time).collect();
        assert_eq!(starts, [1000.0, 2000.0, 3000.0]);
        assert_eq!(p.lines[0].end_time, 2000.0);
        assert_eq!(p.lines[1].syllables[0].end_time, 3000.0);
        assert!(p.lines[2].background);
        assert_eq!(p.lines[2].text(), "bg");
        assert_eq!(
            stringify(&p),
            "[00:01.000]Hi\n[00:02.000]Hi\n[00:03.000](bg)"
        );
    }
}
