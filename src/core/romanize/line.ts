// Romanizes one lyric line, given as its syllables: a reading for each syllable and the line
// written out, with the best method for its script. Everything but Cantonese works on this device.
import { hasCyrillic, hasGreek, romanizeCyrillic, romanizeGreek } from './alphabets'
import { normalizeCjk } from './cjkNormalize'
import { romanizeJapanese } from './japanese'
import { hasHangul, romanizeKoreanChars } from './korean'
import { type PhoneticLanguage, getPhonetic, getPhoneticSyllables, loadPinyin } from './phonetic'

export interface LineRomanization {
  syllables: string[]
  line: string
}

const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u
const HAN = /\p{Script=Han}/u

/** The language a song's text is in, for the "Auto" choice */
export function detectSongLanguage(text: string): Exclude<PhoneticLanguage, 'auto'> | null {
  if (KANA.test(text)) return 'ja'
  if (hasHangul(text)) return 'ko'
  if (HAN.test(text)) return 'zh'
  if (hasCyrillic(text)) return 'ru'
  if (hasGreek(text)) return 'el'
  return null
}

/** The language of one line: the song's, unless the line is plainly in another script */
function lineLanguage(text: string, song: Exclude<PhoneticLanguage, 'auto'> | null) {
  const own = detectSongLanguage(text)
  if (!own) return null
  // Kanji-only lines of a Japanese song are Japanese, not Chinese
  if (own === 'zh' && (song === 'ja' || song === 'yue')) return song
  return own
}

const capitalize = (s: string) => {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Readings per character, joined back into syllables and the line */
function fromCharReadings(
  capsules: string[],
  readings: string[],
  ofScript: (c: string) => boolean,
) {
  const syllables: string[] = []
  let at = 0
  for (const capsule of capsules) {
    const chars = [...capsule]
    const own = readings.slice(at, at + chars.length)
    syllables.push(chars.some(ofScript) ? own.join('').trim().toLowerCase() : '')
    at += chars.length
  }
  return { syllables, line: capitalize(readings.join('')) }
}

export async function romanizeLine(
  capsules: string[],
  language: PhoneticLanguage,
  songLanguage: Exclude<PhoneticLanguage, 'auto'> | null = null,
): Promise<LineRomanization | null> {
  capsules = capsules.map(normalizeCjk)
  const text = capsules.join('')
  const lang = language === 'auto' ? lineLanguage(text, songLanguage) : language
  if (!lang) return null

  if (lang === 'ja') {
    const local = await romanizeJapanese(capsules)
    if (local) return local
  }
  if (lang === 'ko' && hasHangul(text)) {
    return fromCharReadings(capsules, romanizeKoreanChars(text), (c) => hasHangul(c))
  }
  if (lang === 'ru') {
    return {
      syllables: capsules.map((c) =>
        hasCyrillic(c) ? romanizeCyrillic(c.trim(), text).toLowerCase() : '',
      ),
      line: capitalize(romanizeCyrillic(text)),
    }
  }
  if (lang === 'el') {
    return {
      syllables: capsules.map((c) => (hasGreek(c) ? romanizeGreek(c.trim()).toLowerCase() : '')),
      line: capitalize(romanizeGreek(text)),
    }
  }

  // Chinese (pinyin-pro reads characters in context), Cantonese (Google), and Japanese when
  // its dictionary can't be loaded
  const syllables = await getPhoneticSyllables(capsules, lang)
  if (!syllables.some(Boolean)) return null
  let line = ''
  if (lang === 'zh') {
    const pinyin = await loadPinyin()
    line = pinyin?.(text, { toneType: 'symbol', nonZh: 'consecutive' }) ?? ''
  } else if (lang === 'yue') line = await getPhonetic(text, 'yue', true)
  if (!line) line = capsules.map((c, i) => (syllables[i] ? syllables[i] + ' ' : c)).join('')
  return { syllables: syllables.map((s) => s.toLowerCase()), line: capitalize(line) }
}
