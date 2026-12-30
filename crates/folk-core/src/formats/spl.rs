//! Salt Player Lyrics (SPL), an LRC extension.
//!
//! - Several line timestamps repeat the line.
//! - A line with no timestamp, or with the same single timestamp as the line
//!   before, is that line's translation, then its romanization.
//! - Syllable timestamps use `<>` or `[]`; `[]` at the start is a line time.
//! - `//` starts a comment.

use std::sync::LazyLock;

use regex_lite::Regex;

use super::shared::{angle_time, merge_blank_syllables, tokenize, Item};
use crate::model::{LyricLine, LyricSyllable, Persist};
use crate::text::{is_blank, js_trim, split_lines, JS_DOT};
use crate::time::{ms2str, str2ms};

static COMMENT: LazyLock<Regex> = LazyLock::new(|| Regex::new(&format!(r"//{JS_DOT}*$")).unwrap());
static LINE_STAMP: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(&format!(
        r"^\[([0-9]{{1,3}}:[0-9]{{1,2}}\.[0-9]{{1,3}})[0-9]{{0,3}}\]({JS_DOT}*)$"
    ))
    .unwrap()
});
static SYL_STAMP: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[<\[]([0-9]{1,3}:[0-9]{1,2}\.[0-9]{1,3})[0-9]{0,3}[>\]]").unwrap()
});

struct Syl {
    text: String,
    start: Option<f64>,
    end: Option<f64>,
}

pub fn parse(content: &str) -> Persist {
    let mut lines: Vec<LyricLine> = Vec::new();
    let raw_lines = split_lines(content).map(|l| COMMENT.replace(l, "").into_owned());
    for raw in raw_lines {
        let line = js_trim(&raw);
        if line.is_empty() {
            continue;
        }
        let mut rest = line;
        let mut stamps = Vec::new();
        while let Some(c) = LINE_STAMP.captures(rest) {
            stamps.push(str2ms(&c[1]).unwrap_or(0.0));
            rest = c.get(2).unwrap().as_str();
        }
        let repeats_last =
            stamps.len() == 1 && lines.last().is_some_and(|l| l.start_time == stamps[0]);
        if stamps.is_empty() || repeats_last {
            let Some(last) = lines.last_mut() else {
                continue;
            };
            if last.translation.is_empty() {
                last.translation = rest.to_owned();
            } else {
                last.romanization = rest.to_owned();
            }
            continue;
        }

        let items = tokenize(rest, &SYL_STAMP, &['<', '[']);
        let time_at = |j: Option<usize>| -> Result<Option<f64>, ()> {
            match j.and_then(|j| items.get(j)) {
                None => Ok(None),
                Some(Item::Time(t)) => Ok(Some(*t)),
                Some(Item::Text(_)) => Err(()),
            }
        };
        let mut syls: Vec<Syl> = Vec::new();
        let space = || Syl {
            text: " ".to_owned(),
            start: Some(0.0),
            end: Some(0.0),
        };
        for (i, item) in items.iter().enumerate() {
            let Item::Text(text) = item else { continue };
            let (Ok(start), Ok(end)) = (time_at(i.checked_sub(1)), time_at(Some(i + 1))) else {
                continue;
            };
            if text.starts_with(' ') && syls.last().is_some_and(|s| !is_blank(&s.text)) {
                syls.push(space());
            }
            syls.push(Syl {
                text: js_trim(text).to_owned(),
                start,
                end,
            });
            if text.ends_with(' ') {
                syls.push(space());
            }
        }
        for line_start in stamps {
            let end = syls.last().and_then(|s| s.end).unwrap_or(line_start);
            let syllables = syls
                .iter()
                .map(|s| {
                    LyricSyllable::new(
                        s.text.clone(),
                        s.start.unwrap_or(line_start),
                        s.end.unwrap_or(line_start),
                    )
                })
                .collect();
            lines.push(LyricLine::new(line_start, end, syllables));
        }
    }
    Persist {
        lines,
        ..Default::default()
    }
}

/// Lines without syllables are left out, as in the TypeScript version.
pub fn stringify(data: &Persist) -> String {
    let mut out: Vec<String> = Vec::new();
    for line in &data.lines {
        let syls = merge_blank_syllables(line);
        if syls.is_empty() {
            continue;
        }
        let mut s = format!("[{}]", ms2str(line.start_time));
        for (i, syl) in syls.iter().enumerate() {
            // the first syllable's time is implied by the line's
            if i > 0 || syl.start_time != line.start_time {
                s.push_str(&angle_time(syl.start_time));
            }
            s.push_str(&syl.text);
        }
        s.push_str(&format!("[{}]", ms2str(line.end_time)));
        out.push(s);
        if !line.translation.is_empty() {
            out.push(line.translation.clone());
        }
        if !line.romanization.is_empty() {
            out.push(line.romanization.clone());
        }
    }
    out.join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_translations_repeats_and_comments() {
        let src = "[00:01.000][00:05.000]<00:01.000>Hi [00:01.500]there[00:02.000] // c\n你好\n[00:05.000]nǐ hǎo";
        let p = parse(src);
        assert_eq!(p.lines.len(), 2);
        assert_eq!(p.lines[0].text(), "Hi there");
        // the extra lines belong to the last copy of the repeated line
        assert_eq!(p.lines[1].start_time, 5000.0);
        assert_eq!(p.lines[1].translation, "你好");
        assert_eq!(p.lines[1].romanization, "nǐ hǎo");
    }

    #[test]
    fn prints_lines() {
        let p = parse("[02:38.850]<02:38.850>Words <02:39.030>are[02:40.080]");
        assert_eq!(stringify(&p), "[02:38.850]Words <02:39.030>are[02:40.080]");
    }
}
