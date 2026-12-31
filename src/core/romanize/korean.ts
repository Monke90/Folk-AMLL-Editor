// Korean in Revised Romanization, written as the words are pronounced (좋아 → joa, 같이 → gachi,
// 합니다 → hamnida), each syllable keeping the sounds it is sung with.

const INITIALS = [
  'g',
  'kk',
  'n',
  'd',
  'tt',
  'r',
  'm',
  'b',
  'pp',
  's',
  'ss',
  '',
  'j',
  'jj',
  'ch',
  'k',
  't',
  'p',
  'h',
]
const VOWELS = [
  'a',
  'ae',
  'ya',
  'yae',
  'eo',
  'e',
  'yeo',
  'ye',
  'o',
  'wa',
  'wae',
  'oe',
  'yo',
  'u',
  'wo',
  'we',
  'wi',
  'yu',
  'eu',
  'ui',
  'i',
]

// Finals by index: [what is heard at the end of a syllable, what stays when the last
// consonant moves on to a following vowel, the consonant that moves]
const FINALS: [string, string, string][] = [
  ['', '', ''],
  ['k', '', 'g'],
  ['k', '', 'kk'],
  ['k', 'k', 's'],
  ['n', '', 'n'],
  ['n', 'n', 'j'],
  ['n', '', 'n'],
  ['t', '', 'd'],
  ['l', '', 'r'],
  ['k', 'l', 'g'],
  ['m', 'l', 'm'],
  ['l', 'l', 'b'],
  ['l', 'l', 's'],
  ['l', 'l', 't'],
  ['p', 'l', 'p'],
  ['l', '', 'r'],
  ['m', '', 'm'],
  ['p', '', 'b'],
  ['p', 'p', 's'],
  ['t', '', 's'],
  ['t', '', 'ss'],
  ['ng', 'ng', ''],
  ['t', '', 'j'],
  ['t', '', 'ch'],
  ['k', '', 'k'],
  ['t', '', 't'],
  ['p', '', 'p'],
  ['t', '', ''],
]
const F_H = 27 // ㅎ
const F_LH = 15 // ㅀ
const F_NH = 6 // ㄶ
const I_SILENT = 11 // ㅇ
const I_H = 18
const I_N = 2
const I_R = 5
const I_M = 6
const V_I = 20 // ㅣ

interface Syllable {
  initial: number
  vowel: number
  final: number
}
const decompose = (c: string): Syllable | null => {
  const code = c.charCodeAt(0) - 0xac00
  if (code < 0 || code > 11171) return null
  return { initial: Math.floor(code / 588), vowel: Math.floor((code % 588) / 28), final: code % 28 }
}

/** Romanizes a run of Hangul (one word, no spaces), giving one reading per syllable */
function romanizeWord(chars: Syllable[]): string[] {
  const onset = chars.map((s) => INITIALS[s.initial]!)
  const coda = chars.map((s) => FINALS[s.final]![0])
  for (let i = 0; i < chars.length; i++) {
    const s = chars[i]!
    const next = chars[i + 1]
    if (!next || s.final === 0) continue
    const [heard, stays, moves] = FINALS[s.final]!
    if (next.initial === I_SILENT) {
      // The final consonant is carried over to the vowel: 읽어 il-geo, 좋아 jo-a, 같이 ga-chi
      if (s.final === 21) continue // ㅇ stays: 사랑이 sa-rang-i
      coda[i] = stays
      let carried =
        s.final === F_H || s.final === F_LH || s.final === F_NH ? (stays ? '' : moves) : moves
      if (s.final === F_NH) [coda[i], carried] = ['', 'n']
      if (s.final === F_LH) [coda[i], carried] = ['', 'r']
      if (next.vowel === V_I && carried === 'd') carried = 'j'
      if (next.vowel === V_I && carried === 't') carried = 'ch'
      onset[i + 1] = carried
      continue
    }
    if (next.initial === I_H) {
      // ㄱㄷㅂㅈ with ㅎ become aspirated: 축하 chu-ka, 입학 i-pak
      const asp: Record<string, string> = { k: 'k', t: 't', p: 'p' }
      if (asp[heard] && s.final !== F_H) {
        coda[i] = stays === 'l' ? 'l' : ''
        onset[i + 1] = s.final === 22 ? 'ch' : asp[heard]!
      }
      continue
    }
    if (s.final === F_H || s.final === F_NH || s.final === F_LH) {
      // ㅎ with ㄱㄷㅈ becomes aspirated: 좋다 jo-ta, 놓고 no-ko, 많다 man-ta
      const asp: Record<number, string> = { 0: 'k', 3: 't', 12: 'ch' }
      if (asp[next.initial] !== undefined) {
        coda[i] = s.final === F_H ? '' : s.final === F_NH ? 'n' : 'l'
        onset[i + 1] = asp[next.initial]!
      } else if (s.final === F_H) coda[i] = next.initial === I_N ? 'n' : ''
      continue
    }
    if (next.initial === I_N || next.initial === I_M) {
      // Nasalized: 작년 jang-nyeon, 있는 in-neun, 합니다 ham-ni-da
      if (heard === 'k') coda[i] = 'ng'
      else if (heard === 't') coda[i] = 'n'
      else if (heard === 'p') coda[i] = 'm'
      else if (heard === 'l' && next.initial === I_N) onset[i + 1] = 'l' // 설날 seol-lal
      continue
    }
    if (next.initial === I_R) {
      if (heard === 'n' || heard === 'l') {
        coda[i] = 'l'
        onset[i + 1] = 'l' // 신라 sil-la, 별로 byeol-lo
      } else {
        onset[i + 1] = 'n' // 종로 jong-no, 음력 eum-nyeok
        if (heard === 'k') coda[i] = 'ng' // 독립 dong-nip
        if (heard === 'p') coda[i] = 'm'
      }
    }
  }
  return chars.map((s, i) => onset[i]! + VOWELS[s.vowel]! + coda[i]!)
}

/** One reading per character of the text: Hangul syllables romanized, everything else kept */
export function romanizeKoreanChars(text: string): string[] {
  const chars = [...text]
  const out = chars.map((c) => c)
  for (let i = 0; i < chars.length; ) {
    if (!decompose(chars[i]!)) {
      i++
      continue
    }
    let j = i
    const word: Syllable[] = []
    while (j < chars.length && decompose(chars[j]!)) word.push(decompose(chars[j++]!)!)
    romanizeWord(word).forEach((r, k) => (out[i + k] = r))
    i = j
  }
  return out
}

export const hasHangul = (s: string) => /\p{Script=Hangul}/u.test(s)
