/**
 * Lines a Genius lyrics page up against the lines in the editor, so the Genius panel can show
 * which lines match, which differ (and in which words), and which are not in the editor yet.
 */

export type GeniusItem =
  | { kind: 'section'; text: string }
  | { kind: 'blank' }
  | { kind: 'lyric'; text: string; index: number }

export interface EditorLineText {
  id: string
  text: string
  background: boolean
}

export type LineStatus = 'match' | 'differ' | 'missing'

export interface WordMark {
  text: string
  /** True when the editor's line has no such word at this place */
  changed: boolean
}

export interface ComparedLine {
  status: LineStatus
  /** Editor line ids this Genius line matched, a main line plus its background line */
  editorIds: string[]
  /** The Genius line, word by word, with the words that differ marked */
  words: WordMark[]
  /** The editor's words that Genius does not have, for the tooltip */
  editorOnly: string[]
  /** The editor's text, for the tooltip */
  editorText: string
}

/** Genius lines: section headers such as [Chorus], blank gaps between them, and lyric lines */
export function parseGeniusLyrics(text: string): GeniusItem[] {
  const items: GeniusItem[] = []
  let index = 0
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.trim()
    if (!line) {
      if (items.length && items.at(-1)!.kind !== 'blank') items.push({ kind: 'blank' })
    } else if (/^\[.*\]$/.test(line)) items.push({ kind: 'section', text: line.slice(1, -1) })
    else items.push({ kind: 'lyric', text: line, index: index++ })
  }
  while (items.at(-1)?.kind === 'blank') items.pop()
  return items
}

/** Lower case, no accents, curly quotes made straight, punctuation and brackets dropped */
export function normalizeWord(word: string): string {
  return word
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/[^\p{L}\p{N}']/gu, '')
    .replace(/^'+|'+$/g, '')
}

/** Words of a line, split on spaces; scripts written without spaces count each character */
function tokens(text: string): string[] {
  return text
    .split(/\s+/)
    .flatMap((w) =>
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(w)
        ? [...w]
        : [w],
    )
    .filter((w) => normalizeWord(w))
}

/** The indexes of a's and b's longest common run of words, as matched pairs */
function lcsPairs(a: string[], b: string[]): [number, number][] {
  const n = a.length
  const m = b.length
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i]![j] = a[i] === b[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!)
  const pairs: [number, number][] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) pairs.push([i++, j++])
    else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) i++
    else j++
  }
  return pairs
}

/** 0 to 1: how much of the two lines' words are the same, in the same order */
function similarity(a: string[], b: string[]): number {
  if (!a.length && !b.length) return 1
  if (!a.length || !b.length) return 0
  return (2 * lcsPairs(a, b).length) / (a.length + b.length)
}

const MATCH_WINDOW = 12
const DIFFER_THRESHOLD = 0.5

/**
 * Compares every Genius lyric line with the editor. Lines are matched in order, looking a few
 * lines ahead, so repeated choruses pair up with their own copies. A main line and the
 * background line right after it are also tried together, since Genius writes background
 * vocals inline in brackets.
 */
export function compareWithEditor(
  items: GeniusItem[],
  editorLines: EditorLineText[],
): Map<number, ComparedLine> {
  const editorTokens = editorLines.map((l) => tokens(l.text))
  const result = new Map<number, ComparedLine>()
  let cursor = 0

  for (const item of items) {
    if (item.kind !== 'lyric') continue
    const geniusWords = tokens(item.text)
    const geniusNorm = geniusWords.map(normalizeWord)

    let best: { score: number; ids: number[] } = { score: 0, ids: [] }
    const end = Math.min(editorLines.length, cursor + MATCH_WINDOW)
    for (let i = cursor; i < end; i++) {
      const candidates = [[i]]
      if (editorLines[i + 1]?.background && !editorLines[i]!.background) candidates.push([i, i + 1])
      for (const ids of candidates) {
        const words = ids.flatMap((k) => editorTokens[k]!).map(normalizeWord)
        // A small penalty for distance keeps a chorus on its own copy, not a later one
        const score = similarity(geniusNorm, words) - (i - cursor) * 0.01
        if (score > best.score + 1e-9) best = { score, ids }
      }
    }

    if (best.score < DIFFER_THRESHOLD - 0.15 || !best.ids.length) {
      result.set(item.index, {
        status: 'missing',
        editorIds: [],
        words: geniusWords.map((text) => ({ text, changed: false })),
        editorOnly: [],
        editorText: '',
      })
      continue
    }

    const editorWords = best.ids.flatMap((k) => editorTokens[k]!)
    const editorNorm = editorWords.map(normalizeWord)
    const pairs = lcsPairs(geniusNorm, editorNorm)
    const keptGenius = new Set(pairs.map(([g]) => g))
    const keptEditor = new Set(pairs.map(([, e]) => e))
    const words = geniusWords.map((text, k) => ({ text, changed: !keptGenius.has(k) }))
    const editorOnly = editorWords.filter((_, k) => !keptEditor.has(k))
    const exact = words.every((w) => !w.changed) && !editorOnly.length

    result.set(item.index, {
      status: exact ? 'match' : 'differ',
      editorIds: best.ids.map((k) => editorLines[k]!.id),
      words,
      editorOnly,
      editorText: best.ids.map((k) => editorLines[k]!.text.trim()).join(' '),
    })
    cursor = Math.max(...best.ids) + 1
  }
  return result
}
