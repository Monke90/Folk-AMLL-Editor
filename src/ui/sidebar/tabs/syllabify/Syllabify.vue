<template>
  <div class="syl-panel">
    <section class="syl-card">
      <div class="syl-card-head">
        <label for="splitEngine">{{ tt.engine() }}</label>
        <button
          v-if="detected && detected.key !== selectedEngine?.key"
          class="syl-detected"
          v-tooltip.bottom="tt.detectedTip()"
          @click="selectedEngine = detected"
        >
          <i class="mdi mdi-auto-fix" /> {{ tt.useDetected(detected.name) }}
        </button>
        <span v-else-if="detected" class="syl-detected matched">
          <i class="mdi mdi-check" /> {{ tt.detected() }}
        </span>
      </div>
      <Select
        v-model="selectedEngine"
        input-id="splitEngine"
        :options="displayEngines"
        optionGroupLabel="label"
        optionGroupChildren="items"
        optionLabel="name"
        :placeholder="tt.enginePlaceholder()"
        scrollHeight="20rem"
        size="small"
        checkmark
        fluid
      >
        <template #optiongroup="slotProps">
          <div class="splittext-select-group-label" :class="{ hidden: slotProps.option.hideLabel }">
            <div>{{ slotProps.option.label }}</div>
          </div>
        </template>
      </Select>
      <p v-if="selectedEngine?.description" class="syl-desc">{{ selectedEngine.description }}</p>

      <div class="syl-try">
        <InputText v-model="tryText" :placeholder="tt.tryPlaceholder()" size="small" fluid />
        <div v-if="tryText.trim()" class="syl-try-result" aria-live="polite">
          <template v-if="tryResult.length">
            <span
              v-for="(part, i) in tryResult"
              :key="i"
              :class="part.trim() ? 'syl-piece' : 'syl-gap'"
              >{{ part.trim() }}</span
            >
          </template>
          <span v-else class="syl-muted">…</span>
        </div>
      </div>
    </section>

    <section class="syl-card syl-rules-card">
      <div class="syl-tabs" role="tablist">
        <button
          v-for="tab in ruleTabs"
          :key="tab.key"
          role="tab"
          :aria-selected="ruleTab === tab.key"
          :class="{ active: ruleTab === tab.key }"
          @click="ruleTab = tab.key"
        >
          {{ tab.label }}
          <span v-if="tab.count" class="syl-count">{{ tab.count }}</span>
        </button>
        <label v-if="ruleTab === 'rules'" class="syl-case">
          <Checkbox v-model="caseSensitive" binary input-id="caseSensitive" size="small" />
          {{ tt.caseSensitive() }}
        </label>
      </div>

      <div
        v-if="ruleTab === 'rules'"
        class="syl-list"
        @dragenter="handleDragEnter"
        @dragleave="handleDragLeave"
        @dragover="handleDragOver"
        @drop="handleDrop"
      >
        <p v-if="!rules.length" class="syl-empty">{{ tt.rulesEmpty() }}</p>
        <div v-for="(item, index) in rules" :key="index" class="syl-rule">
          <InputText
            :placeholder="tt.originalTextPlaceholder()"
            type="text"
            v-model.lazy.trim="item.target"
            size="small"
          />
          <i class="mdi mdi-arrow-right syl-muted"></i>
          <div class="syl-rule-split">
            <SplitTextRewriteEditor
              v-if="item.target"
              :original="item.target"
              v-model="item.indices"
            />
            <span v-if="item.target && !item.indices.length" class="syl-whole">
              {{ tt.keptWhole() }}
            </span>
          </div>
          <Button
            icon="mdi mdi-close"
            variant="text"
            severity="secondary"
            size="small"
            :aria-label="tt.removeRule()"
            @click="rules.splice(index, 1)"
          />
        </div>
        <div class="syl-list-actions">
          <Button
            :label="tt.addRule()"
            icon="mdi mdi-plus"
            variant="text"
            severity="secondary"
            size="small"
            @click="rules.push({ target: '', indices: [] })"
          />
          <Button
            v-if="rules.length"
            :label="tt.clearRules()"
            icon="mdi mdi-delete-outline"
            variant="text"
            severity="danger"
            size="small"
            @click="rules.splice(0)"
          />
        </div>
        <p class="syl-hint">{{ tt.rulesHint() }}</p>
      </div>

      <div v-else class="syl-list">
        <p v-if="!learned.length" class="syl-empty">{{ tt.learnedEmpty() }}</p>
        <div v-for="w in learned" :key="w.key" class="syl-learned">
          <span class="syl-learned-word">
            <span v-for="(part, i) in w.parts" :key="i" class="syl-piece">{{ part }}</span>
          </span>
          <span class="syl-muted syl-learned-meta">
            {{ w.unsplit ? tt.unsplitCount(w.unsplit) : tt.allSplit() }}
          </span>
          <Button
            v-if="w.unsplit"
            v-tooltip.left="tt.applyLearnedTip()"
            :aria-label="tt.applyLearnedTip()"
            icon="mdi mdi-check-all"
            variant="text"
            size="small"
            @click="applyLearned([w])"
          />
          <Button
            v-tooltip.left="w.inRules ? tt.inRules() : tt.addToRules()"
            :aria-label="tt.addToRules()"
            :icon="w.inRules ? 'mdi mdi-bookmark-check' : 'mdi mdi-bookmark-plus-outline'"
            variant="text"
            size="small"
            :disabled="w.inRules"
            @click="addLearnedToRules([w])"
          />
        </div>
        <div v-if="learned.length" class="syl-list-actions">
          <Button
            :label="tt.applyAllLearned(learnedUnsplit)"
            icon="mdi mdi-check-all"
            variant="text"
            size="small"
            :disabled="!learnedUnsplit"
            @click="applyLearned(learned)"
          />
          <Button
            :label="tt.saveAllLearned()"
            icon="mdi mdi-bookmark-multiple-outline"
            variant="text"
            severity="secondary"
            size="small"
            :disabled="learned.every((w) => w.inRules)"
            @click="addLearnedToRules(learned)"
          />
        </div>
        <p class="syl-hint">{{ tt.learnedHint() }}</p>
      </div>
    </section>

    <section class="syl-card syl-action">
      <SelectButton
        v-model="scope"
        :options="scopeOptions"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        size="small"
        fluid
      />
      <div v-if="scope === 'range'" class="syl-range">
        {{ tt.fromLine() }}
        <InputNumber
          v-model="rangeFrom"
          :min="1"
          :max="coreStore.lyricLines.length || 1"
          size="small"
          input-class="syl-range-input"
        />
        {{ tt.toLine() }}
        <InputNumber
          v-model="rangeTo"
          :min="1"
          :max="coreStore.lyricLines.length || 1"
          size="small"
          input-class="syl-range-input"
        />
      </div>
      <Button
        :label="targetLines.length ? tt.splitLines(targetLines.length) : tt.nothingToSplit()"
        icon="mdi mdi-content-cut"
        fluid
        :disabled="working || !selectedEngine || !targetLines.length"
        :loading="working"
        @click="applyToLines(targetLines)"
      />
      <div class="syl-warn">
        <i class="mdi mdi-information-outline" /> {{ tt.sylDataLossWarn() }}
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { useLocalStorage, watchDebounced } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'

