<template>
  <div class="speed-pane">
    <div class="speed-head">
      <span class="speed-icon"><i class="mdi mdi-speedometer" aria-hidden="true" /></span>
      <div class="speed-titles">
        <div class="speed-title">{{ tt.speedTitle() }}</div>
        <div class="speed-sub">{{ tt.speedSub() }}</div>
      </div>
      <span class="speed-value monospace">{{ display }}×</span>
    </div>

    <div class="seg-group speed-presets" role="group" :aria-label="tt.speedTitle()">
      <button
        v-for="p in PRESETS"
        :key="p"
        type="button"
        class="seg-btn"
        :aria-pressed="Math.abs(playbackRateRef - p) < 0.001"
        :disabled="runtimeStore.isPreviewView"
        @click="setRate(p)"
      >
        {{ p }}×
      </button>
    </div>

    <div class="speed-slider-row">
      <span class="speed-end">{{ MINRATE }}×</span>
      <Slider
        class="speed-slider from-middle"
        :min="-DOMAIN"
        :max="DOMAIN"
        :step="1"
        v-model="rateSliderRef"
        :disabled="runtimeStore.isPreviewView"
      />
      <span class="speed-end">{{ MAXRATE }}×</span>
    </div>

    <div class="speed-fine">
      <button
        type="button"
        class="speed-step"
        :disabled="runtimeStore.isPreviewView || playbackRateRef <= MINRATE"
        :aria-label="tt.slower()"
        v-tooltip="tt.slower()"
        @click="setRate(playbackRateRef - STEP)"
      >
        <i class="mdi mdi-minus" aria-hidden="true" />
      </button>
      <InputNumber
        class="monospace speed-input"
        :min="MINRATE"
        :max="MAXRATE"
        :step="STEP"
        :minFractionDigits="2"
        :maxFractionDigits="2"
        suffix="×"
        size="small"
        placeholder="1.00×"
        v-model="rateInputRef"
        :disabled="runtimeStore.isPreviewView"
      />
      <button
        type="button"
        class="speed-step"
        :disabled="runtimeStore.isPreviewView || playbackRateRef >= MAXRATE"
        :aria-label="tt.faster()"
        v-tooltip="tt.faster()"
        @click="setRate(playbackRateRef + STEP)"
      >
        <i class="mdi mdi-plus" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="speed-reset"
        :disabled="runtimeStore.isPreviewView || Math.abs(playbackRateRef - 1) < 0.001"
        @click="setRate(1)"
      >
        <i class="mdi mdi-restore" aria-hidden="true" />{{ tt.resetTo('1×') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, ref, watch } from 'vue'

import { audioEngine } from '@core/audio'

import { useRuntimeStore } from '@states/stores'

import { InputNumber, Slider } from 'primevue'

const { playbackRateRef } = audioEngine
const runtimeStore = useRuntimeStore()

const tt = t.player

const MAXRATE = 2
const MINRATE = 0.25
const STEP = 0.05
const DOMAIN = 100
const SMOOTH = 1.8
const PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2]

const clamp = (r: number) => Math.min(Math.max(Math.round(r * 100) / 100, MINRATE), MAXRATE)
const setRate = (r: number) => (playbackRateRef.value = clamp(r))
const display = computed(() => playbackRateRef.value.toFixed(2))

const rateInputRef = ref<number | undefined>(parseFloat(playbackRateRef.value.toFixed(2)))

const sliderToRate = (x: number) => {
  if (x > 0) return 1 + (MAXRATE - 1) * (x / DOMAIN) ** SMOOTH
  if (x < 0) return 1 - (1 - MINRATE) * (-x / DOMAIN) ** SMOOTH
  return 1
}
const rateToSlider = (r: number) => {
  if (r > 1) return DOMAIN * ((r - 1) / (MAXRATE - 1)) ** (1 / SMOOTH)
  if (r < 1) return -DOMAIN * ((1 - r) / (1 - MINRATE)) ** (1 / SMOOTH)
  return 0
}

watch(playbackRateRef, (value) => {
  rateInputRef.value = parseFloat(value.toFixed(2))
})
watch(rateInputRef, (value) => {
  if (value === undefined) rateInputRef.value = 1.0
  else playbackRateRef.value = Math.min(Math.max(value, MINRATE), MAXRATE)
})

const rateSliderRef = computed({
  get: () => rateToSlider(playbackRateRef.value),
  set: (v: number) => (playbackRateRef.value = sliderToRate(v)),
})
</script>

<style lang="scss">
.speed-pane {
  width: 20rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}
.speed-head {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}
.speed-icon {
  flex-shrink: 0;
  width: 2.1rem;
  height: 2.1rem;
  border-radius: 9px;
  display: grid;
  place-items: center;
  font-size: 1.2rem;
  color: var(--p-primary-color);
  background: color-mix(in srgb, var(--p-primary-color) 14%, transparent);
}
.speed-titles {
  flex: 1;
  min-width: 0;
}
.speed-title {
  font-weight: 600;
}
.speed-sub {
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
}
.speed-value {
  font-size: 1.35rem;
  font-weight: 600;
  color: var(--p-primary-color);
}
.speed-presets {
  display: flex;
  width: 100%;
  .seg-btn {
    flex: 1;
    min-width: 0;
    padding-inline: 0;
    font-size: 0.74rem;
    font-variant-numeric: tabular-nums;
  }
}
.speed-slider-row {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0 0.15rem;
}
.speed-end {
  font-size: 0.75rem;
  color: var(--p-text-muted-color);
  font-variant-numeric: tabular-nums;
}
.speed-slider {
  flex: 1;
}
// The track fills from the middle (1×) towards the handle
.speed-slider.from-middle {
  background: linear-gradient(
    90deg,
    var(--p-slider-range-background) 50%,
    var(--p-slider-track-background) 50%
  );
  .p-slider-range {
    background: linear-gradient(
      90deg,
      var(--p-slider-track-background) 50%,
      var(--p-slider-range-background) 50%
    );
  }
}
.speed-fine {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.speed-step,
.speed-reset {
  height: 2rem;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--p-text-color) 12%, transparent);
  background: color-mix(in srgb, var(--p-text-color) 5%, transparent);
  color: var(--p-text-color);
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s,
    color 0.15s;
  &:hover:not(:disabled) {
    border-color: color-mix(in srgb, var(--p-primary-color) 55%, transparent);
    background: color-mix(in srgb, var(--p-primary-color) 12%, transparent);
    color: var(--p-primary-color);
  }
  &:disabled {
    opacity: 0.45;
    cursor: default;
  }
}
.speed-step {
  width: 2rem;
  display: grid;
  place-items: center;
  font-size: 1rem;
}
.speed-input {
  width: 5.2rem;
  .p-inputtext {
    width: 100%;
    height: 2rem;
    text-align: center;
    font-size: 0.95rem !important;
    border-radius: 8px;
  }
}
.speed-reset {
  margin-left: auto;
  padding: 0 0.6rem;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.82rem;
  white-space: nowrap;
}
</style>
