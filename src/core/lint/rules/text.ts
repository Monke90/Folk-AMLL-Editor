// Text rules from the Spicy Lyrics Transcription Guide
// (https://guides.spicylyrics.org/s/transcription), which adapts Genius's style guide.
import { t } from '@i18n'

import type { LyricLine } from '@core/types'

import { type LineText, lineText, matches, replaceSpan, syllablesIn } from '../lineText'
import type { LintFix, LintRule, RawIssue } from '../types'
import { isSectionHeader } from './structure'

const tr = t.lint.rules

type Finding = { start: number; end: number; message: string; fix?: LintFix }

/**
 * A rule that looks at each line's text. `find` returns spans of the text; the
 * words under each span are marked, and its fix rewrites only that span.
 */
function textRule(
  id: string,
  defaultSeverity: LintRule['defaultSeverity'],
  find: (text: string, line: LyricLine, lt: LineText) => Finding[],
): LintRule {
  return {
    id,
    category: 'text',
    defaultSeverity,
    check: ({ lines }) => {
      const issues: RawIssue[] = []
      lines.forEach((line, i) => {
        const lt = lineText(line)
        if (!lt.text.trim() || isSectionHeader(lt.text)) return
        for (const f of find(lt.text, line, lt))
          issues.push({
            message: f.message,
            line,
            lineNumber: i + 1,
            syllables: syllablesIn(line, lt, f.start, f.end),
            detail: `${f.start}:${lt.text.slice(f.start, f.end)}`,
            fix: f.fix,
          })
      })
      return issues
    },
  }
}

const replaceFix = (line: LyricLine, start: number, end: number, by: string, label: string) => ({
  label,
  apply: () => replaceSpan(line, start, end, by),
})

/** Letters that have upper and lower case; other scripts are never "lowercase" */
const isLower = (ch: string) => ch !== ch.toUpperCase() && ch === ch.toLowerCase()

/**
 * Names written in lowercase on purpose (iPhone, eBay, will.i.am) keep it: a word
 * with a capital inside it, or a dot between letters, is left alone.
 */
const styledName = (word: string) => /\p{Ll}\p{Lu}/u.test(word) || /\p{L}\.\p{L}/u.test(word)

