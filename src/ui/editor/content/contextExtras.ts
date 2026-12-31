// Extra actions for the editor's right-click menus: playing a line or word, copying plain
// text, bookmarks, moving lines and merging words.
import { nextTick } from 'vue'

import { audioEngine } from '@core/audio'
import type { LyricLine, LyricSyllable } from '@core/types'

import { useCoreStore, useRuntimeStore, useStaticStore } from '@states/stores'

import { alignLineTime } from '@utils/alignLineSylTime'
import { sortLines, sortSyllables } from '@utils/sortLineSyls'

//#region Playback
let stopTimer: ReturnType<typeof setInterval> | undefined
function stopRange() {
  clearInterval(stopTimer)
  stopTimer = undefined
  audioEngine.audioEl.removeEventListener('pause', stopRange)
}
/** Plays from startMs; with endMs, pauses there (or when anything else pauses playback) */
export function playRange(startMs: number, endMs?: number) {
  if (!audioEngine.activatedRef.value) return
  stopRange()
  audioEngine.seek(startMs)
  audioEngine.play()
  if (endMs === undefined || endMs <= startMs) return
  audioEngine.audioEl.addEventListener('pause', stopRange)
  stopTimer = setInterval(() => {
    if (audioEngine.getPreciseProgress() >= endMs) {
      stopRange()
      audioEngine.pause()
    }
  }, 10)
}
const selectedLinesSorted = () => sortLines(...useRuntimeStore().selectedLines)
const selectedSylsSorted = () => sortSyllables(...useRuntimeStore().selectedSyllables)

export function playSelectedLines() {
  const lines = selectedLinesSorted()
  if (!lines.length) return
  playRange(lines[0]!.startTime, Math.max(...lines.map((l) => l.endTime)))
}
export function playFromSelectedLine() {
  const line = selectedLinesSorted()[0]
  if (line) playRange(line.startTime)
}
export function playSelectedSyllables() {
  const syls = selectedSylsSorted()
  if (!syls.length) return
  playRange(syls[0]!.startTime, Math.max(...syls.map((s) => s.endTime)))
}
export const canPlay = () => audioEngine.activatedRef.value
//#endregion

/** Copies the selected lines' words as plain text, one line per line */
export async function copyLineText() {
  const text = selectedLinesSorted()
    .map((l) =>
      l.syllables
        .map((s) => s.text)
        .join('')
        .trim(),
    )
    .join('\n')
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // Clipboard blocked
  }
}

/** Bookmarks the selection, or removes the bookmarks if all of it is bookmarked */
export function toggleBookmark(target: 'lines' | 'syllables') {
  const runtime = useRuntimeStore()
  const items: (LyricLine | LyricSyllable)[] =
    target === 'lines' ? [...runtime.selectedLines] : [...runtime.selectedSyllables]
  if (!items.length) return
  const value = items.some((i) => !i.bookmarked)
  items.forEach((i) => (i.bookmarked = value))
}
export const allBookmarked = (target: 'lines' | 'syllables') => {
  const runtime = useRuntimeStore()
  const items = target === 'lines' ? runtime.selectedLines : runtime.selectedSyllables
  return items.size > 0 && [...items].every((i) => i.bookmarked)
}

/** Moves the selected lines one step up or down, keeping their order */
export function moveLines(delta: -1 | 1) {
  const core = useCoreStore()
  const runtime = useRuntimeStore()
  const lines = core.lyricLines
  const selected = runtime.selectedLines
  if (!selected.size) return
  const indexes = lines.map((l, i) => (selected.has(l) ? i : -1)).filter((i) => i !== -1)
  if (delta < 0 ? indexes[0] === 0 : indexes.at(-1) === lines.length - 1) return
  const order = delta < 0 ? indexes : [...indexes].reverse()
  for (const i of order) {
    const [line] = lines.splice(i, 1)
    lines.splice(i + delta, 0, line!)
  }
  const first = Math.min(...indexes) + delta
  nextTick(() => useStaticStore().scrollToHook?.(first, { align: 'nearest' }))
}
export function canMoveLines(delta: -1 | 1) {
  const core = useCoreStore()
  const selected = useRuntimeStore().selectedLines
  if (!selected.size) return false
  const edge = delta < 0 ? core.lyricLines[0] : core.lyricLines.at(-1)
  return !!edge && !selected.has(edge)
}

/**
 * Merges words into one: the selected words when several are selected next to each other in
 * one line, or the selected word with the one after it.
 */
export function mergeSyllables() {
  const core = useCoreStore()
  const runtime = useRuntimeStore()
  const syls = selectedSylsSorted()
  if (!syls.length) return
  const line = core.lyricLines.find((l) => l.syllables.includes(syls[0]!))
  if (!line) return
  const from = line.syllables.indexOf(syls[0]!)
  let to = line.syllables.indexOf(syls.at(-1)!)
  if (syls.length === 1) to = from + 1
  if (to <= from || to >= line.syllables.length) return
  // Only a run of words in this line: stop at the first gap in the selection
  if (syls.length > 1)
    for (let i = from; i <= to; i++)
      if (!runtime.selectedSyllables.has(line.syllables[i]!)) {
        to = i - 1
        break
      }
  if (to <= from) return
  const run = line.syllables.slice(from, to + 1)
  const merged = run[0]!
  merged.text = run.map((s) => s.text).join('')
  merged.romanization = run
    .map((s) => s.romanization)
    .filter(Boolean)
    .join('')
  merged.endTime = Math.max(...run.map((s) => s.endTime))
  merged.startTime = Math.min(...run.map((s) => s.startTime))
  merged.bookmarked = run.some((s) => s.bookmarked)
  line.syllables.splice(from + 1, to - from)
  alignLineTime(line)
  runtime.selectLineSyl(line, merged)
}
export function canMergeSyllables() {
  const core = useCoreStore()
  const syls = useRuntimeStore().selectedSyllables
  if (!syls.size) return false
  const first = [...syls][0]!
  const line = core.lyricLines.find((l) => l.syllables.includes(first))
  if (!line) return false
  return syls.size > 1 || line.syllables.indexOf(first) < line.syllables.length - 1
}

/** Selects every word of the lines the selected words are in */
export function selectWholeLines() {
  const core = useCoreStore()
  const runtime = useRuntimeStore()
  const lines = core.lyricLines.filter((l) =>
    l.syllables.some((s) => runtime.selectedSyllables.has(s)),
  )
  if (!lines.length) return
  runtime.selectLine(...lines)
}
