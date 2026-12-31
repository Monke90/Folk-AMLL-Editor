// Kana to Hepburn romaji, written the way Genius writes romanized Japanese lyrics:
// no macrons (long vowels are spelled as they are written, とう → tou, ー repeats the vowel),
// っ doubles the next consonant, and ん is plain n.

const toKatakana = (s: string) =>
  s.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))

const BASE: Record<string, string> = {
  ア: 'a',
  イ: 'i',
  ウ: 'u',
  エ: 'e',
  オ: 'o',
  カ: 'ka',
  キ: 'ki',
  ク: 'ku',
  ケ: 'ke',
  コ: 'ko',
  ガ: 'ga',
  ギ: 'gi',
  グ: 'gu',
  ゲ: 'ge',
  ゴ: 'go',
  サ: 'sa',
  シ: 'shi',
  ス: 'su',
  セ: 'se',
  ソ: 'so',
  ザ: 'za',
  ジ: 'ji',
  ズ: 'zu',
  ゼ: 'ze',
  ゾ: 'zo',
  タ: 'ta',
  チ: 'chi',
  ツ: 'tsu',
  テ: 'te',
  ト: 'to',
  ダ: 'da',
  ヂ: 'ji',
  ヅ: 'zu',
  デ: 'de',
  ド: 'do',
  ナ: 'na',
  ニ: 'ni',
  ヌ: 'nu',
  ネ: 'ne',
  ノ: 'no',
  ハ: 'ha',
  ヒ: 'hi',
  フ: 'fu',
  ヘ: 'he',
  ホ: 'ho',
  バ: 'ba',
  ビ: 'bi',
  ブ: 'bu',
  ベ: 'be',
  ボ: 'bo',
  パ: 'pa',
  ピ: 'pi',
  プ: 'pu',
  ペ: 'pe',
  ポ: 'po',
  マ: 'ma',
  ミ: 'mi',
  ム: 'mu',
  メ: 'me',
  モ: 'mo',
  ヤ: 'ya',
  ユ: 'yu',
  ヨ: 'yo',
  ラ: 'ra',
  リ: 'ri',
  ル: 'ru',
  レ: 're',
  ロ: 'ro',
  ワ: 'wa',
  ヰ: 'i',
  ヱ: 'e',
  ヲ: 'o',
  ン: 'n',
  ヴ: 'vu',
  ァ: 'a',
  ィ: 'i',
  ゥ: 'u',
  ェ: 'e',
  ォ: 'o',
  ャ: 'ya',
  ュ: 'yu',
  ョ: 'yo',
  ヮ: 'wa',
  ヵ: 'ka',
  ヶ: 'ke',
}

// Two-kana sounds: a kana followed by a small one
const DIGRAPHS: Record<string, string> = {
  キャ: 'kya',
  キュ: 'kyu',
  キョ: 'kyo',
  ギャ: 'gya',
  ギュ: 'gyu',
  ギョ: 'gyo',
  シャ: 'sha',
  シュ: 'shu',
  ショ: 'sho',
  シェ: 'she',
  ジャ: 'ja',
  ジュ: 'ju',
  ジョ: 'jo',
  ジェ: 'je',
  チャ: 'cha',
  チュ: 'chu',
  チョ: 'cho',
  チェ: 'che',
  ヂャ: 'ja',
  ヂュ: 'ju',
  ヂョ: 'jo',
  ニャ: 'nya',
  ニュ: 'nyu',
  ニョ: 'nyo',
  ヒャ: 'hya',
  ヒュ: 'hyu',
  ヒョ: 'hyo',
  ビャ: 'bya',
  ビュ: 'byu',
  ビョ: 'byo',
  ピャ: 'pya',
  ピュ: 'pyu',
  ピョ: 'pyo',
  ミャ: 'mya',
  ミュ: 'myu',
  ミョ: 'myo',
  リャ: 'rya',
  リュ: 'ryu',
  リョ: 'ryo',
  ファ: 'fa',
  フィ: 'fi',
  フェ: 'fe',
  フォ: 'fo',
  フュ: 'fyu',
  ティ: 'ti',
  トゥ: 'tu',
  ディ: 'di',
  ドゥ: 'du',
  デュ: 'dyu',
  テュ: 'tyu',
  ウィ: 'wi',
  ウェ: 'we',
  ウォ: 'wo',
  ヴァ: 'va',
  ヴィ: 'vi',
  ヴェ: 've',
  ヴォ: 'vo',
  ツァ: 'tsa',
  ツィ: 'tsi',
  ツェ: 'tse',
  ツォ: 'tso',
  イェ: 'ye',
  クァ: 'kwa',
  グァ: 'gwa',
}

const SMALL = new Set([...'ァィゥェォャュョヮ'])
const VOWELS = /[aeiou]$/

/** Splits kana into its sounds (morae): ッ, ン and ー are sounds of their own */
export function splitMorae(kana: string): string[] {
  const k = toKatakana(kana)
  const out: string[] = []
  for (let i = 0; i < k.length; i++) {
    const pair = k.slice(i, i + 2)
    if (pair.length === 2 && SMALL.has(pair[1]!) && DIGRAPHS[pair]) {
      out.push(pair)
      i++
    } else out.push(k[i]!)
  }
  return out
}

export const isKana = (c: string) => /[\u3041-\u3096\u30A1-\u30FA\u30FC]/.test(c)

/**
 * Romaji for kana. `next` is the kana that follows (for a trailing っ) and `prev` the romaji
 * before it (for a leading ー), when the kana is part of something longer.
 */
export function kanaToRomaji(kana: string, next = '', prev = ''): string {
  const morae = splitMorae(kana)
  const nextMorae = splitMorae(next)
  let out = ''
  for (let i = 0; i < morae.length; i++) {
    const m = morae[i]!
    if (m === 'ッ' || m === 'っ') {
      const following = morae[i + 1] ?? nextMorae[0]
      const r = following ? (DIGRAPHS[following] ?? BASE[following] ?? '') : ''
      // っち → tchi, as Hepburn writes it
      out += r.startsWith('ch') ? 't' : (r.match(/^[bcdfghjklmnpqrstvwxyz]/)?.[0] ?? '')
      continue
    }
    if (m === 'ー') {
      const before = (out || prev).match(VOWELS)?.[0]
      out += before ?? ''
      continue
    }
    const r = DIGRAPHS[m] ?? BASE[m]
    out += r ?? m
  }
  return out
}

export { toKatakana }