import engines, { type Syllabify as SL } from '@core/syllabify'
import type { LyricLine } from '@core/types'

import { useCoreStore, useRuntimeStore } from '@states/stores'

import SplitTextRewriteEditor from './SyllabifyRewriteEditor.vue'
import InputText from '@ui/components/InputText.vue'
import { Button, Checkbox, InputNumber, Select, SelectButton } from 'primevue'

import { detectSyllabifyEngine } from './detect'
import { type LearnedSplit, findLearnedSplits, splitEdges } from './learned'

const tt = t.sidebar.syllabify
const runtimeStore = useRuntimeStore()
const coreStore = useCoreStore()

const displayEngines: { label: string; hideLabel?: boolean; items: SL.EngineWithKey[] }[] = [
  { label: tt.recommended(), hideLabel: true, items: engines.filter((e) => !e.notRecommend) },
  { label: tt.notRecommended(), items: engines.filter((e) => e.notRecommend) },
]

// The engine is picked from the lyrics' script and language, like bob's TTML-Editor;
// a choice made here is remembered
const savedEngineKey = useLocalStorage<string | null>('folk-syllabify-engine', null)
const lyricsText = computed(() =>
  coreStore.lyricLines.map((l) => l.syllables.map((s) => s.text).join('')).join('\n'),
)
const detected = computed(() => {
  const key = detectSyllabifyEngine(lyricsText.value)
  return key ? (engines.find((e) => e.key === key) ?? null) : null
})
const selectedEngine = ref<SL.EngineWithKey | null>(
  engines.find((e) => e.key === savedEngineKey.value) ?? detected.value ?? engines[0] ?? null,
)
watch(selectedEngine, (e) => (savedEngineKey.value = e?.key ?? null))

