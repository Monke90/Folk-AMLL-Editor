<template>
  <div class="spec-options">
    <div v-for="row in rows" :key="row.key" class="spec-option">
      <span :title="row.tip">{{ row.label }}</span>
      <SelectButton
        :model-value="prefStore[row.key]"
        :options="row.options"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        :disabled="row.disabled"
        size="small"
        @update:model-value="(v) => set(row.key, v)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed } from 'vue'

import { usePrefStore } from '@states/stores'

import { SelectButton } from 'primevue'

const tt = t.spectrogram.options
const prefStore = usePrefStore()

type Key =
  | 'spectrogramStyle'
  | 'spectrogramFrequencyScale'
  | 'spectrogramTopFrequency'
  | 'spectrogramFollow'
  | 'spectrogramLanes'

function set(key: Key, value: string | boolean) {
  ;(prefStore as Record<Key, string | boolean>)[key] = value
}

const rows = computed(() => {
  const bars = prefStore.spectrogramStyle === 'bars'
  const list: {
    key: Key
    label: string
    tip: string
    disabled?: boolean
    options: { label: string; value: string | boolean }[]
  }[] = [
    {
      key: 'spectrogramStyle',
      label: tt.style(),
      tip: tt.styleTip(),
      options: [
        { label: tt.bars(), value: 'bars' },
        { label: tt.frequencies(), value: 'spectrogram' },
      ],
    },
    {
      key: 'spectrogramFrequencyScale',
      label: tt.scale(),
      tip: tt.scaleTip(),
      disabled: bars,
      options: [
        { label: tt.linear(), value: 'linear' },
        { label: tt.log(), value: 'log' },
        { label: tt.mel(), value: 'mel' },
      ],
    },
    {
      key: 'spectrogramTopFrequency',
      label: tt.top(),
      tip: tt.topTip(),
      disabled: bars,
      options: [
        { label: tt.full(), value: 'full' },
        { label: tt.voice(), value: 'voice' },
      ],
    },
    {
      key: 'spectrogramFollow',
      label: tt.follow(),
      tip: tt.followTip(),
      options: [
        { label: tt.off(), value: 'off' },
        { label: tt.page(), value: 'page' },
        { label: tt.centre(), value: 'smooth' },
      ],
    },
    {
      key: 'spectrogramLanes',
      label: tt.overlaps(),
      tip: tt.overlapsTip(),
      options: [
        { label: tt.ownRows(), value: true },
        { label: tt.onTop(), value: false },
      ],
    },
  ]
  return list
})
</script>

<style lang="scss">
.spec-options {
  display: grid;
  // The choices fill the rest of the row, so every row ends at the same place
  grid-template-columns: auto 1fr;
  gap: 0.5rem 0.9rem;
  align-items: center;
}
.spec-option {
  display: contents;
  > span {
    font-size: 0.85rem;
    color: var(--p-text-muted-color);
  }
  > .p-selectbutton {
    display: flex;
    width: 100%;
    > .p-togglebutton {
      flex: 1 1 auto;
      justify-content: center;
      white-space: nowrap;
    }
  }
}
</style>
