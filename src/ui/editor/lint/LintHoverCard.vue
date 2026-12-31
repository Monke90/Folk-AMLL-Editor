<template>
  <Teleport to="body">
    <Transition name="lint-card">
      <div
        v-if="lintHover"
        class="lint-card"
        :class="`sev-${lintHover.issues[0]!.severity}`"
        :style="position"
        role="tooltip"
        @mouseenter="keepLintHover"
        @mouseleave="hideLintHoverSoon"
      >
        <div v-for="issue in lintHover.issues" :key="issue.key" class="lint-card-item">
          <div class="lint-card-message">
            <span class="lint-card-dot" :class="issue.severity"></span>{{ issue.message }}
          </div>
          <div class="lint-card-actions">
            <button v-if="issue.fix" class="lint-card-fix" @click="fix(issue)">
              {{ issue.fix.label }}
            </button>
            <span class="lint-card-spacer"></span>
            <button
              class="lint-card-ignore"
              v-tooltip.bottom="tt.ignore()"
              :aria-label="tt.ignore()"
              @click="ignore(issue)"
            >
              <i class="pi pi-eye-slash"></i>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed } from 'vue'

import type { LintIssue } from '@core/lint'

import { lintService } from '@states/services/lint'

import { hideLintHover, hideLintHoverSoon, keepLintHover, lintHover } from './hover'

const tt = t.lint.ui

const CARD_WIDTH = 320
const position = computed(() => {
  const a = lintHover.value?.anchor
  if (!a) return {}
  const left = Math.min(Math.max(8, a.left), window.innerWidth - CARD_WIDTH - 8)
  // Below the word, or above it when there is no room underneath
  const below = a.bottom + 8
  const flip = below + 140 > window.innerHeight
  return flip
    ? { left: `${left}px`, bottom: `${window.innerHeight - a.top + 8}px` }
    : { left: `${left}px`, top: `${below}px` }
})

function fix(issue: LintIssue) {
  lintService.applyFix(issue)
  hideLintHover()
}
function ignore(issue: LintIssue) {
  lintService.ignore(issue)
  hideLintHover()
}
</script>

<style lang="scss">
.lint-card {
  position: fixed;
  z-index: 1200;
  width: 320px;
  padding: 0.75rem 0.85rem;
  border-radius: 12px;
  border: 1px solid var(--p-content-border-color);
  // A soft glow in the problem's colour, like a lit edge
  background:
    radial-gradient(
      120% 90% at 30% 0%,
      color-mix(in srgb, var(--sev) 22%, transparent),
      transparent 60%
    ),
    var(--p-content-background);
  box-shadow: 0 10px 30px rgb(0 0 0 / 0.25);
  color: var(--p-text-color);
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  &.sev-error {
    --sev: var(--lint-error);
  }
  &.sev-warning {
    --sev: var(--lint-warning);
  }
  &.sev-info {
    --sev: var(--lint-info);
  }
}
.lint-card-item + .lint-card-item {
  padding-top: 0.6rem;
  border-top: 1px solid var(--p-content-border-color);
}
.lint-card-message {
  display: flex;
  align-items: baseline;
  gap: 0.45rem;
  font-size: 0.95rem;
  line-height: 1.35;
}
.lint-card-dot {
  flex-shrink: 0;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  transform: translateY(-0.05rem);
  &.error {
    background: var(--lint-error);
  }
  &.warning {
    background: var(--lint-warning);
  }
  &.info {
    background: var(--lint-info);
  }
}
.lint-card-actions {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.55rem;
  .lint-card-spacer {
    flex: 1;
  }
}
.lint-card-fix {
  all: unset;
  padding: 0.3rem 0.7rem;
  border-radius: 6px;
  font-size: 0.85rem;
  font-weight: 600;
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
  cursor: pointer;
  &:hover {
    filter: brightness(1.08);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: 2px;
  }
}
.lint-card-ignore {
  all: unset;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.8rem;
  height: 1.8rem;
  border-radius: 6px;
  color: var(--p-text-muted-color);
  background: color-mix(in srgb, var(--p-text-color) 8%, transparent);
  cursor: pointer;
  &:hover {
    color: var(--p-text-color);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
  }
}
.lint-card-enter-active,
.lint-card-leave-active {
  transition:
    opacity 0.12s,
    transform 0.12s;
}
.lint-card-enter-from,
.lint-card-leave-to {
  opacity: 0;
  transform: translateY(-3px);
}

// Words with a problem get an outline in its colour, in both views
.csyl.lint-error .csyl-input-shell,
.tsyl.lint-error {
  box-shadow: 0 0 0 2px var(--lint-error);
  border-radius: 8px;
}
.csyl.lint-warning .csyl-input-shell,
.tsyl.lint-warning {
  box-shadow: 0 0 0 2px var(--lint-warning);
  border-radius: 8px;
}
.csyl.lint-info .csyl-input-shell,
.tsyl.lint-info {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--lint-info) 70%, transparent);
  border-radius: 8px;
}
</style>
