import { watch } from 'vue'

import { audioEngine } from '@core/audio'

import { usePrefStore } from '@states/stores'

import type { SpectrogramContext } from './SpectrogramContext'

/** How long following waits after the user scrolls or drags the view themselves */
const USER_PAUSE_MS = 2500

/**
 * Keeps the playhead in view while the song plays. "page" turns a page when the playhead
 * nears the right edge (or has left the view); "smooth" keeps it in the middle.
 */
export function useFollowPlayhead(ctx: SpectrogramContext) {
  const prefStore = usePrefStore()
  let userUntil = 0
  let pointerDown = false

  const markUser = () => (userUntil = performance.now() + USER_PAUSE_MS)

  watch(audioEngine.amendedProgressComputed, (ms) => {
    const mode = prefStore.spectrogramFollow
    if (mode === 'off' || !audioEngine.playingComputed.value) return
    if (pointerDown || performance.now() < userUntil) return
    const width = ctx.containerWidth.value
    if (!width) return
    const x = (ms / 1000) * ctx.zoom.value
    const maxScroll = Math.max(0, ctx.totalContentWidth.value - width)
    const clamp = (v: number) => Math.max(0, Math.min(maxScroll, v))
    const onScreen = x - ctx.scrollLeft.value
    if (mode === 'smooth') ctx.scrollLeft.value = clamp(x - width / 2)
    else if (onScreen > width * 0.92 || onScreen < 0) ctx.scrollLeft.value = clamp(x - width * 0.08)
  })

  return {
    /** Call from wheel handlers so a manual scroll isn't undone straight away */
    markUser,
    onPointerDown: () => {
      pointerDown = true
      const up = () => {
        pointerDown = false
        markUser()
        window.removeEventListener('pointerup', up)
      }
      window.addEventListener('pointerup', up)
    },
  }
}
