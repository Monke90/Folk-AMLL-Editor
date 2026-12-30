import { computed, shallowRef } from 'vue'

import { type LintIssue, severityOrder } from '@core/lint'

import { lintService } from '@states/services/lint'
import { usePrefStore } from '@states/stores'

/** The word the pointer is on, and its problems. One card is shown for the whole editor. */
export const lintHover = shallowRef<{ issues: LintIssue[]; anchor: DOMRect } | null>(null)

let hideTimer: ReturnType<typeof setTimeout> | undefined
/** Long enough to move the pointer from the word into the card */
const HIDE_DELAY_MS = 220

export function showLintHover(el: Element, issues: LintIssue[]) {
  clearTimeout(hideTimer)
  lintHover.value = { issues, anchor: el.getBoundingClientRect() }
}
export function hideLintHoverSoon() {
  clearTimeout(hideTimer)
  hideTimer = setTimeout(() => (lintHover.value = null), HIDE_DELAY_MS)
}
export function keepLintHover() {
  clearTimeout(hideTimer)
}
export function hideLintHover() {
  clearTimeout(hideTimer)
  lintHover.value = null
}

/**
 * A word's problems, worst first, and the class that outlines it. Words only get
 * hints while "Hints under words" is on.
 */
export function useSyllableLint(sylId: () => string) {
  const prefStore = usePrefStore()
  const issues = computed(() => {
    if (!prefStore.lintEnabled || !prefStore.lintInlineHints) return []
    const list = lintService.bySyllable.value.get(sylId()) ?? []
    return [...list].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity])
  })
  const lintClass = computed(() => (issues.value.length ? `lint-${issues.value[0]!.severity}` : ''))
  return {
    lintIssues: issues,
    lintClass,
    onLintEnter: (e: MouseEvent) => {
      if (issues.value.length) showLintHover(e.currentTarget as Element, issues.value)
    },
    onLintLeave: () => {
      if (issues.value.length) hideLintHoverSoon()
    },
  }
}
