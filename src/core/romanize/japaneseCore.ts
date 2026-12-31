// Japanese romanization on this device. Kanji are read in context with the kuromoji
// morphological analyser (a browser-friendly fork of kuromoji; its dictionary is fetched from a
// CDN the first time), then written as
// Genius writes romanized lyrics: "Kimi no namae o yonde ita".
import type { IpadicFeatures, Tokenizer } from '@sglkc/kuromoji'

import { normalizeCjk } from './cjkNormalize'
import { isKana, kanaToRomaji, splitMorae, toKatakana } from './kana'

export const KUROMOJI_DICT_URL = 'https://cdn.jsdelivr.net/npm/@sglkc/kuromoji@1.1.0/dict/'

let tokenizerJob: Promise<Tokenizer<IpadicFeatures> | null> | null = null
export function loadJapaneseTokenizer(dicPath = KUROMOJI_DICT_URL) {
  tokenizerJob ??= (async () => {
    const mod = await import('@sglkc/kuromoji')
    const kuromoji = (mod as unknown as { default?: typeof mod }).default ?? mod
    return new Promise<Tokenizer<IpadicFeatures>>((resolve, reject) =>
      kuromoji.builder({ dicPath }).build((err, t) => (err ? reject(err) : resolve(t))),
    )
  })().catch((e) => {
    console.warn('Could not load the Japanese dictionary', e)
    tokenizerJob = null
    return null
  })
  return tokenizerJob
}

/**
 * Counting words with their own readings. The dictionary splits these into a number and a
 * counter (二人 → ni + nin), so the pieces are joined back and given the word's reading.
 */
const COMPOUND_READINGS: Record<string, string> = {
  一人: 'ヒトリ',
  二人: 'フタリ',
  一つ: 'ヒトツ',
  二つ: 'フタツ',
  三つ: 'ミッツ',
  四つ: 'ヨッツ',
  五つ: 'イツツ',
  六つ: 'ムッツ',
  七つ: 'ナナツ',
  八つ: 'ヤッツ',
  九つ: 'ココノツ',
  二日: 'フツカ',
  三日: 'ミッカ',
  四日: 'ヨッカ',
  五日: 'イツカ',
  六日: 'ムイカ',
  七日: 'ナノカ',
  八日: 'ヨウカ',
  九日: 'ココノカ',
  十日: 'トオカ',
  二十日: 'ハツカ',
  二十歳: 'ハタチ',
  大人: 'オトナ',
}
const LONGEST_COMPOUND = Math.max(...Object.keys(COMPOUND_READINGS).map((k) => k.length))

function joinCompounds(tokens: IpadicFeatures[]): IpadicFeatures[] {
  const out: IpadicFeatures[] = []
  for (let i = 0; i < tokens.length; i++) {
    let joined: IpadicFeatures | null = null
    let text = ''
    for (let j = i; j < tokens.length && text.length < LONGEST_COMPOUND; j++) {
      text += tokens[j]!.surface_form
      if (j > i && COMPOUND_READINGS[text]) {
        const reading = COMPOUND_READINGS[text]!
        joined = {
          ...tokens[i]!,
          surface_form: text,
          basic_form: text,
          reading,
          pronunciation: reading,
          pos: '名詞',
          pos_detail_1: '一般',
        }
        // Keep looking for a longer match (二十 + 日 → 二十日)
        tokens.splice(i, j - i + 1, joined)
        text = joined.surface_form
        j = i
      }
    }
    out.push(joined ?? tokens[i]!)
  }
  return out
}

/** What a character of the line is read as: kana, fixed romaji (particles), or itself */
type CharReading = { kana: string } | { romaji: string } | { raw: string }

const PARTICLE_ROMAJI: Record<string, string> = { は: 'wa', へ: 'e', を: 'o' }
const PUNCTUATION: Record<string, string> = {
  '、': ',',
  '。': '.',
  '！': '!',
  '？': '?',
  '「': '"',
  '」': '"',
  '『': '"',
  '』': '"',
  '～': '~',
  '〜': '~',
  '・': ' ',
  '…': '...',
  '（': '(',
  '）': ')',
  '：': ':',
  '　': ' ',
}
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const tokenReading = (t: IpadicFeatures) =>
  t.reading && t.reading !== '*'
    ? t.reading
    : [...t.surface_form].every(isKana)
      ? toKatakana(t.surface_form)
      : ''

/** A kanji's own reading on its own, for sharing a word's reading out between its kanji */
const singleReadings = new Map<string, string>()
function readingAlone(tokenizer: Tokenizer<IpadicFeatures>, kanji: string): string {
  let r = singleReadings.get(kanji)
  if (r === undefined) {
    const t = tokenizer.tokenize(kanji)
    r = t.length === 1 && t[0]!.reading && t[0]!.reading !== '*' ? toKatakana(t[0]!.reading) : ''
    singleReadings.set(kanji, r)
  }
  return r
}

