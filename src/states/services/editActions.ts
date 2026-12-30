import { isSectionHeader } from '@core/lint/rules/structure'
import type { LyricLine } from '@core/types'

import { useCoreStore, useRuntimeStore } from '@states/stores'

import { alignLineTime } from '@utils/alignLineSylTime'

/** The actions behind the Edit and Tools menus that are not a dialog of their own */

const lineTextOf = (line: LyricLine) => line.syllables.map((s) => s.text).join('')

function selectAllLines() {
  const core = useCoreStore()
  const runtime = useRuntimeStore()
  runtime.clearSelection()
  runtime.addLineToSelection(...core.lyricLines)
}
function deselectAll() {
  useRuntimeStore().clearSelection()
}
function invertLineSelection() {
  const core = useCoreStore()
  const runtime = useRuntimeStore()
  const rest = core.lyricLines.filter((l) => !runtime.selectedLines.has(l))
  runtime.clearSelection()
  runtime.addLineToSelection(...rest)
}
/** Selects every word with the same text as a selected word, ignoring case and spacing */
function selectMatchingWords() {
  const core = useCoreStore()
  const runtime = useRuntimeStore()
  const key = (t: string) => t.trim().toLocaleLowerCase()
  const wanted = new Set([...runtime.selectedSyllables].map((s) => key(s.text)).filter(Boolean))
  if (!wanted.size) return 0
  const found = core.lyricLines.flatMap((l) => l.syllables.filter((s) => wanted.has(key(s.text))))
  runtime.clearSelection()
  runtime.addSylToSelection(...found)
  return found.length
}
function deleteSelectedWords() {
  const runtime = useRuntimeStore()
  if (!runtime.selectedSyllables.size) return
  useCoreStore().deleteSyllable(...runtime.selectedSyllables)
}

/** Sets each line's start and end to its first and last timed word. Returns lines changed */
function syncLineTimestamps() {
  let changed = 0
  for (const line of useCoreStore().lyricLines) {
    const before = [line.startTime, line.endTime]
    alignLineTime(line)
    if (line.startTime !== before[0] || line.endTime !== before[1]) changed++
  }
  return changed
}

/**
 * Reads the singer from section headers like "[Chorus: Name]" or "[Verse 2: A & B]", the
 * way Genius writes them. The first singer keeps the main side, every other singer's lines
 * become duet lines. Ported from bob's TTML-Editor auto-duet.ts (AGPL-3.0), changed for
 * Folk's lines, which have a duet switch instead of numbered voices.
 */
export interface AutoDuetPlan {
  singers: string[]
  duetLines: LyricLine[]
  mainLines: LyricLine[]
  headers: LyricLine[]
}
const SINGER_RE = /^\s*[[(【][^:\])】]*:\s*([^\])】]+)[\])】]\s*$/u
function firstSinger(raw: string) {
  const cleaned = raw.replace(/\s*\((?:feat\.?|ft\.?|with)\s+[^)]+\)/giu, '').trim()
  const first = cleaned.split(
    /\s*(?:&|\+)\s*|\s+(?:and|with|feat\.?|ft\.?)\s+|\s*,\s*|\s+\/\s*/iu,
  )[0]
  return (first ?? cleaned).trim()
}
function planAutoDuet(): AutoDuetPlan {
  const lines = useCoreStore().lyricLines
  const singers: string[] = []
  const plan: AutoDuetPlan = { singers, duetLines: [], mainLines: [], headers: [] }
  let current: string | undefined
  for (const line of lines) {
    const text = lineTextOf(line)
    const m = SINGER_RE.exec(text)
    if (m || isSectionHeader(text)) {
      plan.headers.push(line)
      current = m ? firstSinger(m[1]!) : current
      if (current && !singers.some((s) => s.toLowerCase() === current!.toLowerCase()))
        singers.push(current)
      continue
    }
    if (!current) continue
    const index = singers.findIndex((s) => s.toLowerCase() === current!.toLowerCase())
    if (line.background) continue
    ;(index > 0 ? plan.duetLines : plan.mainLines).push(line)
  }
  return plan
}
function applyAutoDuet(plan: AutoDuetPlan, removeHeaders: boolean) {
  plan.duetLines.forEach((l) => (l.duet = true))
  plan.mainLines.forEach((l) => (l.duet = false))
  if (removeHeaders && plan.headers.length) useCoreStore().deleteLine(...plan.headers)
}

export const editActions = {
  selectAllLines,
  deselectAll,
  invertLineSelection,
  selectMatchingWords,
  deleteSelectedWords,
  syncLineTimestamps,
  planAutoDuet,
  applyAutoDuet,
}
