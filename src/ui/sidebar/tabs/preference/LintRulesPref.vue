<template>
  <div class="lint-rules-pref">
    <div v-for="group in groups" :key="group.category" class="lint-rules-group">
      <div class="lint-rules-cat">{{ tt.category[group.category]() }}</div>
      <div v-for="rule in group.rules" :key="rule.id" class="lint-rule-row">
        <span class="lint-rule-name" :class="{ off: level(rule.id) === 'off' }">
          <span class="lint-dot" :class="level(rule.id)"></span>{{ ruleName(rule.id) }}
        </span>
        <Select
          :model-value="level(rule.id)"
          :options="levelOptions"
          option-label="label"
          option-value="value"
          size="small"
          class="lint-rule-level"
          @update:model-value="(v: Level) => setLevel(rule.id, v)"
        />
      </div>
    </div>
    <Button
      class="lint-rules-reset"
      size="small"
      severity="secondary"
      icon="pi pi-refresh"
      :label="tt.resetRules()"
      :disabled="!Object.keys(prefStore.lintRules).length"
      @click="prefStore.lintRules = {}"
    />
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed } from 'vue'

import { type LintCategory, type LintSeverity, lintRules } from '@core/lint'

import { usePrefStore } from '@states/stores'

import { Button, Select } from 'primevue'

const tt = t.lint.ui
const prefStore = usePrefStore()
type Level = LintSeverity | 'off'

const names = t.lint.rules as unknown as Record<string, { name: () => string }>
const ruleName = (id: string) => names[id]?.name() ?? id

const categories: LintCategory[] = ['timing', 'text', 'structure', 'metadata']
const groups = computed(() =>
  categories.map((category) => ({
    category,
    rules: lintRules.filter((r) => r.category === category),
  })),
)

const levelOptions = [
  { value: 'error', label: tt.severity.error() },
  { value: 'warning', label: tt.severity.warning() },
  { value: 'info', label: tt.severity.info() },
  { value: 'off', label: tt.off() },
]

function level(id: string): Level {
  const setting = prefStore.lintRules[id]
  if (setting?.enabled === false) return 'off'
  return setting?.severity ?? lintRules.find((r) => r.id === id)!.defaultSeverity
}
function setLevel(id: string, value: Level) {
  const rule = lintRules.find((r) => r.id === id)!
  const next = { ...prefStore.lintRules }
  if (value === rule.defaultSeverity) delete next[id]
  else if (value === 'off') next[id] = { enabled: false }
  else next[id] = { severity: value }
  prefStore.lintRules = next
}
</script>

<style lang="scss">
.lint-rules-pref {
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}
.lint-rules-cat {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
  margin-bottom: 0.25rem;
}
.lint-rule-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.2rem 0;
  .lint-rule-name {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.9rem;
    &.off {
      color: var(--p-text-muted-color);
    }
  }
  .lint-dot.off {
    background: var(--p-content-border-color);
  }
  .lint-rule-level {
    width: 7.5rem;
    flex-shrink: 0;
  }
}
.lint-rules-reset {
  align-self: flex-start;
}
</style>
