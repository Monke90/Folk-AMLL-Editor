<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="tt.title()"
    class="lint-dialog"
    :draggable="false"
  >
    <template #header>
      <div class="lint-head">
        <span class="lint-title">{{ tt.title() }}</span>
        <button
          class="lint-icon-btn"
          v-tooltip.bottom="tt.refresh()"
          @click="lintService.refresh()"
        >
          <i class="pi pi-refresh"></i>
        </button>
      </div>
    </template>

    <div class="lint-filters" role="tablist">
      <button
        v-for="f in filters"
        :key="f.key"
        class="lint-chip"
        :class="[f.key, { active: filter === f.key }]"
        role="tab"
        :aria-selected="filter === f.key"
        @click="filter = f.key"
      >
        <span v-if="f.key !== 'all'" class="lint-dot" :class="f.key"></span>
        <span v-else>{{ tt.all() }}</span>
        {{ f.count }}
      </button>
      <span class="lint-filters-spacer"></span>
      <button v-if="ignoredCount" class="lint-link" @click="lintService.clearIgnored()">
        {{ tt.showIgnored(ignoredCount) }}
      </button>
    </div>

    <div v-if="!prefStore.lintEnabled" class="lint-empty">{{ tt.disabled() }}</div>
    <div v-else-if="!shown.length" class="lint-empty">
      <i class="pi pi-check-circle"></i>{{ tt.noIssues() }}
    </div>
    <ul v-else class="lint-list">
      <li v-for="issue in shown" :key="issue.key" class="lint-row" :class="issue.severity">
        <span class="lint-sev" :class="issue.severity" :aria-label="tt.severity[issue.severity]()">
          <TitlebarIcon :name="issue.severity" />
        </span>
        <div class="lint-body">
          <div class="lint-message">{{ issue.message }}</div>
          <div class="lint-meta">
            <code class="lint-rule">{{ issue.rule }}</code>
            <span class="lint-sep">•</span>
            <span>{{ issue.lineNumber ? tt.line(issue.lineNumber) : tt.file() }}</span>
          </div>
        </div>
        <div class="lint-actions">
          <button
            v-if="issue.fix"
            class="lint-icon-btn"
            v-tooltip.left="issue.fix.label"
            :aria-label="issue.fix.label"
            @click="lintService.applyFix(issue)"
          >
            <TitlebarIcon name="tools" />
          </button>
          <button
            class="lint-icon-btn"
            v-tooltip.left="tt.ignore()"
            :aria-label="tt.ignore()"
            @click="lintService.ignore(issue)"
          >
            <i class="pi pi-eye-slash"></i>
          </button>
          <button
            v-if="issue.line"
            class="lint-icon-btn"
            v-tooltip.left="tt.jump()"
            :aria-label="tt.jump()"
            @click="jump(issue)"
          >
            <i class="pi pi-reply jump-icon"></i>
          </button>
        </div>
      </li>
    </ul>

    <template #footer>
      <Button :label="tt.close()" severity="secondary" @click="visible = false" />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, nextTick } from 'vue'

import type { LintIssue, LintSeverity } from '@core/lint'

import { lintService } from '@states/services/lint'
import { useCoreStore, usePrefStore, useRuntimeStore, useStaticStore } from '@states/stores'

import TitlebarIcon from '@ui/titlebar/TitlebarIcon.vue'
import { Button, Dialog } from 'primevue'

import { DialogKey } from '..'

const tt = t.lint.ui
const coreStore = useCoreStore()
const prefStore = usePrefStore()
const runtimeStore = useRuntimeStore()
const staticStore = useStaticStore()

const visible = computed({
  get: () => runtimeStore.dialogShown[DialogKey.Lint],
  set: (v) => (runtimeStore.dialogShown[DialogKey.Lint] = v),
})

const filter = lintService.filter

const issues = lintService.issues
const ignoredCount = lintService.ignoredCount
const count = (s: LintSeverity) => issues.value.filter((i) => i.severity === s).length
const filters = computed(() => [
  { key: 'all' as const, count: issues.value.length },
  { key: 'error' as const, count: count('error') },
  { key: 'warning' as const, count: count('warning') },
  { key: 'info' as const, count: count('info') },
])
const shown = computed(() =>
  filter.value === 'all' ? issues.value : issues.value.filter((i) => i.severity === filter.value),
)

function jump(issue: LintIssue) {
  const line = issue.line
  if (!line) return
  const index = coreStore.lyricLines.indexOf(line)
  if (index === -1) return
  if (issue.syllables.length) runtimeStore.selectLineSyl(line, ...issue.syllables)
  else runtimeStore.selectLine(line)
  visible.value = false
  nextTick(() => staticStore.scrollToHook?.(index, { align: 'center' }))
}
</script>

<style lang="scss">
.lint-dialog {
  width: min(40rem, 94vw);
  .p-dialog-content {
    padding-bottom: 0.25rem;
  }
}
.lint-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  .lint-title {
    font-size: 1.25rem;
    font-weight: 700;
  }
}
.lint-icon-btn {
  all: unset;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.9rem;
  height: 1.9rem;
  border-radius: 7px;
  color: var(--p-text-muted-color);
  border: 1px solid var(--p-content-border-color);
  background: var(--p-content-background);
  cursor: pointer;
  transition:
    background-color 0.15s,
    color 0.15s;
  .tb-icon {
    width: 1rem;
    height: 1rem;
    --tb-knock: var(--p-content-background);
  }
  .jump-icon {
    transform: scaleX(-1);
  }
  &:hover {
    color: var(--p-primary-color);
    background: color-mix(in srgb, var(--p-primary-color) 10%, var(--p-content-background));
    .tb-icon {
      --tb-knock: color-mix(in srgb, var(--p-primary-color) 10%, var(--p-content-background));
    }
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: 1px;
  }
}
.lint-filters {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 0.75rem;
  .lint-filters-spacer {
    flex: 1;
  }
}
.lint-chip {
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.6rem;
  border-radius: 7px;
  border: 1px solid var(--p-content-border-color);
  font-size: 0.85rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  color: var(--p-text-color);
  &.active {
    border-color: color-mix(in srgb, var(--p-primary-color) 55%, var(--p-content-border-color));
    background: color-mix(in srgb, var(--p-primary-color) 14%, var(--p-content-background));
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
  }
}
.lint-link {
  all: unset;
  font-size: 0.85rem;
  color: var(--p-primary-color);
  cursor: pointer;
  &:hover {
    text-decoration: underline;
  }
}
.lint-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 2.5rem 0;
  color: var(--p-text-muted-color);
}
.lint-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: min(55vh, 34rem);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.lint-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem 0.75rem;
  border-radius: 9px;
  background: color-mix(in srgb, var(--p-text-color) 4%, var(--p-content-background));
  .lint-sev {
    display: inline-flex;
    .tb-icon {
      width: 1.25rem;
      height: 1.25rem;
    }
    &.error {
      color: var(--lint-error);
    }
    &.warning {
      color: var(--lint-warning);
    }
    &.info {
      color: var(--lint-info);
    }
  }
  .lint-body {
    flex: 1;
    min-width: 0;
  }
  .lint-message {
    font-weight: 500;
  }
  .lint-meta {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.15rem;
    font-size: 0.8rem;
    color: var(--p-text-muted-color);
  }
  .lint-rule {
    font-size: 0.75rem;
    padding: 0 0.3rem;
    border-radius: 4px;
    background: color-mix(in srgb, var(--p-text-color) 8%, transparent);
  }
  .lint-actions {
    display: flex;
    gap: 0.3rem;
    flex-shrink: 0;
  }
}
</style>
