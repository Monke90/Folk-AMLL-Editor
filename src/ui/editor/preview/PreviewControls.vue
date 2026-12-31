<template>
  <div class="preview-controls">
    <SelectButton
      v-model="pref.previewRenderer"
      :options="rendererOptions"
      option-label="label"
      option-value="value"
      :allow-empty="false"
      size="small"
      :aria-label="tt.renderer()"
    />
    <Button
      icon="mdi mdi-tune-variant"
      size="small"
      severity="secondary"
      :text="flat"
      :aria-label="tt.customize()"
      v-tooltip.bottom="tt.customize()"
      @click="optionsPanel?.toggle($event)"
    />
    <Popover ref="optionsPanel" class="preview-options-popover">
      <PreviewOptions />
    </Popover>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { ref } from 'vue'

import { usePrefStore } from '@states/stores'

import PreviewOptions from './PreviewOptions.vue'
import { Button, Popover, SelectButton } from 'primevue'

defineProps<{ flat?: boolean }>()
const tt = t.editor.preview.options
const pref = usePrefStore()
const optionsPanel = ref<InstanceType<typeof Popover>>()
const rendererOptions = [
  { value: 'spicy', label: 'Spicy' },
  { value: 'amll', label: 'AMLL' },
]
</script>

<style lang="scss">
.preview-controls {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}
.preview-options-popover {
  width: min(30rem, 92vw);
  max-height: 75vh;
  overflow-y: auto;
}
</style>
