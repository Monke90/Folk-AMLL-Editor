<template>
  <aside class="preview-dock" :aria-label="tt.dockTitle()">
    <div class="preview-dock-head">
      <span>{{ tt.dockTitle() }}</span>
      <PreviewControls flat class="preview-dock-controls" />
      <Button
        icon="pi pi-times"
        size="small"
        text
        severity="secondary"
        :aria-label="tt.closeDock()"
        v-tooltip.left="tt.closeDock()"
        @click="pref.previewDock = false"
      />
    </div>
    <Preview docked />
  </aside>
</template>

<script setup lang="ts">
import { t } from '@i18n'

import { usePrefStore } from '@states/stores'

import Preview from './Preview.vue'
import PreviewControls from './PreviewControls.vue'
import { Button } from 'primevue'

const tt = t.editor.preview.options
const pref = usePrefStore()
</script>

<style lang="scss">
// The preview beside the editor, on the right
.preview-dock {
  width: 30rem;
  max-width: 36vw;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  margin: 0.5rem 0.5rem 0.5rem 0;
  border-radius: 10px;
  border: 1px solid var(--p-content-border-color);
  overflow: hidden;
  animation: fade 0.25s;
  .preview-host {
    border-radius: 0 0 10px 10px;
    overflow: hidden;
  }
}
.preview-dock-head {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.3rem 0.3rem 0.8rem;
  .preview-dock-controls {
    margin-left: auto;
  }
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--p-text-muted-color);
  border-bottom: 1px solid var(--p-content-border-color);
}
</style>
