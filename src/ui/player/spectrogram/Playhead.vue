<template>
  <div
    class="spectrogram-playhead"
    :style="{
      transform: `translate3d(${playheadLeft}px, 0, 0)`,
      height: `${ctx.displayHeight.value}px`,
    }"
  >
    <!-- A handle on the line's foot, as in Spicy's spectrogram (there it hangs from the top):
         drag it to move through the song -->
    <div
      class="spectrogram-playhead-handle"
      :class="{ dragging }"
      role="slider"
      :aria-label="t.spectrogram.playhead()"
      :aria-valuenow="Math.round(audioEngine.amendedProgressComputed.value)"
      @pointerdown="onPointerDown"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, ref } from 'vue'

import { audioEngine } from '@core/audio'
import { useSpectrogramContext } from '@core/spectrogram/SpectrogramContext'

const ctx = useSpectrogramContext()

const playheadLeft = computed(
  () => (audioEngine.amendedProgressComputed.value / 1000) * ctx.zoom.value - ctx.scrollLeft.value,
)

const dragging = ref(false)

function onPointerDown(e: PointerEvent) {
  if (e.button !== 0) return
  e.preventDefault()
  e.stopPropagation()
  const handle = e.currentTarget as HTMLElement
  const container = handle.closest('.spectrogram-container') as HTMLElement | null
  if (!container) return
  handle.setPointerCapture(e.pointerId)
  dragging.value = true
  const seekTo = (clientX: number) => {
    const rect = container.getBoundingClientRect()
    const x = Math.min(Math.max(clientX - rect.left, 0), rect.width)
    const ms = ((x + ctx.scrollLeft.value) / ctx.zoom.value) * 1000
    const length = audioEngine.lengthComputed.value
    audioEngine.seek(Math.min(Math.max(ms, 0), length || ms))
  }
  const onMove = (ev: PointerEvent) => seekTo(ev.clientX)
  const onUp = () => {
    dragging.value = false
    handle.removeEventListener('pointermove', onMove)
    handle.removeEventListener('pointerup', onUp)
    handle.removeEventListener('pointercancel', onUp)
  }
  handle.addEventListener('pointermove', onMove)
  handle.addEventListener('pointerup', onUp)
  handle.addEventListener('pointercancel', onUp)
}
</script>

<style lang="scss">
.spectrogram-playhead {
  position: absolute;
  top: 0;
  left: 0;
  will-change: transform;
  width: 0;
  pointer-events: none;
  z-index: 11;
  box-shadow: var(--p-primary-color) 0 0 0 1px;
}

// An upward triangle whose tip touches the line, at the bottom of the spectrogram
.spectrogram-playhead-handle {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 0;
  height: 0;
  border-left: 8px solid transparent;
  border-right: 8px solid transparent;
  border-bottom: 12px solid var(--p-primary-color);
  transform: translateX(-50%);
  pointer-events: auto;
  cursor: ew-resize;
  touch-action: none;
  filter: drop-shadow(0 0 2px rgb(0 0 0 / 0.5));
  transition: border-bottom-color 0.15s;

  // A wider area to grab than the triangle itself
  &::before {
    content: '';
    position: absolute;
    left: -12px;
    right: -12px;
    top: -4px;
    height: 20px;
    width: 24px;
  }

  &:hover,
  &.dragging {
    border-bottom-color: var(--p-primary-hover-color, var(--p-primary-color));
    filter: drop-shadow(0 0 4px color-mix(in srgb, var(--p-primary-color) 60%, transparent));
  }
}
</style>
