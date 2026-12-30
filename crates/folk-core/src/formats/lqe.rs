//! Lyricify Quick Export: an LYS lyric section plus LRC sections for the
//! translation and the pronunciation (romanization).
//!
//! ```text
//! [Lyricify Quick Export]
//! [version:1.0]
//!
//! [lyrics: format@Lyricify Syllable]
//! [1]We (25494,139)ven(25633,246)ture(25879,339)
//!
//!
//! [translation: format@LRC]
//! [00:25.494]我们冒险穿越星海
//! ```

use std::sync::LazyLock;

use regex_lite::Regex;

use super::lys;
use crate::model::{LyricLine, Persist};
use crate::text::{content_lines, JS_DOT};
use crate::time::{ms2str, str2ms};

static SECTION: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(&format!(r"^\[([a-zA-Z]+):{JS_DOT}+\]$")).unwrap());
static TIMED: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(&format!(r"^\[([0-9:.]+)\]({JS_DOT}*)$")).unwrap());

#[derive(Clone, Copy, PartialEq)]
enum Section {
    Lyric,
    Translation,
    Romanization,
    Unknown,
}

#[derive(Clone, Copy)]
enum Attr {
    Translation,
    Romanization,
}

impl Attr {
    fn section(self) -> Section {
        match self {
            Attr::Translation => Section::Translation,
            Attr::Romanization => Section::Romanization,
        }
    }

    fn header(self) -> &'static str {
        match self {
            Attr::Translation => "[translation: format@LRC]",
            Attr::Romanization => "[pronunciation: format@LRC, language@romaji]",
        }
    }

    fn get(self, line: &LyricLine) -> &str {
        match self {
            Attr::Translation => &line.translation,
            Attr::Romanization => &line.romanization,
        }
    }

    fn set(self, line: &mut LyricLine, value: String) {
        match self {
            Attr::Translation => line.translation = value,
            Attr::Romanization => line.romanization = value,
        }
    }
}

/// The lines of the first section of the given kind, without its header.
fn section_lines<'a>(
    lines: &[&'a str],
    headers: &[(usize, Section)],
    kind: Section,
) -> Option<Vec<&'a str>> {
    let i = headers.iter().position(|(_, s)| *s == kind)?;
    Some(lines[headers[i].0 + 1..headers[i + 1].0].to_vec())
}

fn apply_attr(attr: Attr, lines: &[&str], headers: &[(usize, Section)], target: &mut [LyricLine]) {
    let Some(raw) = section_lines(lines, headers, attr.section()) else {
        return;
    };
    let entries: Vec<Option<(f64, String)>> = raw
        .iter()
        .map(|l| {
            let c = TIMED.captures(l)?;
            Some((str2ms(&c[1])?, c[2].to_owned()))
        })
        .collect();
    // Entries are matched to lines in order by start time; one that does not
    // match is waited on, as in the TypeScript parser.
    let mut next = 0;
    for line in target.iter_mut() {
        match entries.get(next) {
            Some(Some((time, text))) if *time == line.start_time => {
                attr.set(line, text.clone());
                next += 1;
            }
            _ => {}
        }
    }
}

pub fn parse(content: &str) -> Persist {
    let lines = content_lines(content);
    let mut headers: Vec<(usize, Section)> = lines
        .iter()
        .enumerate()
        .filter_map(|(i, l)| {
            let c = SECTION.captures(l)?;
            let kind = match &c[1] {
                "lyrics" => Section::Lyric,
                "translation" => Section::Translation,
                "pronunciation" => Section::Romanization,
                _ => Section::Unknown,
            };
            Some((i, kind))
        })
        .collect();
    headers.push((lines.len(), Section::Unknown)); // sentinel
    let Some(lyric) = section_lines(&lines, &headers, Section::Lyric) else {
        return Persist::default();
    };
    let mut data = lys::parse(&lyric.join("\n"));
    apply_attr(Attr::Translation, &lines, &headers, &mut data.lines);
    apply_attr(Attr::Romanization, &lines, &headers, &mut data.lines);
    data
}

fn stringify_attr(data: &Persist, attr: Attr) -> Option<String> {
    let lines: Vec<String> = data
        .lines
        .iter()
        .filter(|l| !attr.get(l).is_empty())
        .map(|l| format!("[{}]{}", ms2str(l.start_time), attr.get(l)))
        .collect();
    if lines.is_empty() {
        return None;
    }
    Some(
        std::iter::once(attr.header().to_owned())
            .chain(lines)
            .collect::<Vec<_>>()
            .join("\n"),
    )
}

/// Line times are taken from their syllables first. Unlike the TypeScript
/// version, this leaves the caller's data unchanged.
pub fn stringify(data: &Persist) -> String {
    let mut data = data.clone();
    data.lines.iter_mut().for_each(LyricLine::align_time);
    let lyric = format!(
        "[lyrics: format@Lyricify Syllable]\n{}",
        lys::stringify(&data)
    );
    let body = [
        Some(lyric),
        stringify_attr(&data, Attr::Translation),
        stringify_attr(&data, Attr::Romanization),
    ]
    .into_iter()
    .flatten()
    .collect::<Vec<_>>()
    .join("\n\n\n");
    format!("[Lyricify Quick Export]\n[version:1.0]\n\n{body}")
}

#[cfg(test)]
mod tests {
    use super::*;

    const SRC: &str = "[Lyricify Quick Export]\n[version:1.0]\n\n[lyrics: format@Lyricify Syllable]\n[0]We (25494,139)sea(25633,246)\n[0]A (27541,346)free(27887,345)\n\n\n[translation: format@LRC]\n[00:25.494]我们\n[00:27.541]自由";

    #[test]
    fn round_trips() {
        let p = parse(SRC);
        assert_eq!(p.lines[0].translation, "我们");
        assert_eq!(p.lines[1].translation, "自由");
        assert_eq!(stringify(&p), SRC);
    }
}
