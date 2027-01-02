<template>
  <Transition name="update-prompt">
    <aside v-if="shown" class="update-prompt" role="status" aria-live="polite">
      <div class="up-head">
        <span class="up-icon"
          ><i class="mdi mdi-arrow-up-circle-outline" aria-hidden="true"
        /></span>
        <div class="up-titles">
          <div class="up-title">{{ tu.ready({ v: appUpdate.version }) }}</div>
          <div class="up-sub">{{ sub }}</div>
        </div>
      </div>
      <div v-if="appUpdate.notes && appUpdate.state === 'available'" class="up-notes">
        {{ appUpdate.notes }}
      </div>
      <div v-if="working" class="up-bar" :class="{ unknown: !appUpdate.total }">
        <i :style="{ width: appUpdate.total ? `${percent}%` : undefined }" />
      </div>
      <div class="up-actions">
        <Button
          v-if="!working"
          size="small"
          severity="secondary"
          variant="text"
          :label="tu.later()"
          @click="dismissAppUpdate"
        />
        <Button
          size="small"
          icon="mdi mdi-restart"
          :label="tu.install()"
          :loading="working"
          @click="installAppUpdate"
        />
      </div>
    </aside>
  </Transition>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed } from 'vue'

import { appUpdate, dismissAppUpdate, installAppUpdate } from '@core/updater'

import { Button } from 'primevue'

const tu = t.updater
const working = computed(() => ['downloading', 'installing'].includes(appUpdate.state))
const shown = computed(
  () =>
    working.value ||
    (appUpdate.state === 'available' &&
      !appUpdate.silent &&
      appUpdate.dismissedVersion !== appUpdate.version),
)
const percent = computed(() =>
  appUpdate.total ? Math.min(100, Math.round((appUpdate.downloaded / appUpdate.total) * 100)) : 0,
)
const sub = computed(() =>
  appUpdate.state === 'downloading'
    ? appUpdate.total
      ? tu.downloading({ p: percent.value })
      : tu.downloadingUnknown()
    : appUpdate.state === 'installing'
      ? tu.installing()
      : tu.readyDesc(),
)
</script>

<style lang="scss">
.update-prompt {
  position: fixed;
  right: 1.2rem;
  bottom: 5.2rem;
  z-index: 1100;
  width: 21rem;
  box-sizing: border-box;
  padding: 0.9rem 0.9rem 0.7rem;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--p-text-color) 11%, transparent);
  background: color-mix(in srgb, var(--p-content-background) 90%, transparent);
  backdrop-filter: blur(18px) saturate(1.4);
  box-shadow: 0 14px 38px -10px rgb(0 0 0 / 0.45);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.up-head {
  display: flex;
  gap: 0.65rem;
  align-items: flex-start;
}
.up-icon {
  flex-shrink: 0;
  width: 2.1rem;
  height: 2.1rem;
  border-radius: 9px;
  display: grid;
  place-items: center;
  font-size: 1.25rem;
  color: var(--p-primary-color);
  background: color-mix(in srgb, var(--p-primary-color) 14%, transparent);
}
.up-title {
  font-weight: 600;
}
.up-sub {
  font-size: 0.85rem;
  color: var(--p-text-muted-color);
  margin-top: 0.1rem;
}
.up-notes {
  max-height: 6.5rem;
  overflow-y: auto;
  white-space: pre-line;
  font-size: 0.85rem;
  line-height: 1.45;
  color: var(--p-text-muted-color);
  padding: 0.5rem 0.6rem;
  border-radius: 8px;
  background: color-mix(in srgb, var(--p-text-color) 5%, transparent);
}
.up-bar {
  height: 6px;
  border-radius: 3px;
  overflow: hidden;
  background: color-mix(in srgb, var(--p-text-color) 10%, transparent);
  i {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--p-primary-color);
    transition: width 0.2s;
  }
  &.unknown i {
    width: 35%;
    animation: up-bar-slide 1.1s ease-in-out infinite;
  }
}
@keyframes up-bar-slide {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(300%);
  }
}
.up-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
}
.update-prompt-enter-active {
  transition:
    opacity 0.18s ease-out,
    transform 0.3s cubic-bezier(0.2, 1.25, 0.4, 1);
}
.update-prompt-leave-active {
  transition:
    opacity 0.15s,
    transform 0.15s;
}
.update-prompt-enter-from,
.update-prompt-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.97);
}
</style>
