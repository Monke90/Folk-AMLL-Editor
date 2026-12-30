//! NetEase Cloud Music YRC.
//!
//! ```text
//! [190871,1984](190871,361,0)For (191232,172,0)the (191404,376,0)first
//! ```

use std::sync::LazyLock;

use super::shared::{stringify_duration_lines, DurationFormat};
use crate::model::Persist;

static FORMAT: LazyLock<DurationFormat> = LazyLock::new(DurationFormat::yrc);

pub fn parse(content: &str) -> Persist {
    Persist {
        lines: FORMAT.parse_lines(content),
        ..Default::default()
    }
}

pub fn stringify(data: &Persist) -> String {
    stringify_duration_lines(&data.lines, |text, start, dur| {
        format!("({start},{dur},0){text}")
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trips() {
        let src = "[190871,1984](190871,361,0)For (191232,172,0)the (191404,376,0)first";
        let p = parse(src);
        assert_eq!(p.lines[0].text(), "For the first");
        assert_eq!(p.lines[0].end_time, 192855.0);
        assert_eq!(stringify(&p), src);
    }
}