const rules = useLocalStorage<SL.Rewrite[]>('folk-syllabify-rules', [])
const caseSensitive = useLocalStorage('folk-syllabify-case-sensitive', false)
const activeRules = () => rules.value.filter(({ target }) => target.trim())

// Live test of the engine and rules on any text
const tryText = ref('')
const tryResult = shallowRef<string[]>([])
watchDebounced(
  [tryText, selectedEngine, rules, caseSensitive],
  async () => {
    const text = tryText.value.trim()
    if (!text || !selectedEngine.value) return (tryResult.value = [])
    const [result] = await selectedEngine.value.processor(
      [text],
      activeRules(),
      caseSensitive.value,
    )
    tryResult.value = (result ?? []).map((s) => (typeof s === 'string' ? s : s.text))
  },
  { debounce: 200, deep: true },
)

// Words this song already splits, to reuse elsewhere in it or keep as rules
const learned = computed<(LearnedSplit & { inRules: boolean })[]>(() => {
  const ruleKeys = new Set(
    rules.value.map((r) => (caseSensitive.value ? r.target : r.target.toLowerCase())),
  )
  return findLearnedSplits(coreStore.lyricLines).map((w) => ({
    ...w,
    inRules: ruleKeys.has(caseSensitive.value ? w.word : w.key),
  }))
})
const learnedUnsplit = computed(() => learned.value.reduce((n, w) => n + w.unsplit, 0))
function addLearnedToRules(words: LearnedSplit[]) {
  for (const w of words) {
    const i = rules.value.findIndex((r) => r.target.toLowerCase() === w.key)
    const rule = { target: w.word, indices: w.indices }
    if (i >= 0) rules.value[i] = rule
    else rules.value.push(rule)
  }
}
function applyLearned(words: LearnedSplit[]) {
  const byKey = new Map(words.map((w) => [w.key, w]))
  for (const line of coreStore.lyricLines) {
    line.syllables = line.syllables.flatMap((syl) => {
      const { lead, core, trail } = splitEdges(syl.text)
      const w = byKey.get(core.toLowerCase())
      if (!w || !core) return [syl]
      const parts = w.indices.map((end, i) => core.slice(w.indices[i - 1] ?? 0, end))
      parts.push(core.slice(w.indices.at(-1)))
      // Share the syllable's time between the new pieces by their length
      const timed = syl.startTime !== 0 || syl.endTime !== 0
      const span = syl.endTime - syl.startTime
      let pos = 0
      return parts.map((text, i) => {
        const startTime = syl.startTime + Math.round((span * pos) / core.length)
        pos += text.length
        const endTime = syl.startTime + Math.round((span * pos) / core.length)
        return coreStore.newSyllable({
          ...syl,
          text: (i === 0 ? lead : '') + text + (i === parts.length - 1 ? trail : ''),
          startTime: timed ? startTime : 0,
          endTime: timed ? endTime : 0,
        })
      })
    })
  }
}

const ruleTab = useLocalStorage<'rules' | 'learned'>('folk-syllabify-rule-tab', 'rules')
const ruleTabs = computed(() => [
  { key: 'rules' as const, label: tt.myRules(), count: activeRules().length },
  { key: 'learned' as const, label: tt.fromSong(), count: learned.value.length },
])

type Scope = 'selected' | 'after' | 'all' | 'range'
const scope = useLocalStorage<Scope>('folk-syllabify-scope', 'all')
const scopeOptions = computed(() => [
  { value: 'selected', label: tt.scopeSelected() },
  { value: 'after', label: tt.scopeAfter() },
  { value: 'all', label: tt.scopeAll() },
  { value: 'range', label: tt.scopeRange() },
])
const rangeFrom = ref(1)
const rangeTo = ref(Math.max(1, coreStore.lyricLines.length))
watch(
  () => coreStore.lyricLines.length,
  (n, old) => {
    if (rangeTo.value === old || rangeTo.value > n) rangeTo.value = Math.max(1, n)
  },
)
const targetLines = computed<LyricLine[]>(() => {
  const lines = coreStore.lyricLines
  switch (scope.value) {
    case 'selected':
      return lines.filter((l) => runtimeStore.selectedLines.has(l))
    case 'after': {
      const first = lines.findIndex((l) => runtimeStore.selectedLines.has(l))
      return first < 0 ? [] : lines.slice(first)
    }
    case 'range': {
      const a = Math.min(rangeFrom.value ?? 1, rangeTo.value ?? 1)
      const b = Math.max(rangeFrom.value ?? 1, rangeTo.value ?? 1)
      return lines.slice(a - 1, b)
    }
    default:
      return lines
  }
})

