<template>
  <li class="cl-row" :class="{ done: entry.completed, editing }">
    <Checkbox
      :modelValue="entry.completed"
      binary
      :inputId="`cl-${entry.id}`"
      :aria-label="entry.completed ? tt.reopen() : tt.markDone()"
      @update:modelValue="emit('toggle')"
    />
    <img v-if="entry.cover" :src="entry.cover" alt="" class="cl-cover" loading="lazy" />
    <label class="cl-text" :for="`cl-${entry.id}`">
      <span class="cl-title">
        <span class="cl-song">{{ entry.song }}</span>
        <span v-if="entry.artist" class="cl-artist">{{ entry.artist }}</span>
      </span>
      <span v-if="entry.notes" class="cl-notes">{{ entry.notes }}</span>
    </label>
    <span class="cl-date" :title="new Date(entry.createdAt).toLocaleString()">{{ added }}</span>
    <div class="cl-actions">
      <a
        v-if="entry.spotifyId"
        :href="`https://open.spotify.com/track/${entry.spotifyId}`"
        target="_blank"
        rel="noopener noreferrer"
        class="cl-spotify mdi mdi-spotify"
        :aria-label="tt.openSpotify()"
        :data-tip="tt.openSpotify()"
      ></a>
      <Button
        icon="mdi mdi-pencil-outline"
        variant="text"
        severity="secondary"
        size="small"
        rounded
        :aria-label="tt.edit()"
        v-tooltip="tt.edit()"
        @click="emit('edit')"
      />
      <Button
        icon="mdi mdi-trash-can-outline"
        variant="text"
        severity="danger"
        size="small"
        rounded
        :aria-label="tt.delete()"
        v-tooltip="tt.delete()"
        @click="emit('remove')"
      />
    </div>
  </li>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed } from 'vue'

import type { ChecklistEntry } from '@core/checklist/logic'

import { Button, Checkbox } from 'primevue'

const tt = t.checklist
const props = defineProps<{ entry: ChecklistEntry; editing: boolean }>()
const emit = defineEmits<{ toggle: []; edit: []; remove: [] }>()

const added = computed(() => {
  if (!props.entry.createdAt) return ''
  const days = Math.floor((Date.now() - props.entry.createdAt) / 86400000)
  if (days < 1) return tt.today()
  if (days < 30) return tt.daysAgo({ n: days })
  return new Date(props.entry.createdAt).toLocaleDateString()
})
</script>

<style lang="scss" scoped>
.cl-cover {
  width: 2.4rem;
  height: 2.4rem;
  flex: none;
  border-radius: 0.35rem;
  object-fit: cover;
  .done & {
    opacity: 0.55;
    filter: grayscale(0.6);
  }
}
.cl-spotify {
  display: inline-grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  color: var(--p-text-muted-color);
  font-size: 1.1rem;
  text-decoration: none;
  &:hover {
    color: #1db954;
    background: var(--p-content-hover-background);
  }
}
.cl-row {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.5rem 0.4rem 0.5rem 0.7rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
  transition:
    background-color 0.15s,
    border-color 0.15s;
  &:hover {
    background: var(--p-content-hover-background);
  }
  &.editing {
    border-color: var(--p-primary-color);
  }
  &.done .cl-song {
    text-decoration: line-through;
    opacity: 0.55;
  }
  &.done .cl-artist,
  &.done .cl-notes {
    opacity: 0.45;
  }
}
.cl-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  cursor: pointer;
}
.cl-title {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  min-width: 0;
}
.cl-song {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cl-artist {
  flex: 1;
  min-width: 0;
  font-size: 0.88rem;
  opacity: 0.7;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cl-notes {
  margin-top: 0.1rem;
  font-size: 0.82rem;
  opacity: 0.7;
  white-space: pre-wrap;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.cl-date {
  flex: none;
  font-size: 0.75rem;
  opacity: 0.5;
}
.cl-actions {
  display: flex;
  flex: none;
  opacity: 0.55;
  transition: opacity 0.15s;
}
.cl-row:hover .cl-actions,
.cl-row:focus-within .cl-actions {
  opacity: 1;
}
@media (hover: none) {
  .cl-actions {
    opacity: 1;
  }
}
</style>
