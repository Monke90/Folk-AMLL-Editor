// The word checks (untimed, ends before it starts, outside its line) follow
// detect-word-timing-problems.ts from spicylyrics/ttml-tool (AGPL-3.0), adapted
// to Folk's line and syllable model.
import { t } from '@i18n'

import type { LyricLine, LyricSyllable } from '@core/types'

import { alignLineTime } from '@utils/alignLineSylTime'

import { hasText, isUntimed } from '../lineText'
import type { LintRule, RawIssue } from '../types'

const tr = t.lint.rules

/** Gaps up to this long between two words are almost certainly meant to touch */
const TINY_GAP_MS = 40

const lineIsTimed = (line: LyricLine) => !isUntimed(line) && line.endTime > line.startTime

/** Words with text, and the timed ones among them */
function words(line: LyricLine) {
  const all = line.syllables.filter(hasText)
  return { all, timed: all.filter((w) => !isUntimed(w)) }
}

/** A line written as one block of text with one timing, not word by word */
export function isLineSynced(line: LyricLine) {
  const { all } = words(line)
  return all.length === 1 && /\S\s+\S/.test(all[0]!.text.trim())
}

function eachTimingLine(
  lines: readonly LyricLine[],
  fn: (line: LyricLine, lineNumber: number) => void,
) {
  lines.forEach((line, i) => {
    if (line.ignoreInTiming) return
    fn(line, i + 1)
  })
}

/** Consecutive timed word pairs in a line */
function pairs(line: LyricLine) {
  const { timed } = words(line)
  const out: [LyricSyllable, LyricSyllable][] = []
  for (let i = 0; i + 1 < timed.length; i++) out.push([timed[i]!, timed[i + 1]!])
  return out
}

export const timingRules: LintRule[] = [
  {
    id: 'wordUntimed',
    category: 'timing',
    defaultSeverity: 'error',
    check: ({ lines }) => {
      const issues: RawIssue[] = []
      eachTimingLine(lines, (line, lineNumber) => {
        const { all, timed } = words(line)
        // A line with no timing at all is counted by linesUnsynced instead
        if (timed.length === 0) return
        for (const w of all)
          if (isUntimed(w))
            issues.push({
              message: tr.wordUntimed.message(),
              line,
              lineNumber,
              syllables: [w],
              detail: w.id,
            })
      })
      return issues
    },
  },
  {
    id: 'linesUnsynced',
    category: 'timing',
    defaultSeverity: 'warning',
    check: ({ lines }) => {
      const unsynced: { line: LyricLine; lineNumber: number }[] = []
      eachTimingLine(lines, (line, lineNumber) => {
        const { all, timed } = words(line)
        if (all.length && timed.length === 0 && !lineIsTimed(line))
          unsynced.push({ line, lineNumber })
      })
      if (!unsynced.length) return []
      return [
        {
          message: tr.linesUnsynced.message(unsynced.length),
          line: unsynced[0]!.line,
          lineNumber: unsynced[0]!.lineNumber,
          syllables: [],
        },
      ]
    },
  },
  {
    id: 'wordEndsBeforeStart',
    category: 'timing',
    defaultSeverity: 'error',
    check: ({ lines }) => {
      const issues: RawIssue[] = []
      eachTimingLine(lines, (line, lineNumber) => {
        for (const w of words(line).timed)
          if (w.endTime < w.startTime)
            issues.push({
              message: tr.wordEndsBeforeStart.message(),
              line,
              lineNumber,
              syllables: [w],
              detail: w.id,
              fix: {
                label: tr.wordEndsBeforeStart.fix(),
                apply: () => {
                  const { startTime, endTime } = w
                  w.startTime = endTime
                  w.endTime = startTime
                },
              },
            })
      })
      return issues
    },
  },
  {
    id: 'wordOutsideLine',
    category: 'timing',
    defaultSeverity: 'warning',
    check: ({ lines }) => {
      const issues: RawIssue[] = []
      eachTimingLine(lines, (line, lineNumber) => {
        // Background lines take their span from their words, so they can't be outside it
        if (line.background || !lineIsTimed(line)) return
        const outside = words(line).timed.filter(
          (w) =>
            w.endTime >= w.startTime && (w.startTime < line.startTime || w.endTime > line.endTime),
        )
        if (!outside.length) return
        issues.push({
          message: tr.wordOutsideLine.message(),
          line,
          lineNumber,
          syllables: outside,
          fix: { label: tr.wordOutsideLine.fix(), apply: () => alignLineTime(line) },
        })
      })
      return issues
    },
  },
  {
    id: 'wordsOverlap',
    category: 'timing',
    defaultSeverity: 'warning',
    check: ({ lines }) => {
      const issues: RawIssue[] = []
      eachTimingLine(lines, (line, lineNumber) => {
        for (const [a, b] of pairs(line))
          if (a.endTime > b.startTime && b.startTime >= a.startTime)
            issues.push({
              message: tr.wordsOverlap.message(),
              line,
              lineNumber,
              syllables: [a, b],
              detail: a.id,
              fix: { label: tr.wordsOverlap.fix(), apply: () => (a.endTime = b.startTime) },
            })
      })
      return issues
    },
  },
  {
    id: 'tinyGap',
    category: 'timing',
    defaultSeverity: 'info',
    check: ({ lines }) => {
      const issues: RawIssue[] = []
      // One issue per line, so a line tapped with F and H on every word reads as one problem
      eachTimingLine(lines, (line, lineNumber) => {
        const close = pairs(line).filter(([a, b]) => {
          const gap = b.startTime - a.endTime
          return gap > 0 && gap <= TINY_GAP_MS
        })
        if (!close.length) return
        const largest = Math.max(...close.map(([a, b]) => b.startTime - a.endTime))
        issues.push({
          message: tr.tinyGap.message(largest),
          line,
          lineNumber,
          syllables: [...new Set(close.flat())],
          fix: {
            label: tr.tinyGap.fix(),
            apply: () => close.forEach(([a, b]) => (a.endTime = b.startTime)),
          },
        })
      })
      return issues
    },
  },
  {
    id: 'linesOutOfOrder',
    category: 'timing',
    defaultSeverity: 'warning',
    check: ({ lines }) => {
      const issues: RawIssue[] = []
      let prev: LyricLine | undefined
      eachTimingLine(lines, (line, lineNumber) => {
        if (line.background || !lineIsTimed(line)) return
        if (prev && line.startTime < prev.startTime)
          issues.push({ message: tr.linesOutOfOrder.message(), line, lineNumber, syllables: [] })
        prev = line
      })
      return issues
    },
  },
  {
    id: 'mixedTimingMode',
    category: 'timing',
    defaultSeverity: 'warning',
    check: ({ lines }) => {
      let lineSynced = 0
      let wordSynced = 0
      let first: { line: LyricLine; lineNumber: number } | undefined
      eachTimingLine(lines, (line, lineNumber) => {
        const { all, timed } = words(line)
        if (!all.length || (!timed.length && !lineIsTimed(line))) return
        if (isLineSynced(line)) {
          lineSynced++
          first ??= { line, lineNumber }
        } else if (all.length > 1) wordSynced++
      })
      if (!lineSynced || !wordSynced || !first) return []
      return [{ message: tr.mixedTimingMode.message(), ...first, syllables: [] }]
    },
  },
]
