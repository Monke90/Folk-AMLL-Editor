import { computed, reactive, ref, shallowRef, watch } from 'vue'

import { type LintIssue, type LintSeverity, runLint } from '@core/lint'

import { lyricsVersion, startLyricsVersion } from '@states/services/lyricsVersion'
import { useCoreStore, usePrefStore, useRuntimeStore } from '@states/stores'

import { SidebarKey } from '@ui/sidebar'

// Stores are looked up on use, not at import: the dialog registry imports this file
// while the stores themselves are still loading.
const stores = () => ({
  coreStore: useCoreStore(),
  prefStore: usePrefStore(),
  runtimeStore: useRuntimeStore(),
})

/** Re-check this long after the last edit, so typing stays smooth */
const DEBOUNCE_MS = 200

const issues = shallowRef<LintIssue[]>([])
/** Which kind the issue list shows: set by the count that opened it */
const filter = ref<'all' | LintSeverity>('all')
/** Problems hidden with "Ignore": for this session only, as the user asked */
const ignored = reactive(new Set<string>())

function run() {
  const { coreStore, prefStore, runtimeStore } = stores()
  issues.value = prefStore.lintEnabled
    ? runLint(
        {
          lines: coreStore.lyricLines,
          metadata: coreStore.metadata,
          allowConsecutiveBackgroundLines: prefStore.allowConsecutiveBackgroundLines,
          deleteLine: (line) => coreStore.deleteLine(line),
          openMetadata: () => runtimeStore.openSidebar(SidebarKey.Metadata),
        },
        prefStore.lintRules,
        ignored,
      )
    : []
  const counts: Record<LintSeverity, number> = { error: 0, warning: 0, info: 0 }
  for (const issue of issues.value) counts[issue.severity]++
  Object.assign(runtimeStore.lintCounts, counts)
}

let timer: ReturnType<typeof setTimeout> | undefined
function schedule() {
  clearTimeout(timer)
  timer = setTimeout(run, DEBOUNCE_MS)
}

let started = false
/** Starts checking the lyrics after every edit. Called once by the app. */
function start() {
  if (started) return
  started = true
  const { prefStore } = stores()
  startLyricsVersion()
  watch(() => lyricsVersion.value, schedule, { immediate: true })
  watch(
    [
      () => prefStore.lintEnabled,
      () => prefStore.lintRules,
      () => prefStore.allowConsecutiveBackgroundLines,
    ],
    schedule,
    { deep: true },
  )
}

/** Issues by the id of each word they mark, for the hints under words */
const bySyllable = computed(() => {
  const map = new Map<string, LintIssue[]>()
  for (const issue of issues.value)
    for (const syl of issue.syllables) {
      const list = map.get(syl.id)
      if (list) list.push(issue)
      else map.set(syl.id, [issue])
    }
  return map
})

/** Issues by line id, for the outline around a line */
const byLine = computed(() => {
  const map = new Map<string, LintIssue[]>()
  for (const issue of issues.value) {
    if (!issue.line) continue
    const list = map.get(issue.line.id)
    if (list) list.push(issue)
    else map.set(issue.line.id, [issue])
  }
  return map
})

function applyFix(issue: LintIssue) {
  issue.fix?.apply()
  run()
}

function ignore(issue: LintIssue) {
  ignored.add(issue.key)
  run()
}

export const lintService = {
  start,
  issues,
  filter,
  bySyllable,
  byLine,
  applyFix,
  ignore,
  /** Run now, without waiting for the next edit */
  refresh: run,
  /** Show every ignored problem again */
  clearIgnored: () => {
    ignored.clear()
    run()
  },
  ignoredCount: computed(() => ignored.size),
}
