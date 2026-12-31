<template>
  <PrefItem :label="tt.servicesTitle()" :desc="tt.servicesDesc()" wide stacked>
    <div class="tr-keys-grid">
      <label v-for="p in keyed" :key="p.id" class="tr-keys-row">
        <span class="tr-keys-name">
          {{ p.name }}
          <a v-if="p.keyUrl" :href="p.keyUrl" target="_blank" rel="noopener">{{ tt.getKey() }}</a>
        </span>
        <Password
          :model-value="translateKeys[p.id] ?? ''"
          :feedback="false"
          toggle-mask
          :placeholder="tt.keyPlaceholder()"
          size="small"
          fluid
          @update:model-value="(v: string) => setKey(p.id, v)"
        />
      </label>
    </div>
  </PrefItem>
</template>

<script setup lang="ts">
import { t } from '@i18n'

import { PROVIDERS, type ProviderId } from '@core/translate/providers'
import { translateKeys } from '@core/translate/settings'

import PrefItem from './PrefItem.vue'
import { Password } from 'primevue'

const tt = t.translate
const keyed = PROVIDERS.filter((p) => p.key !== 'none')
function setKey(id: ProviderId, value: string) {
  const next = { ...translateKeys.value, [id]: value.trim() }
  if (!next[id]) delete next[id]
  translateKeys.value = next
}
</script>

<style lang="scss">
.tr-keys-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem 0.75rem;
}
.tr-keys-row {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}
.tr-keys-name {
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
  display: flex;
  justify-content: space-between;
  a {
    color: var(--p-primary-color);
  }
}
</style>
