/**
 * Replaces look-alike characters with the ones dictionaries know, one character for one so
 * syllable positions stay put. Some lyric sources write 二人 with Kangxi radicals (⼆⼈, U+2F06
 * U+2F08) or use half-width katakana; NFKC maps each of those to its usual form.
 */
export function normalizeCjk(text: string): string {
  let out = ''
  for (const ch of text) {
    const code = ch.codePointAt(0)!
    // Kangxi radicals, CJK radicals supplement, CJK compatibility ideographs, half-width forms
    const lookAlike =
      (code >= 0x2e80 && code <= 0x2fdf) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xff61 && code <= 0xff9f)
    if (!lookAlike) {
      out += ch
      continue
    }
    const n = ch.normalize('NFKC')
    out += [...n].length === 1 ? n : ch
  }
  return out
}
