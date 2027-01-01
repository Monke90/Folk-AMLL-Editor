import { computed, ref } from 'vue'

import { audioEngine } from '@core/audio'
import { checklist } from '@core/checklist/store'
import { fileState } from '@core/file'
import { View } from '@core/types'

import { useCoreStore, useRuntimeStore } from '@states/stores'

import type { RpcContext, RpcMode } from './activity'

const norm = (s?: string) => (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/**
 * What is happening in the editor, for Discord Rich Presence and its preview in Settings.
 * `now` ticks every second so a preview's timer moves.
 */
export function useRpcContext(modeNames: Record<RpcMode, string>) {
  const coreStore = useCoreStore()
  const runtimeStore = useRuntimeStore()
  const { playingComputed, progressComputed, lengthComputed, activatedRef } = audioEngine
  const now = ref(Date.now())
  const timer = setInterval(() => (now.value = Date.now()), 1000)

  const first = (key: string) => coreStore.metadata[key]?.[0]?.trim() || undefined
  const title = computed(() => first('musicName') ?? first('ti'))
  const artist = computed(() => first('artists') ?? first('ar'))

  const mode = computed<RpcMode>(() => {
    if (activatedRef.value && playingComputed.value) return 'playing'
    if (!coreStore.lyricLines.length) return 'idle'
    if (runtimeStore.currentView === View.Timing) return 'time'
    if (runtimeStore.currentView === View.Preview) return 'preview'
    return 'edit'
  })

  const progress = computed(() => {
    let done = 0
    let total = 0
    for (const line of coreStore.lyricLines) {
      if (line.ignoreInTiming) continue
      for (const s of line.syllables) {
        if (!s.text.trim()) continue
        total++
        if (s.endTime > s.startTime && (s.startTime > 0 || s.endTime > 0)) done++
      }
    }
    return total ? (done / total) * 100 : 0
  })

  // A cover from the checklist, when the song there has the same title and artist
  const cover = computed(() => {
    const t = norm(title.value)
    if (!t) return undefined
    const a = norm(artist.value)
    return checklist.value.find(
      (e) => e.cover && norm(e.song) === t && (!a || norm(e.artist) === a),
    )?.cover
  })

  const context = computed<RpcContext>(() => ({
    mode: mode.value,
    modeLabel: modeNames[mode.value],
    title: title.value,
    artist: artist.value,
    file: fileState.displayFilenameComputed.value,
    lines: coreStore.lyricLines.length,
    progress: progress.value,
    sessionStart: fileState.openedAtComputed.value,
    positionMs: progressComputed.value,
    lengthMs: lengthComputed.value,
    cover: cover.value,
    now: now.value,
  }))

  return { context, stop: () => clearInterval(timer) }
}
