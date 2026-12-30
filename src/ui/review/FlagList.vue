<template>
  <ul class="flag-list">
    <li v-for="f in flags" :key="f.id">
      <span class="flag-badge">{{ getFlagLabel(f) }}</span>
      <q>{{ f.quotedText }}</q>
      <span v-if="f.notes" class="flag-note">{{ f.notes }}</span>
      <span class="flag-buttons">
        <Button :label="t.review.edit()" size="small" text @click="emit('edit', f)" />
        <Button
          :label="t.review.remove()"
          size="small"
          text
          severity="danger"
          @click="reviewService.deleteFlag(f.id)"
        />
      </span>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { t } from '@i18n'

import { getFlagLabel } from '@core/review/templates'
import type { ReviewFlag } from '@core/review/types'

import { reviewService } from '@states/services/review'

import { Button } from 'primevue'

defineProps<{ flags: ReviewFlag[] }>()
const emit = defineEmits<{ edit: [flag: ReviewFlag] }>()
</script>

<style lang="scss" scoped>
.flag-list {
  flex-basis: 100%;
  margin: 0.1rem 0 0.2rem;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  font-size: 0.85rem;
}
li {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 0.2rem 0.5rem;
}
.flag-badge {
  padding: 0.05rem 0.45rem;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 700;
  color: #fff;
  background: var(--lint-error);
}
q {
  font-weight: 600;
  color: var(--lint-error);
}
.flag-note {
  color: var(--p-text-muted-color);
  font-style: italic;
}
.flag-buttons {
  margin-left: auto;
  display: inline-flex;
}
</style>