const unvoiced = (kana: string) => kana.normalize('NFD').replace(/[\u3099\u309A]/g, '')

/** Splits a run of kanji's reading between them: each kanji's own reading where it fits */
function shareReading(tokenizer: Tokenizer<IpadicFeatures>, kanji: string[], reading: string) {
  const out: string[] = []
  let rest = reading
  for (let i = 0; i < kanji.length - 1; i++) {
    const own = readingAlone(tokenizer, kanji[i]!)
    // The kanji's reading as it is, cut short (夜 よる → よ in 夜空) or before a small っ
    // (一 いち → いっ in 一緒), compared without voicing (人 ひと → びと in 人々)
    const morae = splitMorae(own)
    const candidates = own
      ? [
          own,
          morae.slice(0, -1).join('') + 'ッ',
          morae.length > 1 ? morae.slice(0, -1).join('') : '',
        ]
      : []
    const fit = candidates.find(
      (c) => c && c.length < rest.length && unvoiced(rest).startsWith(unvoiced(c)),
    )
    const fits = fit ? rest.slice(0, fit.length) : undefined
    if (!fits) {
      // Special readings (今日 きょう): share the sounds out evenly
      const morae = splitMorae(rest)
      const n = kanji.length - i
      let at = 0
      for (let j = 0; j < n; j++) {
        const take = Math.floor(morae.length / n) + (j < morae.length % n ? 1 : 0)
        out.push(morae.slice(at, at + take).join(''))
        at += take
      }
      return out
    }
    out.push(fits)
    rest = rest.slice(fits.length)
  }
  out.push(rest)
  return out
}

/** Shares a word's reading out over its characters: kana keep their own, kanji split the rest */
function readCharacters(tokenizer: Tokenizer<IpadicFeatures>, t: IpadicFeatures): CharReading[] {
  const chars = [...t.surface_form]
  if (t.pos === '助詞' && PARTICLE_ROMAJI[t.surface_form])
    return [{ romaji: PARTICLE_ROMAJI[t.surface_form]! }]
  if (t.pos === '記号' || chars.every((c) => !isKana(c) && !/\p{Script=Han}/u.test(c)))
    return chars.map((c) => ({ raw: PUNCTUATION[c] ?? c }))
  const reading = tokenReading(t)
  if (!reading) return chars.map((c) => ({ raw: c }))

  // Runs of kana and of other characters; the kana runs must appear in the reading as they are
  const runs: { kana: boolean; text: string }[] = []
  for (const c of chars) {
    const k = isKana(c)
    if (runs.at(-1)?.kana === k) runs.at(-1)!.text += c
    else runs.push({ kana: k, text: c })
  }
  const pattern = new RegExp(
    '^' + runs.map((r) => (r.kana ? escapeRegExp(toKatakana(r.text)) : '(.+?)')).join('') + '$',
  )
  const match = toKatakana(reading).match(pattern)
  const out: CharReading[] = []
  if (!match) {
    // Readings that don't follow the spelling (rare): the first character takes it all
    chars.forEach((_, i) => out.push({ kana: i === 0 ? reading : '' }))
    return out
  }
  let group = 1
  for (const run of runs) {
    const runChars = [...run.text]
    if (run.kana) {
      for (const c of runChars) out.push({ kana: toKatakana(c) })
      continue
    }
    for (const kana of shareReading(tokenizer, runChars, match[group++]!)) out.push({ kana })
  }
  return out
}

/** Whether a token is written joined to the word before it */
function joinsPrevious(t: IpadicFeatures, prev?: IpadicFeatures): boolean {
  if (!prev || prev.pos === '記号') return false
  // だ, ます, たい... after a verb or adjective; after a noun だ is a word of its own (tenki da)
  if (t.pos === '助動詞')
    return ['動詞', '形容詞', '助動詞'].includes(prev.pos) || prev.surface_form === 'ん'
  // Contractions: 叫んでる, 見てる
  if (t.pos === '動詞' && t.pos_detail_1 === '非自立' && /^[てでテデ]/.test(t.surface_form))
    return prev.pos === '動詞' || prev.pos === '助詞'
  if (
    t.pos === '助詞' &&
    t.pos_detail_1 === '接続助詞' &&
    /^[てでちゃじゃば]+$/.test(t.surface_form)
  )
    return true
  if (t.pos_detail_1 === '接尾') return true
  // The rest of a verb or adjective split by the analyser (e.g. っ + て)
  if (t.pos === '動詞' && t.pos_detail_1 === '非自立' && t.surface_form === 'ちゃ') return true
  return false
}

