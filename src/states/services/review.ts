import { useLocalStorage } from '@vueuse/core'
import { cloneDeep } from 'lodash-es'
import { computed, ref, shallowRef, toRaw } from 'vue'

import type { ReviewExportFormat } from '@core/review/export'
import type { ReviewFlag, ReviewLine, ReviewTrackInfo, SavedReview } from '@core/review/types'
import type { LyricLine, Persist } from '@core/types'

import { useCoreStore } from '@states/stores'

/**
 * Review mode: a reviewer loads someone's TTML, raises flags on words, lines or
 * songwriters, and copies them as a Discord or Spicy message. After bob's TTML-Editor
 * TTML Reviewer (AGPL-3.0).
 */

const open = ref(false)
const track = shallowRef<ReviewTrackInfo | null>(null)
const lines = shallowRef<ReviewLine[]>([])
const flags = ref<ReviewFlag[]>([])
let nextFlagId = 1

const zoom = useLocalStorage('folk-review-zoom', 1)
const lineNumbers = useLocalStorage('folk-review-line-numbers', true)
const format = useLocalStorage<ReviewExportFormat>('folk-review-format', 'discord')
const showPreview = useLocalStorage('folk-review-preview', true)
const saved = useLocalStorage<SavedReview[]>('folk-review-saved', [])

const firstOf = (meta: Persist['metadata'], ...keys: string[]) => {
  for (const k of keys) {
    const v = meta[k]?.[0]
    if (v) return v
  }
  return ''
}

function toReviewLines(source: readonly LyricLine[]): ReviewLine[] {
  return source.map((line, i) => {
    const words = line.syllables.map((s) => ({
      id: s.id,
      word: s.text,
      startTime: s.startTime,
      endTime: s.endTime,
      romanWord: s.romanization || undefined,
    }))
    return {
      id: line.id,
      lineNumber: i + 1,
      startTime: line.startTime || words.find((w) => w.startTime)?.startTime || 0,
      endTime: line.endTime,
      isBg: line.background,
      isDuet: line.duet,
      words,
      text: words.map((w) => w.word).join(''),
      roman: line.romanization || undefined,
    }
  })
}

function load(data: Persist, info: Omit<ReviewTrackInfo, 'title' | 'artist' | 'songwriters'>) {
  const meta = data.metadata
  track.value = {
    ...info,
    title: firstOf(meta, 'musicName', 'ti') || info.fileName || '',
    artist: firstOf(meta, 'artists', 'ar'),
    album: firstOf(meta, 'album', 'al') || undefined,
    songwriters: meta.songwriters ? [...meta.songwriters] : [],
  }
  lines.value = toReviewLines(data.lines)
  flags.value = []
  nextFlagId = 1
}

function loadCurrentProject() {
  const core = useCoreStore()
  load(
    { lines: cloneDeep(toRaw(core.lyricLines)), metadata: cloneDeep(toRaw(core.metadata)) },
    { sourceType: 'current-project' },
  )
}
function loadFile(data: Persist, fileName: string, rawXml: string) {
  load(data, { sourceType: 'file', fileName, rawXml })
}

function saveFlag(flag: Omit<ReviewFlag, 'id'> & { id?: number }) {
  if (flag.id) {
    flags.value = flags.value.map((f) => (f.id === flag.id ? (flag as ReviewFlag) : f))
    return
  }
  flags.value = [...flags.value, { ...flag, id: nextFlagId++ }]
}
function deleteFlag(id: number) {
  flags.value = flags.value.filter((f) => f.id !== id)
}

/** Keeps the review to come back to later, replacing an older save of the same song */
function saveReview() {
  const t = track.value
  if (!t) return null
  const key = `${t.title}\u0000${t.artist}\u0000${t.fileName ?? ''}`
  const entry: SavedReview = {
    id: key,
    title: t.title,
    artist: t.artist,
    album: t.album,
    songwriters: t.songwriters,
    fileName: t.fileName,
    rawXml: t.rawXml,
    lines: lines.value,
    flags: flags.value,
    savedAt: Date.now(),
  }
  saved.value = [entry, ...saved.value.filter((s) => s.id !== key)].slice(0, 50)
  return entry
}
function openSaved(id: string) {
  const s = saved.value.find((x) => x.id === id)
  if (!s) return false
  track.value = {
    title: s.title,
    artist: s.artist,
    album: s.album,
    songwriters: s.songwriters,
    fileName: s.fileName,
    rawXml: s.rawXml,
    sourceType: s.fileName ? 'file' : 'current-project',
  }
  lines.value = s.lines
  flags.value = s.flags
  nextFlagId = Math.max(0, ...s.flags.map((f) => f.id)) + 1
  return true
}
function deleteSaved(id: string) {
  saved.value = saved.value.filter((s) => s.id !== id)
}

function enter() {
  open.value = true
}
function exit() {
  open.value = false
}

export const reviewService = {
  open,
  track,
  lines,
  flags,
  zoom,
  lineNumbers,
  format,
  showPreview,
  saved,
  loaded: computed(() => !!track.value),
  enter,
  exit,
  loadCurrentProject,
  loadFile,
  saveFlag,
  deleteFlag,
  saveReview,
  openSaved,
  deleteSaved,
}
