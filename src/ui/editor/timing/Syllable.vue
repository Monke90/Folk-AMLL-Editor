<template>
  <div
    class="tsyl"
    @mousedown.stop="handleMouseDown"
    @mouseenter="onLintEnter"
    @mouseleave="onLintLeave"
    :class="[{ selected: isSelected, active: isActive }, lintClass]"
  >
    <Timestamp
      class="tsyl-timestamp"
      begin
      v-model="props.syllable.startTime"
      :data-tip="tt.startTime()"
    />
    <div class="tsyl-content">
      <i
        v-if="props.syllable.bookmarked"
        class="pi pi-bookmark-fill"
        style="color: var(--p-button-text-warn-color); margin-right: 0.3em"
      ></i>
      <input
        v-if="editing"
        ref="editInput"
        v-model="draft"
        class="tsyl-edit"
        type="text"
        spellcheck="false"
        :size="Math.max(draft.length, 2)"
        :aria-label="tt.editText()"
        @keydown.enter.prevent="commitEdit"
        @keydown.esc.prevent.stop="editing = false"
        @keydown.stop
        @blur="commitEdit"
        @mousedown.stop
        @dblclick.stop
      />
      <span v-else class="tsyl-text" :data-tip="tt.dblclickTip()" @dblclick="handleTextDbClick">
        {{ props.syllable.text }}
      </span>
    </div>
    <div class="tsyl-bar" aria-hidden="true">
      <i :style="{ width: `${fillPercent}%` }"></i>
    </div>
    <Timestamp
      class="tsyl-timestamp"
      end
      v-model="props.syllable.endTime"
      :data-tip="tt.endTime()"
    />
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'

import { audioEngine } from '@core/audio'
import type { LyricLine, LyricSyllable } from '@core/types'

import { usePrefStore, useRuntimeStore } from '@states/stores'

import { forceOutsideBlur } from '@utils/forceOutsideBlur'

import { splitTarget } from '@ui/editor/content/splitWord'
import { useSyllableLint } from '@ui/editor/lint/hover'

import Timestamp from './Timestamp.vue'

const tt = t.editor.syllable

const props = defineProps<{
  syllable: LyricSyllable
  parent: LyricLine
  parentIndex: number
}>()
const { lintClass, onLintEnter, onLintLeave } = useSyllableLint(() => props.syllable.id)
const runtimeStore = useRuntimeStore()
const prefStore = usePrefStore()
function handleMouseDown() {
  forceOutsideBlur()
  runtimeStore.selectLineSyl(props.parent, props.syllable)
}
const isSelected = computed(() => {
  return runtimeStore.selectedSyllables.has(props.syllable)
})

const isActive = computed(
  () =>
    (props.syllable.startTime || props.syllable.endTime) &&
    audioEngine.amendedProgressComputed.value >= props.syllable.startTime &&
    audioEngine.amendedProgressComputed.value <= props.syllable.endTime,
)

// How much of the syllable's bar is filled: nothing until it has a duration, the playback
// position while it is playing, and full once timed. Only the playing syllable follows the
// playhead, so the rest do not re-render on every frame.
const fillPercent = computed(() => {
  const { startTime, endTime } = props.syllable
  if (!(endTime > startTime)) return 0
  if (!isActive.value) return 100
  const played = (audioEngine.amendedProgressComputed.value - startTime) / (endTime - startTime)
  return Math.min(100, Math.max(0, played * 100))
})

const emit = defineEmits<{
  (e: 'needScroll', parentIndex: number): void
}>()
watch([isActive, () => prefStore.scrollWithPlayback], () => {
  if (props.parent.background) return
  if (isActive.value && prefStore.scrollWithPlayback) emit('needScroll', props.parentIndex)
})
// watch([isSelected, () => prefStore.scrollWithPlayback], () => {
//   if (isSelected.value && !prefStore.scrollWithPlayback) emit('needScroll', props.parentIndex)
// })

