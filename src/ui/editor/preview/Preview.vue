<template>
  <div class="preview-host" :class="{ docked }">
    <SpicyRenderer v-if="pref.previewRenderer === 'spicy'" :docked />
    <AmllRenderer v-else :docked />
    <PreviewControls v-if="!docked" class="preview-overlay-controls" />
  </div>
</template>

<script setup lang="ts">
import { usePrefStore } from '@states/stores'

import AmllRenderer from './AmllRenderer.vue'
import PreviewControls from './PreviewControls.vue'
import SpicyRenderer from './SpicyRenderer.vue'

defineProps<{ docked?: boolean }>()
const pref = usePrefStore()
</script>

<style lang="scss">
.preview-host {
  position: relative;
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  > :first-child {
    flex: 1;
    min-height: 0;
  }
  &:hover .preview-overlay-controls,
  .preview-overlay-controls:focus-within {
    opacity: 1;
  }
}
// Over the lyrics, faint until the pointer is on the preview
.preview-overlay-controls {
  position: absolute;
  top: 0.6rem;
  right: 0.6rem;
  z-index: 20;
  padding: 0.25rem;
  border-radius: 10px;
  background: color-mix(in srgb, #000 35%, transparent);
  backdrop-filter: blur(10px);
  opacity: 0.35;
  transition: opacity 0.2s;
}
</style>
