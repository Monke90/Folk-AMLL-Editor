//! String helpers that behave like their JavaScript counterparts, so files
//! convert exactly as they did in the TypeScript converters.

/// What `String.prototype.trim` strips: ECMAScript WhiteSpace and LineTerminator.
pub fn is_js_whitespace(c: char) -> bool {
    matches!(
        c,
        '\u{0009}'..='\u{000D}'
            | ' '
            | '\u{00A0}'
            | '\u{1680}'
            | '\u{2000}'..='\u{200A}'
            | '\u{2028}'
            | '\u{2029}'
            | '\u{202F}'
            | '\u{205F}'
            | '\u{3000}'
            | '\u{FEFF}'
    )
}

/// `String.prototype.trim`. Unlike `str::trim`, this also strips a byte order mark.
pub fn js_trim(s: &str) -> &str {
    s.trim_matches(is_js_whitespace)
}

/// Blank as JavaScript sees it: `!s.trim()`.
pub fn is_blank(s: &str) -> bool {
    js_trim(s).is_empty()
}

/// `s.split(/\r?\n/)`.
pub fn split_lines(s: &str) -> impl Iterator<Item = &str> {
    s.split('\n').map(|l| l.strip_suffix('\r').unwrap_or(l))
}

/// Lines split, trimmed and with blank ones dropped, as every parser starts.
pub fn content_lines(s: &str) -> Vec<&str> {
    split_lines(s)
        .map(js_trim)
        .filter(|l| !l.is_empty())
        .collect()
}

/// A regex class equal to JavaScript's `.` without the `s` flag.
pub const JS_DOT: &str = r"[^\n\r\u{2028}\u{2029}]";

/// `String(n)` for the numbers a lyric file can hold.
pub fn fmt_num(n: f64) -> String {
    if n == 0.0 {
        // also turns -0 into "0", as JavaScript does
        return "0".to_owned();
    }
    if n.is_nan() {
        return "NaN".to_owned();
    }
    if n.is_infinite() {
        return if n > 0.0 {
            "Infinity".to_owned()
        } else {
            "-Infinity".to_owned()
        };
    }
    format!("{n}")
}

/// `String(n).padStart(width, '0')`.
pub fn pad_num(n: f64, width: usize) -> String {
    format!("{:0>width$}", fmt_num(n))
}

/// `text.replace(/\(/g, '（').replace(/\)/g, '）')`.
pub fn full_width_parens(text: &str) -> String {
    text.replace('(', "（").replace(')', "）")
}

/// Parse an ASCII digit string the way `Number()` does.
pub fn num(digits: &str) -> f64 {
    digits.parse().unwrap_or(f64::NAN)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trims_like_js() {
        assert_eq!(js_trim("\u{FEFF} a \u{3000}"), "a");
        assert_eq!(js_trim("\u{0085}a"), "\u{0085}a");
    }

    #[test]
    fn formats_numbers_like_js() {
        assert_eq!(fmt_num(-0.0), "0");
        assert_eq!(fmt_num(1234.0), "1234");
        assert_eq!(fmt_num(12.5), "12.5");
        assert_eq!(pad_num(7.0, 3), "007");
        assert_eq!(pad_num(-1.0, 2), "-1");
    }
}
