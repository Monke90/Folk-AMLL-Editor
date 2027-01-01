/**
 * Makes the editor match a Genius line: a word, the punctuation of a word, a whole line, a line
 * that is missing, one that is in the wrong place, or one Genius doesn't have.
 *
 * Changes are made to the text inside the syllables, so a word that stays keeps its syllables and
 * timing. Whole new words get syllables of their own, with no length yet, at the spot they go;
 * time them afterwards as usual.
 */
import type { LyricLine, LyricSyllable } from '@core/types'

import { useCoreStore } from '@states/stores'

import { type Gap, diffWords, normalizeWord, tokenize, unbracket } from './compare'

/** Where each syllable's text sits in the lines' text put together */
interface Piece {
  line: LyricLine
  syl: LyricSyllable
  start: number
  end: number
}

/** The lines' text, a main line and its background line separated by a space */
function layout(lines: LyricLine[]) {
  const pieces: Piece[] = []
  let text = ''
  lines.forEach((line, i) => {
    if (i) text += ' '
    for (const syl of line.syllables) {
      pieces.push({ line, syl, start: text.length, end: text.length + syl.text.length })
      text += syl.text
    }
  })
  return { text, pieces }
}

const newSyl = (text: string, time: number) =>
  useCoreStore().newSyllable({ text, startTime: time, endTime: time })

function removeSyl(p: Piece) {
  const i = p.line.syllables.indexOf(p.syl)
  if (i >= 0) p.line.syllables.splice(i, 1)
}

/** Puts `insert` where characters [start, end) of the lines' text are */
function replaceRange(lines: LyricLine[], start: number, end: number, insert: string) {
  const { pieces } = layout(lines)
  const hit = pieces.filter((p) => p.end > start && p.start < end)
  if (!hit.length) return
  const first = hit[0]!
  const last = hit.at(-1)!
  const a = start - first.start
  if (first === last) {
    first.syl.text = first.syl.text.slice(0, a) + insert + first.syl.text.slice(end - first.start)
  } else {
    first.syl.text = first.syl.text.slice(0, a) + insert
    const rest = last.syl.text.slice(end - last.start)
    for (const p of hit.slice(1)) {
      if (p === last && rest.trim()) continue
      // A syllable taken in whole gives its time to the first one, on the same line
      if (p.line === first.line) first.syl.endTime = Math.max(first.syl.endTime, p.syl.endTime)
      removeSyl(p)
    }
    if (rest.trim()) last.syl.text = rest
    else first.syl.text += rest
  }
  if (!first.syl.text.trim()) removeSyl(first)
}

/** Adds whole words after the editor word ending at `at` (or before the one starting there) */
function insertWords(lines: LyricLine[], at: number, words: string[], before: boolean) {
  const { pieces } = layout(lines)
  if (!pieces.length) {
    const line = lines[0]
    if (line)
      line.syllables.push(
        ...words.map((w, i) => newSyl(i < words.length - 1 ? w + ' ' : w, line.startTime)),
      )
    return
  }
  if (before) {
    const p = pieces.find((q) => q.start <= at && q.end > at) ?? pieces[0]!
    if (at !== p.start) return replaceRange(lines, at, at, words.join(' ') + ' ')
    const i = p.line.syllables.indexOf(p.syl)
    p.line.syllables.splice(i, 0, ...words.map((w) => newSyl(w + ' ', p.syl.startTime)))
    return
  }
  const p = pieces.find((q) => q.start < at && q.end >= at) ?? pieces.at(-1)!
  const local = at - p.start
  // Inside a syllable (a character of Japanese, say): into its text
  if (p.syl.text.slice(local).trim()) return replaceRange(lines, at, at, ' ' + words.join(' '))
  const lineEnd = !/\s$/.test(p.syl.text)
  if (lineEnd) p.syl.text += ' '
  const added = words.map((w, i) =>
    newSyl(lineEnd && i === words.length - 1 ? w : w + ' ', p.syl.endTime),
  )
  p.line.syllables.splice(p.line.syllables.indexOf(p.syl) + 1, 0, ...added)
}

