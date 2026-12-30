<template>
  <div class="lint-rules-pref">
    <div class="lint-rules-head">
      <span class="lint-rules-legend">
        <span v-for="o in levelOptions" :key="o.value">
          <span class="lint-dot" :class="o.value"></span>{{ o.label }}
        </span>
      </span>
      <Button
        size="small"
        severity="secondary"
        text
        icon="pi pi-refresh"
        :label="tt.resetRules()"
        :disabled="!Object.keys(prefStore.lintRules).length"
        @click="prefStore.lintRules = {}"
      />
    </div>
    <div v-for="group in groups" :key="group.category" class="lint-rules-group">
      <div class="lint-rules-cat">{{ tt.category[group.category]() }}</div>
      <div class="lint-rules-grid">
        <div v-for="rule in group.rules" :key="rule.id" class="lint-rule-row">
          <span
            class="lint-rule-name"
            :class="{ off: level(rule.id) === 'off' }"
            :title="ruleName(rule.id)"
            >{{ ruleName(rule.id) }}</span
          >
          <span class="lint-level-picker" role="radiogroup" :aria-label="ruleName(rule.id)">
            <button
              v-for="o in levelOptions"
              :key="o.value"
              role="radio"
              :aria-checked="level(rule.id) === o.value"
              :aria-label="o.label"
              :title="o.label"
              :class="[o.value, { active: level(rule.id) === o.value }]"
              @click="setLevel(rule.id, o.value)"
            ></button>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed } from 'vue'

import { type LintCategory, type LintSeverity, lintRules } from '@core/lint'

import { usePrefStore } from '@states/stores'

import { Button } from 'primevue'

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

const levelOptions: { value: Level; label: string }[] = [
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
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  padding: 0.55rem 0.7rem;
  border-radius: 8px;
  border: 1px solid var(--p-content-border-color);
}
.lint-rules-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.lint-rules-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  font-size: 0.75rem;
  color: var(--p-text-muted-color);
  > span {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }
  .lint-dot.off {
    background: var(--p-content-border-color);
  }
}
.lint-rules-cat {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
  margin-bottom: 0.15rem;
}
.lint-rules-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
  column-gap: 1.2rem;
}
.lint-rule-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: 1.65rem;
  .lint-rule-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.85rem;
    &.off {
      color: var(--p-text-muted-color);
      text-decoration: line-through;
    }
  }
}
// Four dots: error, warning, info, off. The chosen one is filled.
.lint-level-picker {
  display: inline-flex;
  flex-shrink: 0;
  gap: 0.15rem;
  button {
    all: unset;
    width: 0.95rem;
    height: 0.95rem;
    border-radius: 50%;
    cursor: pointer;
    box-shadow: inset 0 0 0 1.5px var(--c);
    opacity: 0.45;
    transition:
      opacity 0.12s,
      background-color 0.12s;
    &.error {
      --c: var(--lint-error);
    }
    &.warning {
      --c: var(--lint-warning);
    }
    &.info {
      --c: var(--lint-info);
    }
    &.off {
      --c: var(--p-text-muted-color);
    }
    &:hover {
      opacity: 1;
    }
    &.active {
      opacity: 1;
      background: var(--c);
    }
    &:focus-visible {
      outline: 2px solid var(--p-primary-color);
      outline-offset: 1px;
    }
  }
}
</style>
