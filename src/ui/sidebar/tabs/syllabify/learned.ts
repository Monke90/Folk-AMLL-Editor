import type { LyricLine } from '@core/types'

/** A word that this song already splits into syllables */
export interface LearnedSplit {
  /** Lower-case word, without punctuation around it */
  key: string
  /** The word as first written in the song */
  word: string
  parts: string[]
  /** Where the word is cut, as character positions */
  indices: number[]
  /** Times the same word appears elsewhere as one piece */
  unsplit: number
}

const EDGE = /^([\s\p{P}\p{S}]*)(.*?)([\s\p{P}\p{S}]*)$/su

/** Splits text into the space and punctuation before, the word, and what follows */
export const splitEdges = (text: string) => {
  const [, lead = '', core = '', trail = ''] = EDGE.exec(text) ?? []
  return { lead, core, trail }
}

/**
 * Finds words that are split into several syllables somewhere in the song, so the same
 * split can be used where the word appears whole, or kept as a rule. The idea of
 * learning splits from what the user did is from bob's TTML-Editor (AGPL-3.0).
 */
export function findLearnedSplits(lines: readonly LyricLine[]): LearnedSplit[] {
  const found = new Map<string, LearnedSplit>()
  const whole = new Map<string, number>()
  for (const line of lines) {
    let pieces: string[] = []
    const flush = () => {
      if (!pieces.length) return
      const joined = pieces.join('')
      const { lead, core } = splitEdges(joined)
      pieces = pieces.filter((p) => p.trim())
      if (core && /\p{L}/u.test(core)) {
        const key = core.toLowerCase()
        if (pieces.length > 1) {
          if (!found.has(key)) {
            // Cut positions inside the word, leaving out punctuation before it
            const indices: number[] = []
            let pos = -lead.length
            for (const p of pieces.slice(0, -1)) {
              pos += p.length
              if (pos > 0 && pos < core.length) indices.push(pos)
            }
            if (indices.length) {
              const parts = indices.map((end, i) => core.slice(indices[i - 1] ?? 0, end))
              parts.push(core.slice(indices.at(-1)))
              found.set(key, { key, word: core, parts, indices, unsplit: 0 })
            }
          }
        } else whole.set(key, (whole.get(key) ?? 0) + 1)
      }
      pieces = []
    }
    for (const syl of line.syllables) {
      pieces.push(syl.text)
      if (/\s$/.test(syl.text)) flush()
    }
    flush()
  }
  for (const [key, entry] of found) entry.unsplit = whole.get(key) ?? 0
  return [...found.values()].sort((a, b) => b.unsplit - a.unsplit || a.key.localeCompare(b.key))
}