/** Genius's word, with the editor word's brackets kept (a background line writes them or not) */
function keepBrackets(editorWord: string, geniusWord: string) {
  const open = /^[([]*/.exec(editorWord)![0]
  const close = /[)\]]*$/.exec(editorWord)![0]
  return open + unbracket(geniusWord) + close
}

function applyGap(lines: LyricLine[], gap: Gap, genius: string[]) {
  const { text } = layout(lines)
  const editor = tokenize(text)
  // Words added to a main line plus its background line lose Genius's brackets
  const word = (g: number) => (lines.length > 1 ? unbracket(genius[g]!) : genius[g]!)
  if (gap.punct) {
    const e = editor[gap.e[0]!]!
    return replaceRange(lines, e.start, e.end, keepBrackets(e.text, genius[gap.g[0]!]!))
  }
  const words = gap.g.map(word).filter((w) => normalizeWord(w))
  if (!gap.e.length) {
    if (!words.length) return
    if (gap.after >= 0) return insertWords(lines, editor[gap.after]!.end, words, false)
    return insertWords(lines, editor[0]?.start ?? 0, words, true)
  }
  const from = editor[gap.e[0]!]!
  const to = editor[gap.e.at(-1)!]!
  if (words.length) return replaceRange(lines, from.start, to.end, words.join(' '))
  // Removing words: take a space with them
  let start = from.start
  let end = to.end
  if (/\s/.test(text[end] ?? '')) end++
  else if (/\s/.test(text[start - 1] ?? '')) start--
  replaceRange(lines, start, end, '')
}

function editorLines(ids: string[]) {
  const all = useCoreStore().lyricLines
  return ids.map((id) => all.find((l) => l.id === id)).filter((l): l is LyricLine => !!l)
}

function geniusWords(text: string) {
  return tokenize(text).map((t) => t.text)
}

/** Applies one difference (by its number, as compareWithEditor numbers them) */
export function applyGeniusGap(geniusText: string, editorIds: string[], gapIndex: number) {
  const lines = editorLines(editorIds)
  const genius = geniusWords(geniusText)
  const gaps = diffWords(
    genius,
    tokenize(layout(lines).text).map((t) => t.text),
  )
  const gap = gaps[gapIndex]
  if (gap) applyGap(lines, gap, genius)
}

/** Makes the editor's line read like Genius's, every difference at once */
export function applyGeniusLine(geniusText: string, editorIds: string[]) {
  const lines = editorLines(editorIds)
  const genius = geniusWords(geniusText)
  const gaps = diffWords(
    genius,
    tokenize(layout(lines).text).map((t) => t.text),
  )
  // From the end, so the earlier places don't move
  for (const gap of gaps.reverse()) applyGap(lines, gap, genius)
}

/** Adds a line Genius has and the editor lacks, at `index`, timed in the gap that's there */
export function insertGeniusLine(geniusText: string, index: number) {
  const core = useCoreStore()
  const prev = core.lyricLines[index - 1]
  const next = core.lyricLines[index]
  const start = prev?.endTime ?? 0
  const end = Math.max(start, next?.startTime ?? start)
  const words = geniusWords(geniusText)
  const step = words.length ? (end - start) / words.length : 0
  const line = core.newLine({ startTime: start, endTime: end })
  line.syllables.push(
    ...words.map((w, i) =>
      core.newSyllable({
        text: i < words.length - 1 ? w + ' ' : w,
        startTime: Math.round(start + step * i),
        endTime: Math.round(start + step * (i + 1)),
      }),
    ),
  )
  core.lyricLines.splice(index, 0, line)
  return line
}

/** Moves an editor line (with the background line after it) to `index` */
export function moveLine(id: string, index: number) {
  const all = useCoreStore().lyricLines
  const from = all.findIndex((l) => l.id === id)
  if (from < 0) return
  const count = all[from + 1]?.background && !all[from]!.background ? 2 : 1
  const moved = all.splice(from, count)
  all.splice(from < index ? index - count : index, 0, ...moved)
}

/** Removes editor lines Genius doesn't have */
export function removeLines(...ids: string[]) {
  const core = useCoreStore()
  core.deleteLine(...editorLines(ids))
}
