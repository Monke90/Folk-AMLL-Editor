import { t } from '@i18n'

import type { LyricLine } from '@core/types'

import { lineText, matches, replaceSpan, syllablesIn } from '../lineText'
import type { LintContext, LintRule, RawIssue } from '../types'

const tr = t.lint.rules

/** Section names lyric sites put in headers, in the languages Genius uses most */
const SECTION_WORDS = [
  'intro',
  'verse',
  'pre-?chorus',
  'chorus',
  'post-?chorus',
  'hook',
  'bridge',
  'outro',
  'refrain',
  'interlude',
  'instrumental',
  'breakdown',
  'drop',
  'skit',
  'coro',
  'estribillo',
  'puente',
  'verso',
  'nakarat',
  'couplet',
  'pont',
  'strophe',
  '副歌',
  '主歌',
  '前奏',
  '间奏',
  '尾奏',
  'サビ',
  '後奏',
]
const SECTION_RE = new RegExp(
  `^\\s*[\\[(【]\\s*(?:${SECTION_WORDS.join('|')})\\b[^\\])】]*[\\])】]\\s*$`,
  'iu',
)
/** A whole line in square brackets is never a sung lyric */
const BRACKET_LINE_RE = /^\s*\[[^\]]*\]\s*$/

export const isSectionHeader = (text: string) => SECTION_RE.test(text) || BRACKET_LINE_RE.test(text)

function eachTextLine(
  lines: readonly LyricLine[],
  fn: (line: LyricLine, lineNumber: number, index: number) => void,
) {
  lines.forEach((line, i) => fn(line, i + 1, i))
}

function deleteLineFix(ctx: LintContext, line: LyricLine) {
  return { label: tr.emptyLine.fix(), apply: () => ctx.deleteLine(line) }
}

export const structureRules: LintRule[] = [
  {
    id: 'emptyLine',
    category: 'structure',
    defaultSeverity: 'warning',
    check: (ctx) => {
      const issues: RawIssue[] = []
      eachTextLine(ctx.lines, (line, lineNumber) => {
        if (line.syllables.some((s) => s.text.trim())) return
        issues.push({
          message: tr.emptyLine.message(),
          line,
          lineNumber,
          syllables: [],
          fix: deleteLineFix(ctx, line),
        })
      })
      return issues
    },
  },
  {
    id: 'sectionHeader',
    category: 'structure',
    defaultSeverity: 'error',
    check: (ctx) => {
      const issues: RawIssue[] = []
      eachTextLine(ctx.lines, (line, lineNumber) => {
        if (!isSectionHeader(lineText(line).text)) return
        issues.push({
          message: tr.sectionHeader.message(),
          line,
          lineNumber,
          syllables: line.syllables.filter((s) => s.text.trim()),
          fix: deleteLineFix(ctx, line),
        })
      })
      return issues
    },
  },
  {
    id: 'stageDirection',
    category: 'structure',
    defaultSeverity: 'error',
    check: (ctx) => {
      const issues: RawIssue[] = []
      eachTextLine(ctx.lines, (line, lineNumber) => {
        const lt = lineText(line)
        if (isSectionHeader(lt.text)) return
        for (const m of matches(lt.text, /\s?[[{][^\]}]*[\]}]/g)) {
          const start = m.index
          const end = start + m[0].length
          issues.push({
            message: tr.stageDirection.message(m[0].trim()),
            line,
            lineNumber,
            syllables: syllablesIn(line, lt, start, end),
            detail: String(start),
            fix: {
              label: tr.stageDirection.fix(),
              apply: () => replaceSpan(line, start, end, ''),
            },
          })
        }
      })
      return issues
    },
  },
  {
    id: 'repeatMarker',
    category: 'structure',
    defaultSeverity: 'error',
    check: (ctx) => {
      const issues: RawIssue[] = []
      const re = /(?:\(\s*)?[x×]\s?\d+\s*\)?\s*$|\(\s*\d+\s*[x×]\s*\)|\brepeat\b/giu
      eachTextLine(ctx.lines, (line, lineNumber) => {
        const lt = lineText(line)
        for (const m of matches(lt.text, re)) {
          // "x2" at the end only counts after a space or bracket, not inside a word
          if (/^[x×]/i.test(m[0]) && m.index > 0 && /[\p{L}\p{N}]/u.test(lt.text[m.index - 1]!))
            continue
          issues.push({
            message: tr.repeatMarker.message(),
            line,
            lineNumber,
            syllables: syllablesIn(line, lt, m.index, m.index + m[0].length),
            detail: String(m.index),
          })
        }
      })
      return issues
    },
  },
  {
    id: 'bgNotAfterMain',
    category: 'structure',
    defaultSeverity: 'warning',
    check: (ctx) => {
      if (ctx.allowConsecutiveBackgroundLines) return []
      const issues: RawIssue[] = []
      eachTextLine(ctx.lines, (line, lineNumber, index) => {
        if (!line.background) return
        const prev = ctx.lines[index - 1]
        if (prev && !prev.background) return
        issues.push({
          message: tr.bgNotAfterMain.message(),
          line,
          lineNumber,
          syllables: [],
          fix: { label: tr.bgNotAfterMain.fix(), apply: () => (line.background = false) },
        })
      })
      return issues
    },
  },
  {
    id: 'bgParentheses',
    category: 'structure',
    defaultSeverity: 'error',
    check: (ctx) => {
      const issues: RawIssue[] = []
      eachTextLine(ctx.lines, (line, lineNumber) => {
        if (!line.background) return
        const lt = lineText(line)
        const found = [...matches(lt.text, /[()]/g)]
        if (!found.length) return
        issues.push({
          message: tr.bgParentheses.message(),
          line,
          lineNumber,
          syllables: [
            ...new Set(found.flatMap((m) => syllablesIn(line, lt, m.index, m.index + 1))),
          ],
          fix: {
            label: tr.bgParentheses.fix(),
            apply: () => {
              // From the end, so earlier positions stay right
              for (const m of found.reverse()) replaceSpan(line, m.index, m.index + 1, '')
            },
          },
        })
      })
      return issues
    },
  },
]