const working = ref(false)
async function applyToLines(lines: LyricLine[]) {
  if (!selectedEngine.value) return
  runtimeStore.clearSylSelection()
  const processor = selectedEngine.value.processor
  working.value = true
  const results = await processor(
    lines.map((line) => line.syllables.map((s) => s.text).join('')),
    activeRules(),
    caseSensitive.value,
  )

  /**
   * Filter out spaces and punctuations, calculate time per character
   *  T h i s i s a n e x  a  m  p  l  e
   * 0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15
   * |           |           |           |
   */
  const filterRegex = /[\s\p{P}]+/gu
  lines.forEach((line, lineIndex) => {
    const result = results[lineIndex]!
    if (result.length === line.syllables.length) {
      const getText = (s: SL.SplittedSyl) => (typeof s === 'string' ? s : s.text)
      const allTheSame = line.syllables.every(({ text }, i) => text === getText(result[i]!))
      if (allTheSame) return // No change
    }
    const newPartialSyls = result.map((s) => (typeof s === 'string' ? { text: s } : s))
    let currOldPos = 0
    type XY = [number, number]
    const oldPosTime: XY[] = line.syllables.flatMap((s) => {
      const text = s.text.replace(filterRegex, '')
      if (text.length === 0) {
        // Skip filtered-out syllables
        return []
      }
      return [
        [currOldPos, s.startTime],
        [(currOldPos += text.length), s.endTime],
      ] as XY[]
    })
    /**
     * oldPosTime like:
     * [start1, time11]
     * [end1, time12]   <-
     * [start2, time21] <- end1 & start2 are the same, handle in averaging
     * [end2, time22]
     * ...
     * [endN, timeN2]
     */
    const maxOldPos = currOldPos
    const newMaxPos = newPartialSyls
      .map((s) => s.text.replace(filterRegex, '').length)
      .reduce((a, b) => a + b, 0)
    if (!maxOldPos || !newMaxPos) {
      // All filtered out, just reset timings
      line.syllables = newPartialSyls.map((syl) => coreStore.newSyllable(syl))
      return
    }
    const averagedPosTime: XY[] = []
    let accumulatedItemCount = 0
    for (const [currX, currY] of oldPosTime) {
      const lastPoint = averagedPosTime.at(-1)
      const [lastX, lastY] = lastPoint ?? [-1, -1]
      if (!lastPoint || lastX !== currX) {
        averagedPosTime.push([currX, currY])
        accumulatedItemCount = 1
      } else {
        lastPoint[1] = (lastY * accumulatedItemCount + currY) / ++accumulatedItemCount
        // handle multiple same positions: last end == curr begin
        // 0-length syllables will cause more than 2 points at same position
      }
    }
    averagedPosTime.forEach((point) => (point[0] = point[0] / maxOldPos)) // Normalize X to [0,1]

    let currNewPos = 0
    let apIndex = 0
    function getTimeAtRatio(ratio: number) {
      if (ratio < 0 || ratio > 1 || ratio < averagedPosTime[apIndex]![0])
        throw new Error('Ratio out of bounds')
      while (apIndex < averagedPosTime.length - 1 && averagedPosTime[apIndex + 1]![0] < ratio) {
        apIndex++
      }
      const [x1, y1] = averagedPosTime[apIndex]!
      const [x2, y2] = averagedPosTime[apIndex + 1]!
      if (x1 === x2) return Math.round((y1 + y2) / 2)
      const t = (ratio - x1) / (x2 - x1)
      return Math.round(y1 + (y2 - y1) * t)
    }
    line.syllables = newPartialSyls.map((syl) => {
      const charCount = syl.text.replace(filterRegex, '').length
      const startRatio = currNewPos / newMaxPos
      const startTime = getTimeAtRatio(startRatio)
      const endRatio = (currNewPos += charCount) / newMaxPos
      const endTime = getTimeAtRatio(endRatio)
      return coreStore.newSyllable({ ...syl, startTime, endTime })
    })
  })
  working.value = false
}