const wordAt = (text: string, at: number) => /^[\p{L}\p{N}'.$&-]*/u.exec(text.slice(at))![0]

/**
 * Spellings the guide prefers, from its table based on Genius's standardized
 * spellings. Keys are matched as whole words, ignoring case.
 */
const PREFERRED: [RegExp, string][] = (
  [
    ["i'?mma|ima", "I'ma"],
    ['ok|o\\.k\\.?', 'okay'],
    ['til', "'til"],
    ['tho', 'though'],
    ['trynna', 'tryna'],
    ['skrt', 'skrrt'],
    ['bouj(?:ee|ie)', 'bougie'],
    ["lil|li'l", "lil'"],
    ['dawg', 'dog'],
    ['choppa', 'chopper'],
    ['oughtta', 'oughta'],
    ['naïve', 'naive'],
    ['cliche', 'cliché'],
    ['all right', 'alright'],
    ["ya'll", "y'all"],
    ['cos', "'cause"],
    ['aka|a\\.k\\.a', 'a.k.a.'],
    ['g\\.o\\.a\\.t\\.?', 'GOAT'],
    ['v\\.i\\.p\\.?', 'VIP'],
    ['a\\.s\\.a\\.p\\.?', 'ASAP'],
    ['h\\.a\\.m\\.?', 'HAM'],
  ] as const
).map(([src, by]) => [new RegExp(`(?<![\\p{L}\\p{N}'.])(?:${src})(?![\\p{L}\\p{N}'])`, 'giu'), by])

/** Keep a capital at the start, as the original had it */
function matchCase(original: string, replacement: string) {
  const first = [...original].find((c) => /\p{L}/u.test(c))
  if (!first || replacement !== replacement.toLowerCase()) return replacement
  if (first === first.toUpperCase()) return replacement.replace(/\p{L}/u, (c) => c.toUpperCase())
  return replacement
}

export const textRules: LintRule[] = [
  textRule('capitalizeLineStart', 'warning', (text, line) => {
    // The first letter or digit: a line that opens with a number has nothing to capitalize
    const m = /[\p{L}\p{N}]/u.exec(text)
    if (!m || !isLower(m[0]) || styledName(wordAt(text, m.index))) return []
    return [
      {
        start: m.index,
        end: m.index + 1,
        message: tr.capitalizeLineStart.message(),
        fix: replaceFix(
          line,
          m.index,
          m.index + 1,
          m[0].toUpperCase(),
          tr.capitalizeLineStart.fix(),
        ),
      },
    ]
  }),
  textRule('capitalizeInParens', 'warning', (text, line) => {
    const out: Finding[] = []
    for (const m of matches(text, /\(\s*(\p{L})/gu)) {
      if (m.index === 0 && line.syllables.length) {
        // The line start rule already covers a line that opens with "("
        const first = /\p{L}/u.exec(text)
        if (first && first.index === m.index + m[0].length - 1) continue
      }
      const at = m.index + m[0].length - 1
      if (!isLower(m[1]!) || styledName(wordAt(text, at))) continue
      out.push({
        start: at,
        end: at + 1,
        message: tr.capitalizeInParens.message(),
        fix: replaceFix(line, at, at + 1, m[1]!.toUpperCase(), tr.capitalizeLineStart.fix()),
      })
    }
    return out
  }),
  textRule('ellipsis', 'error', (text, line) =>
    [...matches(text, /\s*(?:\.{3,}|…)/g)].map((m) => ({
      start: m.index,
      end: m.index + m[0].length,
      message: tr.ellipsis.message(),
      fix: replaceFix(
        line,
        m.index,
        m.index + m[0].length,
        // Keep one space if the dots sat between two words
        /\S/.test(text.slice(m.index + m[0].length)) && /\s/.test(m[0][0]!) ? ' ' : '',
        tr.ellipsis.fix(),
      ),
    })),
  ),
  textRule('trailingPunctuation', 'warning', (text, line) => {
    const m = /(?<![.…])[,.]+\s*$/.exec(text)
    if (!m || /\.{3,}\s*$/.test(text)) return []
    // An abbreviation or name ends in a dot on purpose: a.k.a., will.i.am, 8 a.m.
    const lastWord =
      text
        .slice(0, m.index + 1)
        .split(/\s+/)
        .at(-1) ?? ''
    if (m[0].startsWith('.') && /\p{L}\.\p{L}/u.test(lastWord)) return []
    return [
      {
        start: m.index,
        end: m.index + m[0].length,
        message: tr.trailingPunctuation.message(),
        fix: replaceFix(
          line,
          m.index,
          m.index + m[0].trimEnd().length,
          '',
          tr.trailingPunctuation.fix(),
        ),
      },
    ]
  }),
  textRule('stackedMarks', 'warning', (text, line) =>
    [...matches(text, /[!?‼⁉]{2,}|[‼⁉]/g)].map((m) => ({
      start: m.index,
      end: m.index + m[0].length,
      message: tr.stackedMarks.message(),
      fix: replaceFix(
        line,
        m.index,
        m.index + m[0].length,
        /[?⁉]/.test(m[0]) ? '?' : '!',
        tr.stackedMarks.fix(),
      ),
    })),
  ),
  textRule('curlyQuotes', 'warning', (text, line) =>
    [...matches(text, /[‘’ʼ“”„]/g)].map((m) => ({
      start: m.index,
      end: m.index + 1,
      message: tr.curlyQuotes.message(),
      fix: replaceFix(
        line,
        m.index,
        m.index + 1,
        /[“”„]/.test(m[0]) ? '"' : "'",
        tr.curlyQuotes.fix(),
      ),
    })),
  ),
  textRule('hyphenNotEmDash', 'warning', (text, line) => {
    const out: Finding[] = []
    // A word cut off at the end of the line ("right-"), a spaced hyphen between
    // words ("you get - you get") or a double hyphen
    for (const m of matches(text, /(?<=\p{L})-(?=\s*$)|\s+-{1,2}\s+|(?<=\p{L})--(?=\s|$)/gu)) {
      const spaced = /\s/.test(m[0][0]!)
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        message: tr.hyphenNotEmDash.message(),
        fix: replaceFix(
          line,
          m.index,
          m.index + m[0].length,
          spaced ? '— ' : '—',
          tr.hyphenNotEmDash.fix(),
        ),
      })
    }
    return out
  }),
  textRule('markAfterEmDash', 'warning', (text, line) =>
    [...matches(text, /—\s*[,.;:!?]+/g)].map((m) => ({
      start: m.index,
      end: m.index + m[0].length,
      message: tr.markAfterEmDash.message(),
      fix: replaceFix(line, m.index, m.index + m[0].length, '—', tr.markAfterEmDash.fix()),
    })),
  ),
  textRule('censorFormat', 'error', (text, line) => {
    const out: Finding[] = []
    for (const m of matches(text, /[\p{L}\p{N}']*\*+[\p{L}\p{N}'*]*/gu)) {
      if (m[0] === '****') continue
      out.push({
        start: m.index,
        end: m.index + m[0].length,
        message: tr.censorFormat.message(),
        fix: replaceFix(line, m.index, m.index + m[0].length, '****', tr.censorFormat.fix()),
      })
    }
    return out
  }),
  textRule('allCaps', 'warning', (text, line) => {
    const letters = text.match(/\p{L}/gu) ?? []
    const cased = letters.filter((c) => c.toUpperCase() !== c.toLowerCase())
    if (cased.length < 6 || text.trim().split(/\s+/).length < 2) return []
    if (cased.some((c) => c !== c.toUpperCase())) return []
    const start = text.search(/\S/)
    return [
      {
        start,
        end: text.trimEnd().length,
        message: tr.allCaps.message(),
        fix: {
          label: tr.allCaps.fix(),
          apply: () => {
            const first = /\p{L}/u.exec(text)?.index ?? 0
            let done = false
            line.syllables.forEach((s) => {
              s.text = s.text.toLowerCase()
            })
            // "I" and its contractions stay capital
            for (const syl of line.syllables)
              syl.text = syl.text.replace(/(?<![\p{L}'])i(?=$|['\s])/gu, 'I')
            let pos = 0
            for (const syl of line.syllables) {
              const at = first - pos
              if (!done && at >= 0 && at < syl.text.length) {
                syl.text =
                  syl.text.slice(0, at) + syl.text[at]!.toUpperCase() + syl.text.slice(at + 1)
                done = true
              }
              pos += syl.text.length
            }
          },
        },
      },
    ]
  }),
  textRule('elongatedWord', 'warning', (text) =>
    [...matches(text, /(\p{L})\1{3,}/giu)].map((m) => ({
      start: m.index,
      end: m.index + m[0].length,
      message: tr.elongatedWord.message(),
    })),
  ),
  textRule('spelledNumber', 'info', (text) => {
    const out: Finding[] = []
    // Only plain numbers: digits that are part of a name, model, time or code stay
    for (const m of matches(
      text,
      /(?<![\p{L}\p{N}.:/,'$-])\p{N}+(?![\p{L}\p{N}:/.'%-]|,\p{N})/gu,
    )) {
      const n = Number(m[0])
      if (m[0].length === 4 && n >= 1900 && n <= 2099) continue
      out.push({ start: m.index, end: m.index + m[0].length, message: tr.spelledNumber.message() })
    }
    return out
  }),
  textRule('preferredSpelling', 'warning', (text, line) => {
    const out: Finding[] = []
    for (const [re, by] of PREFERRED)
      for (const m of matches(text, re)) {
        const replacement = matchCase(m[0], by)
        if (replacement === m[0]) continue
        out.push({
          start: m.index,
          end: m.index + m[0].length,
          message: tr.preferredSpelling.message({ use: replacement, found: m[0] }),
          fix: replaceFix(
            line,
            m.index,
            m.index + m[0].length,
            replacement,
            tr.preferredSpelling.fix(replacement),
          ),
        })
      }
    return out
  }),
  textRule('ampersand', 'info', (text, line) =>
    [...matches(text, /\s&\s/g)].map((m) => ({
      start: m.index,
      end: m.index + m[0].length,
      message: tr.ampersand.message(),
      fix: replaceFix(line, m.index, m.index + m[0].length, ' and ', tr.ampersand.fix()),
    })),
  ),
  textRule('trademarkSymbol', 'warning', (text, line) =>
    [...matches(text, /[™®©]/g)].map((m) => ({
      start: m.index,
      end: m.index + 1,
      message: tr.trademarkSymbol.message(),
      fix: replaceFix(line, m.index, m.index + 1, '', tr.trademarkSymbol.fix()),
    })),
  ),
  textRule('extraSpace', 'warning', (text, line) =>
    [...matches(text, /(?<=\S)[ \t\u00a0]{2,}(?=\S)|\t/g)].map((m) => ({
      start: m.index,
      end: m.index + m[0].length,
      message: tr.extraSpace.message(),
      fix: replaceFix(line, m.index, m.index + m[0].length, ' ', tr.extraSpace.fix()),
    })),
  ),
]
