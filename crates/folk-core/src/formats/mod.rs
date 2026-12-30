//! Lyric file formats the editor imports and exports.
//!
//! Each module ports the TypeScript converter of the same name in
//! `src/core/convert/formats`, keeping its output byte for byte.

pub mod lqe;
pub mod lrc;
pub mod lrc_a2;
pub mod lyl;
pub mod lys;
pub mod qrc;
pub mod spl;
pub mod yrc;

mod shared;

use crate::model::Persist;

/// A format, keyed as in `portFormats` on the TypeScript side.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Format {
    Lrc,
    LrcA2,
    Yrc,
    Qrc,
    Lyl,
    Lys,
    Lqe,
    Spl,
}

impl Format {
    pub const ALL: [Format; 8] = [
        Format::Lrc,
        Format::LrcA2,
        Format::Yrc,
        Format::Qrc,
        Format::Lyl,
        Format::Lys,
        Format::Lqe,
        Format::Spl,
    ];

    pub fn key(self) -> &'static str {
        match self {
            Format::Lrc => "lrc",
            Format::LrcA2 => "lrcA2",
            Format::Yrc => "yrc",
            Format::Qrc => "qrc",
            Format::Lyl => "lyl",
            Format::Lys => "lys",
            Format::Lqe => "lqe",
            Format::Spl => "spl",
        }
    }

    pub fn from_key(key: &str) -> Option<Format> {
        Format::ALL.into_iter().find(|f| f.key() == key)
    }

    pub fn parse(self, content: &str) -> Persist {
        match self {
            Format::Lrc => lrc::parse(content),
            Format::LrcA2 => lrc_a2::parse(content),
            Format::Yrc => yrc::parse(content),
            Format::Qrc => qrc::parse(content),
            Format::Lyl => lyl::parse(content),
            Format::Lys => lys::parse(content),
            Format::Lqe => lqe::parse(content),
            Format::Spl => spl::parse(content),
        }
    }

    pub fn stringify(self, data: &Persist) -> String {
        match self {
            Format::Lrc => lrc::stringify(data),
            Format::LrcA2 => lrc_a2::stringify(data),
            Format::Yrc => yrc::stringify(data),
            Format::Qrc => qrc::stringify(data),
            Format::Lyl => lyl::stringify(data),
            Format::Lys => lys::stringify(data),
            Format::Lqe => lqe::stringify(data),
            Format::Spl => spl::stringify(data),
        }
    }
}
