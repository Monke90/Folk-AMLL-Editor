<template>
  <Dialog v-model:visible="visible" :header="tt.header()" class="history-dialog" modal>
    <div class="history-hint">{{ tt.hint() }}</div>
    <div v-if="loading" class="history-empty"><i class="pi pi-spin pi-spinner"></i></div>
    <div v-else-if="!snapshots.length" class="history-empty">{{ tt.empty() }}</div>
    <ul v-else class="history-list">
      <li v-for="s in snapshots" :key="s.id" class="history-row">
        <div class="history-main">
          <div class="history-name">{{ s.name }}</div>
          <div class="history-meta">{{ formatWhen(s.at) }} · {{ tt.counts(s.lines, s.words) }}</div>
        </div>
        <Button size="small" :label="tt.restore()" @click="restore(s.id)" />
        <Button
          size="small"
          severity="secondary"
          text
          icon="pi pi-trash"
          :aria-label="tt.delete()"
          v-tooltip.left="tt.delete()"
          @click="remove(s.id)"
        />
      </li>
    </ul>
    <template #footer>
      <Button :label="tt.saveNow()" icon="pi pi-history" severity="secondary" @click="saveNow" />
      <Button :label="t.lint.ui.close()" @click="visible = false" />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { currentLocaleItem, t } from '@i18n'
import { ref, watch } from 'vue'

import { type SnapshotInfo, snapshotService } from '@states/services/snapshots'

import { Button, Dialog } from 'primevue'

const tt = t.history
const [visible] = defineModel<boolean>({ required: true })
const snapshots = ref<SnapshotInfo[]>([])
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    snapshots.value = await snapshotService.list()
  } finally {
    loading.value = false
  }
}
watch(visible, (v) => v && void load(), { immediate: true })

const rtf = new Intl.RelativeTimeFormat(currentLocaleItem.code, { numeric: 'auto' })
function formatWhen(at: number) {
  const mins = Math.round((at - Date.now()) / 60000)
  if (Math.abs(mins) < 60) return rtf.format(mins, 'minute')
  const hours = Math.round(mins / 60)
  if (Math.abs(hours) < 24) return rtf.format(hours, 'hour')
  return new Date(at).toLocaleString(currentLocaleItem.code)
}
async function restore(id: number) {
  try {
    if (await snapshotService.restore(id)) visible.value = false
  } catch {
    // The user chose to keep the current lyrics
  }
}
async function remove(id: number) {
  await snapshotService.remove(id)
  await load()
}
async function saveNow() {
  await snapshotService.take()
  await load()
}
</script>

<style lang="scss">
.history-dialog {
  width: 34rem;
  max-width: 95vw;
}
.history-hint {
  font-size: 0.9rem;
  color: var(--p-text-muted-color);
  margin-bottom: 0.75rem;
}
.history-empty {
  padding: 2rem 0;
  text-align: center;
  color: var(--p-text-muted-color);
}
.history-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 55vh;
  overflow: auto;
}
.history-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem 0.25rem;
  border-bottom: 1px solid var(--p-content-border-color);
  .history-main {
    flex: 1;
    min-width: 0;
  }
  .history-name {
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .history-meta {
    font-size: 0.82rem;
    color: var(--p-text-muted-color);
  }
}
</style>
