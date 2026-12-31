<template>
  <div class="freq-ruler" aria-hidden="true">
    <div v-for="mark in marks" :key="mark.hz" class="freq-mark" :style="{ top: `${mark.top}px` }">
      <span>{{ mark.label }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { useSpectrogramContext } from '@core/spectrogram/SpectrogramContext'
import {
  TOP_FREQUENCY_LIMITS,
  formatHz,
  frequencyRulerLabels,
  ratioAtFrequency,
  spectrogramTopFrequency,
} from '@core/spectrogram/frequencyScale'

import { usePrefStore } from '@states/stores'

const props = defineProps<{ sampleRate: number }>()
const ctx = useSpectrogramContext()
const prefStore = usePrefStore()

// Must match the worker's FFT size
const FFT_SIZE = 1024

const marks = computed(() => {
  // A label right at the top edge is drawn under its tick instead of over it
  const scale = prefStore.spectrogramFrequencyScale
  const top = spectrogramTopFrequency(
    props.sampleRate,
    FFT_SIZE,
    TOP_FREQUENCY_LIMITS[prefStore.spectrogramTopFrequency],
  )
  const h = ctx.displayHeight.value
  const out: { hz: number; top: number; label: string }[] = []
  for (const hz of frequencyRulerLabels(scale, top)) {
    const y = (1 - ratioAtFrequency(scale, hz, top)) * h
    // Keep labels inside the view and apart from each other
    if (y < 0 || y > h - 6) continue
    if (out.length && y - out[out.length - 1]!.top < 16) continue
    out.push({ hz, top: y, label: formatHz(hz) })
  }
  return out
})
</script>

<style lang="scss">
.freq-ruler {
  position: absolute;
  inset: 0 auto 0 0;
  width: 2.6rem;
  pointer-events: none;
  z-index: 2;
  background: linear-gradient(to right, rgb(0 0 0 / 0.45), transparent);
}
.freq-mark {
  position: absolute;
  left: 0;
  right: 0;
  height: 0;
  border-top: 1px solid rgb(255 255 255 / 0.35);
  width: 0.4rem;
  span {
    position: absolute;
    left: 0.5rem;
    top: -0.45rem;
    font-family: var(--font-monospace);
    font-size: 0.65rem;
    line-height: 1;
    color: rgb(255 255 255 / 0.85);
    text-shadow: 0 0 3px rgb(0 0 0 / 0.9);
    white-space: nowrap;
  }
  &.below span {
    top: 0.15rem;
  }
}
</style>
