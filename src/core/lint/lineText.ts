import type { LyricLine, LyricSyllable } from '@core/types'

/**
 * A line's text as one string, with a way back from each character to the word
 * (syllable) it belongs to. Rules search the whole line, then mark and fix the
 * words that a match covers.
 */
export interface LineText {
  text: string
  /** For each character of `text`, the index of its syllable in `line.syllables` */
  owner: number[]
}

export function lineText(line: LyricLine): LineText {
  let text = ''
  const owner: number[] = []
  line.syllables.forEach((syl, i) => {
    text += syl.text
    for (let k = 0; k < syl.text.length; k++) owner.push(i)
  })
  return { text, owner }
}

/** The syllables that characters `start` to `end` (exclusive) belong to, without spaces-only ones */
export function syllablesIn(line: LyricLine, lt: LineText, start: number, end: number) {
  const seen = new Set<number>()
  for (let i = Math.max(0, start); i < Math.min(end, lt.owner.length); i++) seen.add(lt.owner[i]!)
  const syls = [...seen].sort((a, b) => a - b).map((i) => line.syllables[i]!)
  const visible = syls.filter((s) => s.text.trim())
  return visible.length ? visible : syls
}

/**
 * Replace characters `start` to `end` of the line's text. The new text goes into
 * the syllable where the span starts; characters of the span in later syllables
 * are taken out of them. A syllable left with no text at all is removed, so a fix
 * never leaves an empty word behind.
 */
export function replaceSpan(line: LyricLine, start: number, end: number, replacement: string) {
  let pos = 0
  let inserted = false
  const emptied = new Set<LyricSyllable>()
  for (const syl of line.syllables) {
    const from = pos
    const to = pos + syl.text.length
    pos = to
    const touches =
      start === end ? !inserted && from <= start && start <= to : from < end && to > start
    if (!touches) continue
    const a = Math.max(start, from) - from
    const b = Math.min(end, to) - from
    syl.text = syl.text.slice(0, a) + (inserted ? '' : replacement) + syl.text.slice(b)
    inserted = true
    if (syl.text.length === 0) emptied.add(syl)
  }
  if (emptied.size) {
    const kept = line.syllables.filter((s) => !emptied.has(s))
    line.syllables.splice(0, line.syllables.length, ...kept)
  }
}

/** Every match of a global regex in the text, with its position */
export function* matches(text: string, re: RegExp) {
  const g = re.global ? re : new RegExp(re.source, re.flags + 'g')
  g.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = g.exec(text))) {
    yield m
    if (m[0].length === 0) g.lastIndex++
  }
}

/** A word is untimed when both its times are still 0 */
export const isUntimed = (s: { startTime: number; endTime: number }) =>
  s.startTime === 0 && s.endTime === 0

export const hasText = (s: LyricSyllable) => s.text.trim().length > 0
