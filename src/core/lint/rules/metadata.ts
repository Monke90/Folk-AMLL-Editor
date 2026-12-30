import { t } from '@i18n'

import type { LintRule } from '../types'

const tr = t.lint.rules

/** One tag holding several names, such as "A, B & C" */
const COMBINED_RE = /\s*(?:,|&|\/|;|\band\b|、)\s*/i

export const metadataRules: LintRule[] = [
  {
    id: 'noSongwriters',
    category: 'metadata',
    defaultSeverity: 'warning',
    check: (ctx) => {
      const hasLyrics = ctx.lines.some((l) => l.syllables.some((s) => s.text.trim()))
      if (!hasLyrics) return []
      if ((ctx.metadata.songwriters ?? []).some((s) => s.trim())) return []
      return [
        {
          message: tr.noSongwriters.message(),
          syllables: [],
          fix: ctx.openMetadata
            ? { label: tr.noSongwriters.fix(), apply: ctx.openMetadata }
            : undefined,
        },
      ]
    },
  },
  {
    id: 'songwritersCombined',
    category: 'metadata',
    defaultSeverity: 'warning',
    check: (ctx) => {
      const list = ctx.metadata.songwriters ?? []
      return list
        .filter((name) => COMBINED_RE.test(name.trim()))
        .map((name) => ({
          message: tr.songwritersCombined.message(name),
          syllables: [],
          detail: name,
          fix: {
            label: tr.songwritersCombined.fix(),
            apply: () => {
              const current = ctx.metadata.songwriters ?? []
              const split = current.flatMap((n) =>
                n === name
                  ? n
                      .split(COMBINED_RE)
                      .map((s) => s.trim())
                      .filter(Boolean)
                  : [n],
              )
              ctx.metadata.songwriters = [...new Set(split)]
            },
          },
        }))
    },
  },
]
