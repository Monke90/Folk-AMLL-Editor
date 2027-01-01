/**
 * Splitting one word (syllable) into several, for the Edit tab's right-click menu and the
 * Split Word dialog. The pieces share the word's time in proportion to their length, the
 * same way the ` key splits at the cursor.
 */
import { nextTick, shallowRef } from 'vue'

import engines, { type EngineKey } from '@core/syllabify'
import type { Syllabify } from '@core/syllabify'
import type { LyricLine, LyricSyllable } from '@core/types'

import { useCoreStore, useRuntimeStore, useStaticStore } from '@states/stores'

import { detectSyllabifyEngine } from '@ui/sidebar/tabs/syllabify/detect'

/** The word the Split Word dialog works on */
export const splitTarget = shallowRef<{ line: LyricLine; syllable: LyricSyllable } | null>(null)

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

/** Where each character starts, so a cut never falls inside an emoji or an accented letter */
export function charStarts(text: string): number[] {
  return [...graphemes.segment(text)].map((s) => s.index)
}

/** The word without the spaces around it, and where that part starts and ends */
function core(text: string) {
  const start = text.length - text.trimStart().length
  const end = text.trimEnd().length
  return { start, end: Math.max(start, end), word: text.slice(start, Math.max(start, end)) }
}

/** Cuts that split a word into pieces: sorted, inside the word, on character boundaries */
export function cleanCuts(text: string, cuts: Iterable<number>): number[] {
  const { start, end } = core(text)
  const ok = new Set(charStarts(text))
  return [...new Set(cuts)].filter((c) => c > start && c < end && ok.has(c)).sort((a, b) => a - b)
}

export function piecesOf(text: string, cuts: readonly number[]): string[] {
  const { start, end } = core(text)
  const bounds = [start, ...cleanCuts(text, cuts), end]
  const pieces = bounds.slice(1).map((b, i) => text.slice(bounds[i], b))
  // The spaces around the word stay with the first and last pieces
  pieces[0] = text.slice(0, start) + pieces[0]
  pieces[pieces.length - 1] += text.slice(end)
  return pieces
}

/** A cut after every letter */
export function letterCuts(text: string): number[] {
  const { start, end, word } = core(text)
  // Spaces inside the word stay with the letter before them
  return charStarts(word)
    .map((i) => i + start)
    .filter((c) => c > start && c < end && !/\s/.test(text[c]!))
}

/** The syllable engine for this song: the one picked in the Syllabify panel, else detected */
function pickEngine(): Syllabify.EngineWithKey | undefined {
  const coreStore = useCoreStore()
  let key = readJson<EngineKey | null>('folk-syllabify-engine', null) ?? undefined
  if (!key) {
    const lyrics = coreStore.lyricLines
      .slice(0, 80)
      .map((l) => l.syllables.map((s) => s.text).join(''))
      .join('\n')
    key = detectSyllabifyEngine(lyrics)
  }
  // The Japanese dictionary engines download a large dictionary; a single word uses kana rules
  if (key === 'jaSounds' || key === 'jaWords') key = 'jaBasic'
  if (key === 'none') key = 'prosodic'
  return engines.find((e) => e.key === key) ?? engines.find((e) => e.key === 'prosodic')
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

/** Where the song's syllable engine (and the user's own rules) would split this word */
export async function syllableCuts(text: string): Promise<number[]> {
  const { start, word } = core(text)
  if (charStarts(word).length < 2) return []
  const engine = pickEngine()
  if (!engine) return []
  const rules = readJson<Syllabify.Rewrite[]>('folk-syllabify-rules', []).filter((r) =>
    r.target?.trim(),
  )
  const caseSensitive = readJson('folk-syllabify-case-sensitive', false)
  try {
    const [result] = await engine.processor([word], rules, caseSensitive)
    const parts = (result ?? []).map((s) => (typeof s === 'string' ? s : s.text))
    if (parts.join('') !== word) return []
    const cuts: number[] = []
    let at = start
    for (const p of parts.slice(0, -1)) cuts.push((at += p.length))
    return cleanCuts(text, cuts)
  } catch {
    return []
  }
}

/**
 * Splits one syllable at the cuts (offsets into its text). Returns the new syllables, or
 * nothing when there is nothing to cut.
 */
export function splitSyllable(
  line: LyricLine,
  syllable: LyricSyllable,
  cuts: readonly number[],
): LyricSyllable[] {
  const coreStore = useCoreStore()
  const at = line.syllables.indexOf(syllable)
  const clean = cleanCuts(syllable.text, cuts)
  if (at < 0 || !clean.length) return []
  const pieces = piecesOf(syllable.text, clean)
  const { startTime, endTime } = syllable
  const timed = endTime > startTime
  const total = pieces.reduce((n, p) => n + p.trim().length, 0) || 1
  let used = 0
  const { id: _id, ...rest } = syllable
  const made = pieces.map((text, i) => {
    const from = timed ? startTime + Math.round(((endTime - startTime) * used) / total) : startTime
    used += text.trim().length
    const to =
      i === pieces.length - 1
        ? endTime
        : timed
          ? startTime + Math.round(((endTime - startTime) * used) / total)
          : endTime
    return coreStore.newSyllable({
      ...rest,
      text,
      startTime: from,
      endTime: to,
      // The reading belongs to the whole word; it stays with its first piece
      romanization: i === 0 ? syllable.romanization : '',
      bookmarked: i === 0 ? syllable.bookmarked : false,
    })
  })
  line.syllables.splice(at, 1, ...made)
  return made
}

/** Splits and selects the new pieces, with the cursor in the last one when asked */
export function splitAndSelect(
  line: LyricLine,
  syllable: LyricSyllable,
  cuts: readonly number[],
  focus = false,
) {
  const made = splitSyllable(line, syllable, cuts)
  if (!made.length) return made
  useRuntimeStore().selectLineSyl(line, ...made)
  if (focus) {
    const last = made[made.length - 1]!
    void nextTick(() => useStaticStore().syllableHooks.get(last.id)?.focusInput(0))
  }
  return made
}

/** Splits every given syllable into syllables with the song's engine */
export async function splitIntoSyllables(targets: { line: LyricLine; syllable: LyricSyllable }[]) {
  const made: LyricSyllable[] = []
  // Each word is split on its own; later ones keep their place as earlier ones grow
  for (const { line, syllable } of targets) {
    made.push(...splitSyllable(line, syllable, await syllableCuts(syllable.text)))
  }
  if (made.length) useRuntimeStore().selectSyllable(...made)
  return made.length
}

/** The offset in an input's text nearest to a point on screen */
export function offsetAtPoint(input: HTMLInputElement, clientX: number): number {
  const style = getComputedStyle(input)
  const rect = input.getBoundingClientRect()
  const x =
    clientX -
    rect.left -
    parseFloat(style.paddingLeft) -
    parseFloat(style.borderLeftWidth) +
    input.scrollLeft
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return -1
  ctx.font = style.font || `${style.fontSize} ${style.fontFamily}`
  const spacing = parseFloat(style.letterSpacing) || 0
  const text = input.value
  let best = 0
  let bestGap = Infinity
  for (const i of [...charStarts(text), text.length]) {
    const w = ctx.measureText(text.slice(0, i)).width + spacing * i
    const gap = Math.abs(w - x)
    if (gap < bestGap) [best, bestGap] = [i, gap]
  }
  return best
}