/** Romaji of a run of character readings; kana next to each other are read together */
function romajiOf(readings: CharReading[], nextKana = '', prev = ''): string {
  let out = ''
  let kana = ''
  const flush = (next: string) => {
    if (kana) out += kanaToRomaji(kana, next, out || prev)
    kana = ''
  }
  for (let i = 0; i < readings.length; i++) {
    const r = readings[i]!
    if ('kana' in r) kana += r.kana
    else {
      flush('romaji' in r ? '' : '')
      out += 'romaji' in r ? r.romaji : r.raw
    }
  }
  flush(nextKana)
  return out
}

export interface JapaneseRomanization {
  /** Romaji for each syllable, lower case */
  syllables: string[]
  /** The whole line, words spaced and the first letter capitalized */
  line: string
}

/** Romanizes a line given as its syllables. Null when the dictionary can't be loaded. */
export async function romanizeJapanese(capsules: string[]): Promise<JapaneseRomanization | null> {
  const tokenizer = await loadJapaneseTokenizer()
  if (!tokenizer) return null
  capsules = capsules.map(normalizeCjk)
  const text = capsules.join('')
  const tokens = joinCompounds(tokenizer.tokenize(text))

  // Readings per character of the line, and the words they belong to
  const perChar: CharReading[] = []
  const words: { readings: CharReading[]; joined: boolean; space: boolean }[] = []
  let prevToken: IpadicFeatures | undefined
  for (const t of tokens) {
    const readings = readCharacters(tokenizer, t)
    const isSpace = /^\s+$/.test(t.surface_form)
    // A particle written as one romaji still stands for each of its characters
    for (let i = 0; i < [...t.surface_form].length; i++)
      perChar.push(readings.length === 1 && i > 0 ? { kana: '' } : (readings[i] ?? { kana: '' }))
    if (isSpace) words.push({ readings: [], joined: false, space: true })
    else words.push({ readings, joined: joinsPrevious(t, prevToken), space: false })
    prevToken = isSpace ? undefined : t
  }

  // Syllables: their characters' readings
  const syllables: string[] = []
  let at = 0
  let prev = ''
  for (const capsule of capsules) {
    const n = [...capsule].length
    const slice = perChar.slice(at, at + n)
    const after = perChar.slice(at + n).find((r) => 'kana' in r && r.kana)
    const romaji = romajiOf(slice, after && 'kana' in after ? after.kana : '', prev)
    const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/u.test(capsule)
    syllables.push(japanese ? romaji.trim().toLowerCase() : '')
    if (romaji.trim()) prev = romaji
    at += n
  }

  // The line: words spaced like Genius, punctuation kept against the word before it
  let line = ''
  for (let i = 0; i < words.length; i++) {
    const w = words[i]!
    if (w.space) {
      if (line && !line.endsWith(' ')) line += ' '
      continue
    }
    const next = words.slice(i + 1).find((x) => x.readings.some((r) => 'kana' in r && r.kana))
    const nextKana = next?.readings.find((r) => 'kana' in r && r.kana)
    const romaji = romajiOf(w.readings, nextKana && 'kana' in nextKana ? nextKana.kana : '', line)
    const isPunct = /^[^\p{L}\p{N}]+$/u.test(romaji)
    const opens = /^["(]$/.test(romaji)
    if (line && !line.endsWith(' ') && !w.joined && (!isPunct || opens)) line += ' '
    line += romaji
  }
  line = line.replace(/\s+/g, ' ').trim()
  return {
    syllables,
    line: line.charAt(0).toUpperCase() + line.slice(1),
  }
}

export interface JapaneseWord {
  /** The word as written */
  text: string
  /** Each character and the kana it is read as ('' when it has no sound of its own) */
  chars: { char: string; kana: string }[]
  /** Spaces, punctuation and Latin words: not read as Japanese */
  plain: boolean
}

/** Splits a line into words (particles and words, as Genius spaces them), with their readings */
export async function analyzeJapanese(text: string): Promise<JapaneseWord[] | null> {
  const tokenizer = await loadJapaneseTokenizer()
  if (!tokenizer) return null
  text = normalizeCjk(text)
  const words: JapaneseWord[] = []
  let prevToken: IpadicFeatures | undefined
  for (const t of joinCompounds(tokenizer.tokenize(text))) {
    const chars = [...t.surface_form]
    const japanese = chars.some((c) => isKana(c) || /\p{Script=Han}|々/u.test(c))
    const readings = japanese
      ? readCharacters(tokenizer, { ...t, pos: t.pos === '助詞' ? '' : t.pos })
      : []
    const entry = chars.map((char, i) => {
      const r = readings[i]
      return { char, kana: r && 'kana' in r ? r.kana : isKana(char) ? toKatakana(char) : '' }
    })
    const last = words.at(-1)
    if (japanese && last && !last.plain && prevToken && joinsPrevious(t, prevToken)) {
      last.text += t.surface_form
      last.chars.push(...entry)
    } else words.push({ text: t.surface_form, chars: entry, plain: !japanese })
    prevToken = /^\s+$/.test(t.surface_form) ? undefined : t
  }
  return words
}
