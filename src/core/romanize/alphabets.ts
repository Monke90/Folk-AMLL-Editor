// Cyrillic (Russian, Ukrainian, Belarusian, Bulgarian, Serbian...) and Greek in Latin letters,
// letter by letter, as they are commonly written in romanized lyrics.

const RUSSIAN: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  // Other Cyrillic alphabets
  і: 'i',
  ї: 'yi',
  є: 'ye',
  ґ: 'g',
  ў: 'w',
  ђ: 'đ',
  ј: 'j',
  љ: 'lj',
  њ: 'nj',
  ћ: 'ć',
  џ: 'dž',
  ѓ: 'gj',
  ќ: 'kj',
  ѕ: 'dz',
}
// Ukrainian spells г as h and и as y
const UKRAINIAN: Record<string, string> = { ...RUSSIAN, г: 'h', и: 'y', х: 'kh', щ: 'shch' }
const VOWEL_BEFORE = /[аеёиоуыэюяіїєaeiouy]$/i

/** Romanizes Cyrillic text, letter by letter; е is "ye" at the start of a word and after a vowel */
export function romanizeCyrillic(text: string, line = text): string {
  const map = /[іїєґ]/i.test(line) ? UKRAINIAN : RUSSIAN
  let out = ''
  const chars = [...text]
  chars.forEach((c, i) => {
    const lower = c.toLowerCase()
    let r = map[lower]
    if (r === undefined) {
      out += c
      return
    }
    const prev = chars[i - 1] ?? ''
    if (
      lower === 'е' &&
      map === RUSSIAN &&
      (i === 0 ? !out : !/\p{L}/u.test(prev) || VOWEL_BEFORE.test(prev))
    )
      r = i === 0 && text !== line ? 'e' : 'ye'
    if (c !== lower && r) r = r[0]!.toUpperCase() + r.slice(1)
    out += r
  })
  return out
}

const GREEK: Record<string, string> = {
  α: 'a',
  β: 'v',
  γ: 'g',
  δ: 'd',
  ε: 'e',
  ζ: 'z',
  η: 'i',
  θ: 'th',
  ι: 'i',
  κ: 'k',
  λ: 'l',
  μ: 'm',
  ν: 'n',
  ξ: 'x',
  ο: 'o',
  π: 'p',
  ρ: 'r',
  σ: 's',
  ς: 's',
  τ: 't',
  υ: 'y',
  φ: 'f',
  χ: 'ch',
  ψ: 'ps',
  ω: 'o',
}
const GREEK_PAIRS: Record<string, string> = {
  ου: 'ou',
  αι: 'ai',
  ει: 'ei',
  οι: 'oi',
  γγ: 'ng',
  γκ: 'gk',
  γξ: 'nx',
  γχ: 'nch',
  μπ: 'mp',
  ντ: 'nt',
}
// αυ / ευ are "av"/"ev" before a voiced sound and a vowel, "af"/"ef" otherwise
const VOICELESS = /[θκξπσςτφχψ]/

/** Romanizes Greek text (ELOT 743, accents left out) */
export function romanizeGreek(text: string): string {
  const plain = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const chars = [...plain]
  let out = ''
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]!
    const lower = c.toLowerCase()
    const upper = c !== lower
    const pair = (lower + (chars[i + 1] ?? '').toLowerCase()) as string
    let r: string | undefined
    if (pair === 'αυ' || pair === 'ευ') {
      const after = (chars[i + 2] ?? '').toLowerCase()
      r = lower === 'α' ? 'a' : 'e'
      r += !after || VOICELESS.test(after) ? 'f' : 'v'
      i++
    } else if (GREEK_PAIRS[pair]) {
      r = GREEK_PAIRS[pair]
      i++
    } else r = GREEK[lower]
    if (r === undefined) {
      out += c
      continue
    }
    out += upper ? r[0]!.toUpperCase() + r.slice(1) : r
  }
  return out
}

export const hasCyrillic = (s: string) => /\p{Script=Cyrillic}/u.test(s)
export const hasGreek = (s: string) => /\p{Script=Greek}/u.test(s)
