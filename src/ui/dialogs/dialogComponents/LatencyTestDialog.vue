<template>
  <Dialog v-model:visible="visible" :header="tt.header()" class="latency-dialog" modal>
    <div class="latency-content">
      <div class="latency-hint">{{ tt.hint() }}</div>
      <button
        class="latency-pad"
        :class="{ running, flash }"
        :disabled="!running"
        @pointerdown.prevent="tap"
      >
        <span class="latency-beats">
          <span
            v-for="i in BEATS"
            :key="i"
            class="latency-beat"
            :class="{ done: i <= beat, warm: i <= WARMUP }"
          ></span>
        </span>
        <span class="latency-pad-label">{{ running ? tt.tapHere() : tt.ready() }}</span>
      </button>
      <div class="latency-result">
        <template v-if="result !== null">
          <span class="latency-value">{{ result > 0 ? '+' : '' }}{{ result }} ms</span>
          <span class="latency-spread">{{ tt.spread(spread) }}</span>
        </template>
        <span v-else-if="taps.length">{{ tt.taps(taps.length) }}</span>
        <span v-else class="latency-current">{{ tt.current(prefStore.globalLatencyMs) }}</span>
      </div>
    </div>
    <template #footer>
      <Button
        :label="running ? tt.stop() : result === null ? tt.start() : tt.again()"
        :icon="running ? 'pi pi-stop' : 'pi pi-play'"
        severity="secondary"
        @click="running ? stop() : start()"
      />
      <Button :label="tt.apply()" :disabled="result === null" @click="apply" />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { onBeforeUnmount, ref, watch } from 'vue'

import { audioEngine } from '@core/audio'

import { usePrefStore } from '@states/stores'

import { Button, Dialog } from 'primevue'

const tt = t.latencyTest
const [visible] = defineModel<boolean>({ required: true })
const prefStore = usePrefStore()

/** 100 BPM: slow enough to tap along without rushing */
const BEAT_MS = 600
const BEATS = 20
/** The first taps are while people find the beat, so they don't count */
const WARMUP = 4
const LEAD_MS = 800

const running = ref(false)
const beat = ref(0)
const flash = ref(false)
const taps = ref<number[]>([])
const result = ref<number | null>(null)
const spread = ref(0)

let ctx: AudioContext | null = null
let beatTimes: number[] = []
let timers: ReturnType<typeof setTimeout>[] = []
// Every click is scheduled when the test starts, so stopping has to silence these too
let clicks: OscillatorNode[] = []

function click(at: number, accent: boolean) {
  const osc = ctx!.createOscillator()
  const gain = ctx!.createGain()
  osc.frequency.value = accent ? 1320 : 880
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(0.6, at + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.06)
  osc.connect(gain).connect(ctx!.destination)
  osc.start(at)
  osc.stop(at + 0.08)
  clicks.push(osc)
}

async function start() {
  stop()
  // The song would drown out the clicks
  audioEngine.pause()
  ctx ??= new AudioContext()
  await ctx.resume()
  taps.value = []
  result.value = null
  beat.value = 0
  const perfNow = performance.now()
  const ctxNow = ctx.currentTime
  // The sound leaves the speakers this much after it is scheduled
  const outMs = ((ctx.outputLatency || 0) + (ctx.baseLatency || 0)) * 1000
  beatTimes = []
  for (let i = 0; i < BEATS; i++) {
    const offset = LEAD_MS + i * BEAT_MS
    click(ctxNow + offset / 1000, i % 4 === 0)
    // Compare taps with when the click is played, not when it is heard: the gap between
    // the two is part of the delay the setting has to make up for
    beatTimes.push(perfNow + offset)
    timers.push(
      setTimeout(() => {
        beat.value = i + 1
        flash.value = true
        timers.push(setTimeout(() => (flash.value = false), 90))
      }, offset + outMs),
    )
  }
  timers.push(setTimeout(finish, LEAD_MS + BEATS * BEAT_MS + 300))
  running.value = true
}

function tap() {
  if (!running.value) return
  const now = performance.now()
  // The beat this tap is closest to
  let best = 0
  for (let i = 1; i < beatTimes.length; i++)
    if (Math.abs(now - beatTimes[i]!) < Math.abs(now - beatTimes[best]!)) best = i
  if (best < WARMUP) return
  const offset = now - beatTimes[best]!
  if (Math.abs(offset) < BEAT_MS / 2) taps.value = [...taps.value, offset]
}

function finish() {
  clicks = []
  running.value = false
  const sorted = [...taps.value].sort((a, b) => a - b)
  if (sorted.length < 5) {
    result.value = null
    return
  }
  const median = sorted[Math.floor(sorted.length / 2)]!
  // How far most taps were from that, so people can tell a steady result from a guess
  const deviations = sorted.map((v) => Math.abs(v - median)).sort((a, b) => a - b)
  spread.value = Math.round(deviations[Math.floor(deviations.length / 2)]!)
  result.value = Math.round(median)
}

function stop() {
  timers.forEach(clearTimeout)
  timers = []
  for (const osc of clicks) {
    try {
      osc.stop()
    } catch {
      // Already stopped
    }
    osc.disconnect()
  }
  clicks = []
  flash.value = false
  running.value = false
}
function apply() {
  if (result.value === null) return
  prefStore.globalLatencyMs = result.value
  visible.value = false
}

function onKey(e: KeyboardEvent) {
  if (!running.value || e.repeat) return
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault()
    e.stopPropagation()
    tap()
  }
}
watch(visible, (v) => {
  if (v) window.addEventListener('keydown', onKey, true)
  else {
    stop()
    window.removeEventListener('keydown', onKey, true)
  }
})
onBeforeUnmount(() => {
  stop()
  window.removeEventListener('keydown', onKey, true)
  void ctx?.close()
})
</script>

<style lang="scss">
.latency-dialog {
  width: 26rem;
  max-width: 95vw;
}
.latency-content {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}
.latency-hint {
  font-size: 0.9rem;
  color: var(--p-text-muted-color);
}
.latency-pad {
  all: unset;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  height: 9rem;
  border-radius: 14px;
  border: 1px solid var(--p-content-border-color);
  background: color-mix(in srgb, var(--p-primary-color) 6%, var(--p-content-background));
  cursor: default;
  transition:
    background 0.08s,
    transform 0.08s;
  &.running {
    cursor: pointer;
  }
  &.flash {
    background: color-mix(in srgb, var(--p-primary-color) 28%, var(--p-content-background));
  }
  &:active.running {
    transform: scale(0.985);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
  }
}
.latency-pad-label {
  font-weight: 600;
}
.latency-beats {
  display: flex;
  gap: 0.3rem;
}
.latency-beat {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 50%;
  background: var(--p-content-border-color);
  &.warm {
    opacity: 0.55;
  }
  &.done {
    background: var(--p-primary-color);
  }
}
.latency-result {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 0.6rem;
  min-height: 2rem;
  .latency-value {
    font-family: var(--font-monospace);
    font-size: 1.6rem;
    font-weight: 700;
  }
  .latency-spread,
  .latency-current {
    color: var(--p-text-muted-color);
    font-size: 0.9rem;
  }
}
</style>
