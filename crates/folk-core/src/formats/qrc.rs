//! QQ Music QRC.
//!
//! ```text
//! [190871,1984]For (190871,361)the (191232,172)first(191404,376)
//! ```

use std::sync::LazyLock;

use super::shared::{stringify_duration_lines, DurationFormat};
use crate::model::Persist;

static FORMAT: LazyLock<DurationFormat> = LazyLock::new(DurationFormat::qrc);

pub fn parse(content: &str) -> Persist {
    Persist {
        lines: FORMAT.parse_lines(content),
        ..Default::default()
    }
}

pub fn stringify(data: &Persist) -> String {
    stringify_duration_lines(&data.lines, |text, start, dur| {
        format!("{text}({start},{dur})")
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_words_before_times() {
        let p = parse("[190871,1984]For (190871,361)the(191232,172)");
        let texts: Vec<&str> = p.lines[0]
            .syllables
            .iter()
            .map(|s| s.text.as_str())
            .collect();
        assert_eq!(texts, ["For", " ", "the"]);
        assert_eq!(
            stringify(&p),
            "[190871,1984]For(190871,361) the(191232,172)"
        );
    }
}
