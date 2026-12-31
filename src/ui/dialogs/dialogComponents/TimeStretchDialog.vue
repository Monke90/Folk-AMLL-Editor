<template>
  <Dialog class="thin-padding" v-model:visible="visible" :header="tt.header()">
    <div class="stretch-content" v-focustrap>
      <div class="stretch-hint">{{ tt.hint() }}</div>
      <label class="stretch-field">
        <span>{{ tt.factor() }}</span>
        <InputNumber
          v-model="percent"
          class="stretch-percent"
          suffix=" %"
          :min-fraction-digits="0"
          :max-fraction-digits="3"
          :min="10"
          :max="1000"
          :step="0.1"
          show-buttons
          button-layout="horizontal"
          fluid
          :use-grouping="false"
        />
      </label>
      <div class="stretch-or">{{ tt.orLengths() }}</div>
      <div class="stretch-lengths">
        <InputText v-model="fromLength" :placeholder="tt.from()" size="small" />
        <i class="pi pi-arrow-right"></i>
        <InputText v-model="toLength" :placeholder="tt.to()" size="small" />
        <Button
          size="small"
          severity="secondary"
          :label="tt.useLengths()"
          :disabled="lengthFactor === null"
          @click="percent = Math.round(lengthFactor! * 100000) / 1000"
        />
      </div>
      <label class="stretch-field">
        <span>{{ tt.anchor() }}</span>
        <SelectButton
          v-model="anchor"
          :options="anchorOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          size="small"
        />
      </label>
      <div class="stretch-buttons">
        <Button
          :label="tt.applyToLines(runtimeStore.selectedLines.size)"
          icon="pi pi-bars"
          severity="secondary"
          fluid
          :disabled="!valid || !runtimeStore.selectedLines.size"
          @click="apply([...runtimeStore.selectedLines])"
        />
        <Button
          :label="tt.applyToAll()"
          icon="pi pi-file"
          fluid
          :disabled="!valid"
          @click="apply(coreStore.lyricLines)"
        />
      </div>
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, ref } from 'vue'

import type { LyricLine } from '@core/types'

import { useCoreStore, useRuntimeStore } from '@states/stores'

import { str2ms } from '@utils/formatTime'

import { Button, Dialog, InputNumber, InputText, SelectButton } from 'primevue'

const tt = t.timeStretch
const [visible] = defineModel<boolean>({ required: true })
const coreStore = useCoreStore()
const runtimeStore = useRuntimeStore()

const percent = ref<number | null>(100)
const fromLength = ref('')
const toLength = ref('')
const lengthFactor = computed(() => {
  const a = str2ms(fromLength.value.trim())
  const b = str2ms(toLength.value.trim())
  return a && b ? b / a : null
})
const anchorOptions = [
  { value: 'start', label: tt.anchorStart() },
  { value: 'first', label: tt.anchorFirst() },
]
const anchor = ref<'start' | 'first'>('start')
const valid = computed(() => !!percent.value && percent.value !== 100)

/**
 * Moves every time away from (or towards) the anchor by the factor, to fix lyrics that
 * slowly drift out of sync. Untimed words stay untimed.
 */
function apply(lines: readonly LyricLine[]) {
  if (!percent.value) return
  const factor = percent.value / 100
  const timed = lines.flatMap((l) => l.syllables).filter((s) => s.startTime || s.endTime)
  const origin = anchor.value === 'first' ? Math.min(...timed.map((s) => s.startTime), Infinity) : 0
  const base = Number.isFinite(origin) ? origin : 0
  const scale = (ms: number) => Math.max(0, Math.round(base + (ms - base) * factor))
  for (const line of lines) {
    if (line.startTime || line.endTime) {
      line.startTime = scale(line.startTime)
      line.endTime = scale(line.endTime)
    }
    for (const syl of line.syllables) {
      if (!syl.startTime && !syl.endTime) continue
      syl.startTime = scale(syl.startTime)
      syl.endTime = scale(syl.endTime)
    }
  }
}
</script>

<style lang="scss">
.stretch-content {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  width: 24rem;
  max-width: 100%;
}
.stretch-hint,
.stretch-or {
  font-size: 0.9rem;
  color: var(--p-text-muted-color);
}
.stretch-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.9rem;
}
.stretch-percent .p-inputtext {
  font-family: var(--font-monospace);
  width: 0;
}
.stretch-lengths {
  display: grid;
  grid-template-columns: 1fr auto 1fr auto;
  align-items: center;
  gap: 0.4rem;
  .p-inputtext {
    width: 100%;
    font-family: var(--font-monospace);
  }
  .pi {
    opacity: 0.6;
  }
}
.stretch-buttons {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.3rem;
}
</style>
