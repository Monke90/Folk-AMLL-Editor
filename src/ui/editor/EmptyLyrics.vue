<template>
  <div class="empty-lyrics">
    <div class="empty-lyrics-card">
      <div class="empty-lyrics-icon"><i class="mdi mdi-music-note-plus"></i></div>
      <div class="empty-lyrics-title">{{ tt.title() }}</div>
      <div class="empty-lyrics-text">{{ props.timing ? tt.textTiming() : tt.text() }}</div>
      <div class="empty-lyrics-actions">
        <Button
          size="small"
          icon="mdi mdi-book-open-page-variant-outline"
          :label="tt.startGuide()"
          @click="runtimeStore.dialogShown.startGuide = true"
        />
        <Button
          size="small"
          severity="secondary"
          icon="mdi mdi-download-outline"
          :label="tt.importLyrics()"
          @click="runtimeStore.openSidebar(SidebarKey.ImportLyrics)"
        />
        <Button
          size="small"
          severity="secondary"
          icon="mdi mdi-folder-open-outline"
          :label="tt.openTTML()"
          @click="emitGlobalKeyboard('open')"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'

import { emitGlobalKeyboard } from '@core/hotkey'

import { useRuntimeStore } from '@states/stores'

import { SidebarKey } from '@ui/sidebar'

import { Button } from 'primevue'

/** Shown in place of the editor while there are no lyric lines */
const props = defineProps<{ timing?: boolean }>()
const tt = t.emptyLyrics
const runtimeStore = useRuntimeStore()
</script>

<style lang="scss">
.empty-lyrics {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 1.5rem;
  pointer-events: none;
}
.empty-lyrics-card {
  pointer-events: auto;
  max-width: 34rem;
  width: 100%;
  padding: 2.2rem 2rem 2rem;
  border-radius: 16px;
  text-align: center;
  border: 1px solid var(--p-content-border-color);
  background:
    radial-gradient(
      90% 70% at 50% 0%,
      color-mix(in srgb, var(--p-primary-color) 10%, transparent),
      transparent 70%
    ),
    var(--p-content-background);
  box-shadow: 0 18px 50px rgb(0 0 0 / 0.12);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
}
.empty-lyrics-icon {
  display: grid;
  place-items: center;
  width: 3.2rem;
  height: 3.2rem;
  border-radius: 14px;
  font-size: 1.7rem;
  color: var(--p-primary-color);
  background: color-mix(in srgb, var(--p-primary-color) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--p-primary-color) 28%, transparent);
  margin-bottom: 0.3rem;
}
.empty-lyrics-title {
  font-size: 1.45rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--p-text-color);
}
.empty-lyrics-text {
  max-width: 28rem;
  line-height: 1.55;
  color: var(--p-text-muted-color);
}
.empty-lyrics-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem;
  margin-top: 0.9rem;
}
</style>
