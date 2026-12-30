//! Timestamp parsing and printing, ported from `src/utils/formatTime.ts`.

use std::sync::LazyLock;

use regex_lite::Regex;

use crate::text::pad_num;

static TIME: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^((([0-9]+):)?([0-9]+):)?(([0-9]+)([.:]([0-9]{1,3}))?)$").unwrap()
});

/// Parse `[[h:]m:]s[.fff]` into milliseconds, or `None` if it is not a time.
pub fn str2ms(s: &str) -> Option<f64> {
    let c = TIME.captures(s)?;
    let part = |i: usize| c.get(i).map_or("0", |m| m.as_str());
    let hour: f64 = part(3).parse().ok()?;
    let min: f64 = part(4).parse().ok()?;
    let sec: f64 = part(6).parse().ok()?;
    let frac: f64 = format!("{:0<3}", part(8)).parse().ok()?;
    Some((hour * 3600.0 + min * 60.0 + sec) * 1000.0 + frac)
}

/// Print milliseconds as `mm:ss.fff`.
pub fn ms2str(num: f64) -> String {
    let num = if num < 0.0 { 0.0 } else { num };
    let m = (num / 60000.0).floor();
    let s = ((num % 60000.0) / 1000.0).floor();
    let ms = num.floor() % 1000.0;
    format!("{}:{}.{}", pad_num(m, 2), pad_num(s, 2), pad_num(ms, 3))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_times() {
        assert_eq!(str2ms("02:01.079"), Some(121_079.0));
        assert_eq!(str2ms("1:2.5"), Some(62_500.0));
        assert_eq!(str2ms("1:02:03"), Some(3_723_000.0));
        assert_eq!(str2ms("12"), Some(12_000.0));
        assert_eq!(str2ms("x"), None);
    }

    #[test]
    fn prints_times() {
        assert_eq!(ms2str(121_079.0), "02:01.079");
        assert_eq!(ms2str(-5.0), "00:00.000");
        assert_eq!(ms2str(6_000_000.0), "100:00.000");
    }
}