let dragCounter = 0
function handleDragEnter() {
  dragCounter++
}
function handleDragOver(e: DragEvent) {
  if (!runtimeStore.isDraggingSyl) return
  e.preventDefault()
  runtimeStore.canDrop = true
  runtimeStore.isDraggingCopy = true
}
function handleDragLeave() {
  dragCounter--
  if (dragCounter > 0) return
  runtimeStore.canDrop = false
  runtimeStore.isDraggingCopy = false
}
function handleDrop() {
  dragCounter = 0
  runtimeStore.canDrop = false
  runtimeStore.isDraggingCopy = false
  const syls: string[] = []
  let continuity = false
  for (const line of runtimeStore.selectedLines) {
    for (const syl of line.syllables) {
      if (!runtimeStore.selectedSyllables.has(syl)) {
        continuity = false
        continue
      }
      if (continuity && syls.length) syls[syls.length - 1] += syl.text
      else syls.push(syl.text)
      continuity = true
    }
    continuity = false
  }

  rules.value.push(
    ...syls
      .map((s) => s.trim())
      .filter((s) => s.length)
      .map((syl) => ({
        target: syl,
        indices: [],
      })),
  )
}
</script>

<style lang="scss">
.syl-panel {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.syl-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.7rem 0.75rem;
  border-radius: 10px;
  border: 1px solid var(--p-content-border-color);
  background: color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
}
.syl-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
}
.syl-detected {
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.78rem;
  font-weight: 500;
  letter-spacing: 0;
  text-transform: none;
  color: var(--p-primary-color);
  cursor: pointer;
  &.matched {
    color: var(--p-text-muted-color);
    cursor: default;
  }
  &:not(.matched):hover {
    text-decoration: underline;
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
  }
}
.syl-desc {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.4;
  color: var(--p-text-muted-color);
}
.syl-try-result {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem;
  margin-top: 0.4rem;
}
.syl-piece {
  padding: 0.05rem 0.35rem;
  border-radius: 4px;
  font-size: 0.9rem;
  white-space: pre;
  background: color-mix(in srgb, var(--p-primary-color) 14%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--p-primary-color) 30%, transparent);
}
.syl-gap {
  width: 0.35rem;
}
.syl-rules-card {
  flex: 1;
  min-height: 12rem;
}
.syl-tabs {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  button {
    all: unset;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.25rem 0.6rem;
    border-radius: 7px;
    font-size: 0.85rem;
    color: var(--p-text-muted-color);
    cursor: pointer;
    &:hover {
      color: var(--p-text-color);
    }
    &.active {
      color: var(--p-primary-color);
      background: color-mix(in srgb, var(--p-primary-color) 13%, transparent);
    }
    &:focus-visible {
      outline: 2px solid var(--p-primary-color);
    }
  }
}
.syl-count {
  min-width: 1.1rem;
  padding: 0 0.3rem;
  border-radius: 999px;
  font-size: 0.7rem;
  text-align: center;
  background: color-mix(in srgb, var(--p-text-color) 10%, transparent);
}
.syl-case {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin-left: auto;
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
  cursor: pointer;
}
.syl-list {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.syl-rule {
  display: grid;
  grid-template-columns: minmax(6rem, 9rem) auto 1fr auto;
  align-items: center;
  gap: 0.4rem;
}
.syl-rule-split {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
  .split-text-out-editor {
    font-size: 1.05rem;
  }
}
.syl-whole {
  font-size: 0.72rem;
  color: var(--p-text-muted-color);
}
.syl-learned {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.syl-learned-word {
  display: flex;
  gap: 0.15rem;
  flex-wrap: wrap;
}
.syl-learned-meta {
  margin-left: auto;
  font-size: 0.75rem;
  white-space: nowrap;
}
.syl-list-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.2rem;
}
.syl-empty,
.syl-hint {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.4;
  color: var(--p-text-muted-color);
}
.syl-empty {
  padding: 0.4rem 0;
}
.syl-muted {
  color: var(--p-text-muted-color);
}
.syl-range {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
}
.syl-range-input {
  width: 4.5rem;
}
.syl-warn {
  display: flex;
  gap: 0.35rem;
  font-size: 0.75rem;
  line-height: 1.4;
  color: var(--p-text-muted-color);
}
.splittext-select-group-label.hidden {
  display: none;
}
</style>
