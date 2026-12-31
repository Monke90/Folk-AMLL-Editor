import type { EngineKey } from '@core/syllabify'

/**
 * Picks a syllabify engine from the lyrics' script, then from common words, after
 * bob's TTML-Editor (AGPL-3.0). It needs no language library: it only has to choose
 * between the few engines Folk has.
 */
export function detectSyllabifyEngine(text: string): EngineKey | undefined {
  // Section labels like [Verse 1: Name] say nothing about the language
  const t = text.replace(/\[[^\]]*\]/g, ' ').trim()
  if (!t) return undefined
  const count = (re: RegExp) => t.match(re)?.length ?? 0

  if (count(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu)) return 'jaSounds'
  if (count(/\p{Script=Cyrillic}/gu) > 3) return 'syllabify'
  if (count(/\p{Script=Han}/gu) > 3 || count(/\p{Script=Hangul}/gu) > 3) return 'basic'

  const latin = count(/[a-z]/gi)
  if (latin < 10) return undefined
  const words = t.toLowerCase().match(/\p{L}+/gu) ?? []
  const share = (list: Set<string>) => words.filter((w) => list.has(w)).length / words.length

  // Spanish and French each need their own letters and enough of their common words
  if (/[ñ¿¡]/i.test(t) || (share(SPANISH) > 0.12 && /[áéíóú]/i.test(t))) return 'silabas'
  if (/[œç]|[àâêîôûù]/i.test(t) && share(FRENCH) > 0.12) return 'syllabifyFr'
  return 'prosodic'
}

const SPANISH = new Set(
  'el la los las que de y en un una por con no se mi tu te me lo es para como pero más yo eres quiero amor corazón'.split(
    ' ',
  ),
)
const FRENCH = new Set(
  'le la les de des et un une je tu il elle nous vous que qui pas ne est dans pour avec mon ma mes ton ta toi moi'.split(
    ' ',
  ),
)