// Double-click a word to fix its text right here, while timing (like Spicy's tool);
// Ctrl or ⌘ + double-click opens Split Word for it
const editing = ref(false)
const draft = ref('')
const editInput = useTemplateRef('editInput')
function handleTextDbClick(e: MouseEvent) {
  if (e.ctrlKey || e.metaKey) {
    splitTarget.value = { line: props.parent, syllable: props.syllable }
    runtimeStore.dialogShown.splitWord = true
    return
  }
  draft.value = props.syllable.text
  editing.value = true
  void nextTick(() => {
    const el = editInput.value
    if (!el) return
    el.focus()
    // Select the word but not the space after it, which most edits keep
    el.setSelectionRange(0, draft.value.trimEnd().length)
  })
}
function commitEdit() {
  if (!editing.value) return
  editing.value = false
  // An emptied word keeps its text; delete it from the Edit tab or its menu
  if (draft.value.trim() && draft.value !== props.syllable.text) props.syllable.text = draft.value
}
</script>

<style lang="scss">
// Each syllable is a small card: start time on top, the word in a chip, a bar showing how much
// of it is timed, and the end time at the bottom.
.tsyl {
  min-height: calc(var(--syl-height) - 1.4rem);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 0.35rem;
  margin: 0.45rem 0.2rem;
  padding: 0.4rem 0.45rem;
  border: 1px solid transparent;
  border-radius: 0.7rem;
  transition:
    border-color 0.1s,
    background-color 0.1s;
  &:hover {
    background-color: color-mix(in srgb, var(--p-primary-color), transparent 94%);
  }
  &.selected {
    border-color: var(--p-primary-color);
    background-color: color-mix(in srgb, var(--p-primary-color), transparent 90%);
    transition: none;
    .tsyl-timestamp {
      opacity: 1;
    }
    .tsyl-content {
      border-color: var(--p-primary-color);
    }
  }
  &.active {
    background-color: color-mix(in srgb, var(--p-primary-color), transparent 82%);
    .tsyl-timestamp {
      color: var(--p-primary-color);
      opacity: 1;
    }
    .tsyl-content {
      color: var(--p-primary-color);
      border-color: var(--p-primary-color);
      background-color: color-mix(in srgb, var(--p-primary-color), transparent 85%);
    }
  }
}
.tsyl-timestamp.tsyl-timestamp {
  // Plain small monospace times, no tinted background
  --timestamp-bg-color: transparent;
  --p-inputtext-background: transparent;
  color: var(--p-text-muted-color);
  opacity: 0.85;
  .timestamp-caption,
  .timestamp-input {
    width: 9ch;
    padding-block: 0.1rem;
    font-family: var(--font-monospace);
    font-size: 0.68rem;
    letter-spacing: 0.01em;
    text-align: center;
  }
  .timestamp-input {
    border: 1px solid var(--p-content-border-color);
  }
}
.tsyl-edit {
  font: inherit;
  color: inherit;
  text-align: center;
  background: transparent;
  border: none;
  outline: none;
  padding: 0;
  margin: 0;
  min-width: 2ch;
  max-width: 24ch;
}
.tsyl-content:has(.tsyl-edit) {
  border-color: var(--p-primary-color);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--p-primary-color) 35%, transparent);
}
.tsyl-content {
  min-width: 3rem;
  padding: 0.3rem 0.8rem;
  text-align: center;
  font-size: 1.35rem;
  font-weight: 500;
  border: 1px solid var(--p-content-border-color);
  border-radius: 0.55rem;
  background-color: var(--p-content-background);
  transition:
    border-color 0.1s,
    color 0.1s,
    background-color 0.1s;
}
.tsyl-text {
  white-space: pre;
}
.tsyl-bar {
  align-self: stretch;
  height: 4px;
  border-radius: 2px;
  overflow: hidden;
  background-color: var(--p-content-border-color);
  i {
    display: block;
    height: 100%;
    border-radius: 2px;
    background-color: var(--p-primary-color);
  }
}
</style>
