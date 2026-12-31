<template>
  <div
    class="cline"
    :class="{
      selected: isSelected,
      removing: isSelected && runtimeStore.isDraggingLine && !runtimeStore.isDraggingCopy,
      ignored,
      mnlignored,
      pgmignored,
    }"
    @mousedown.stop="handleMouseDown"
    @click="handleClick"
    @dblclick="handleDbClick"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
    @contextmenu.stop="handleContext"
  >
    <div class="cline-drag-ghost" ref="dragGhostEl"></div>
    <div class="cline-head" draggable="true">
      <div class="cline-drag-indicator">
        <i class="cline-drag-icon mdi mdi-drag-vertical"></i>
      </div>
      <div class="cline-head-info">
        <div
          class="cline-index"
          @dblclick="props.line.ignoreInTiming = !props.line.ignoreInTiming"
          :data-tip="tipLines(tt.index(), tt.indexDbClickToToogleIgnore())"
        >
          {{ props.index + 1 }}
        </div>
      </div>
    </div>
    <div class="cline-inner">
      <div class="cline-content">
        <slot></slot>
      </div>
      <div class="cline-secondary" ref="secondaryInputShellEl" v-if="showSecondary">
        <template v-for="f in orderedFields" :key="f.key">
          <FloatLabel variant="on">
            <InputGroup>
              <InputText
                fluid
                :class="{ 'roman-text': f.key === 'roman' }"
                v-model.lazy="props.line[f.model]"
                @focus="handleFocus"
                @mousedown.stop
                @click.stop
                @dragstart.stop
                :data-line-field-key="f.key"
                :name="`line-${f.model}/${props.line.id}`"
              />
              <template v-if="f.key === 'roman' && prefStore.sylRomanEnabled">
                <InputGroupAddon>
                  <Button
                    icon="mdi mdi-format-align-top"
                    severity="secondary"
                    @click="handleRomanApply"
                    v-tooltip="tt.applyRomanToSyl()"
                  />
                </InputGroupAddon>
                <InputGroupAddon>
                  <Button
                    icon="mdi mdi-format-align-bottom"
                    severity="secondary"
                    @click="handleRomanGenerate"
                    v-tooltip="tt.generateRomanFromSyl()"
                  />
                </InputGroupAddon>
              </template>
            </InputGroup>
            <label>{{ f.label }}</label>
          </FloatLabel>
        </template>
      </div>
    </div>
    <!-- Plain buttons with PrimeVue's classes: a Button component per row was slow to build -->
    <div class="cline-tools">
      <button
        v-if="lineComments.length"
        type="button"
        class="p-button p-component p-button-icon-only p-button-info p-button-text cline-tag cline-comment active"
        @click.stop="openComments"
        :data-tip="commentTip"
      >
        <span class="p-button-icon mdi mdi-comment-text-outline"></span>
      </button>
      <button
        type="button"
        class="p-button p-component p-button-icon-only p-button-text cline-tag cline-bookmark"
        :class="props.line.bookmarked ? 'p-button-warn active' : 'p-button-secondary'"
        @click.stop="props.line.bookmarked = !props.line.bookmarked"
        :data-tip="tt.bookmark()"
      >
        <span
          class="p-button-icon mdi"
          :class="props.line.bookmarked ? 'mdi-bookmark' : 'mdi-bookmark-outline'"
        ></span>
      </button>
      <button
        type="button"
        class="p-button p-component p-button-icon-only p-button-text cline-tag cline-tag-duet"
        :class="props.line.duet ? 'active' : 'p-button-secondary'"
        @click.stop="props.line.duet = !props.line.duet"
        :data-tip="tt.duet()"
      >
        <span class="p-button-icon mdi mdi-align-horizontal-right"></span>
      </button>
      <button
        type="button"
        class="p-button p-component p-button-icon-only p-button-text cline-tag cline-tag-background"
        :class="props.line.background ? 'active' : 'p-button-secondary'"
        @click.stop="props.line.background = !props.line.background"
        :data-tip="tt.background()"
      >
        <span class="p-button-icon mdi mdi-focus-field"></span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, nextTick, onMounted, onUnmounted, useTemplateRef, watch } from 'vue'

import { commentsOfLine } from '@core/comments'
import type { LyricLine } from '@core/types'

import { useCoreStore, usePrefStore, useRuntimeStore, useStaticStore } from '@states/stores'
import type { LineComponentActions } from '@states/stores/static'

import { forceOutsideBlur } from '@utils/forceOutsideBlur'
import { sortIndex } from '@utils/sortLineSyls'
import type { TimeoutHandle } from '@utils/types'

import { tipLines } from '@ui/components/fastTip'

import InputText from '@ui/components/InputText.vue'
import { Button, FloatLabel, InputGroup, InputGroupAddon } from 'primevue'

const tt = t.editor.line

const props = defineProps<{
  line: LyricLine
  index: number
}>()
const runtimeStore = useRuntimeStore()
const prefStore = usePrefStore()
const coreStore = useCoreStore()
const staticStore = useStaticStore()
const isSelected = computed(() => runtimeStore.selectedLines.has(props.line))

const lineComments = computed(() => commentsOfLine(props.line))
const commentTip = computed(() =>
  tipLines(...lineComments.value.map((c) => (c.target ? `${c.target}: ${c.text}` : c.text))),
)
function openComments() {
  runtimeStore.selectLine(props.line)
  runtimeStore.dialogShown.comment = true
}

const pgmignored = computed(() => prefStore.alwaysIgnoreBackground && props.line.background)
const mnlignored = computed(() => props.line.ignoreInTiming)
const ignored = computed(() => mnlignored.value || pgmignored.value)

const touch = () => {
  forceOutsideBlur()
  staticStore.touchLineOnly(props.line)
}
function handleFocus() {
  touch()
  runtimeStore.selectLine(props.line)
}
let leftForClick = false
function handleMouseDown(e: MouseEvent) {
  if (e.button > 2) return
  leftForClick = false
  if (e.metaKey || e.ctrlKey) {
    touch()
    staticStore.lastTouchedLine = props.line
    if (!isSelected.value) {
      runtimeStore.addLineToSelection(props.line)
    } else leftForClick = true
  } else if (e.shiftKey && staticStore.lastTouchedLine) {
    const lastTouchedLine = staticStore.lastTouchedLine
    touch()
    const lines = coreStore.lyricLines
    const [start, end] = sortIndex(lines.indexOf(lastTouchedLine), props.index)
    const affectedLines = lines.slice(start, end + 1)
    if (isSelected.value)
      affectedLines.forEach((line) => runtimeStore.removeLineFromSelection(line))
    else affectedLines.forEach((line) => runtimeStore.addLineToSelection(line))
  } else {
    touch()
    runtimeStore.clearSylSelection()
    if (isSelected.value) return
    runtimeStore.selectLine(props.line)
  }
}
function handleClick(e: MouseEvent) {
  if (leftForClick && (e.ctrlKey || e.metaKey))
    if (isSelected.value) runtimeStore.removeLineFromSelection(props.line)
  leftForClick = false
}
function handleDbClick() {
  runtimeStore.selectLine(props.line)
}
const dragGhostEl = useTemplateRef('dragGhostEl')
function handleDragStart(e: DragEvent) {
  staticStore.touchLineOnly(props.line)
  runtimeStore.isDragging = true
  runtimeStore.canDrop = false
  if (!e.dataTransfer) return
  e.dataTransfer.setDragImage(dragGhostEl.value!, 0, 0)
  e.dataTransfer.effectAllowed = 'copyMove'
  if (e.ctrlKey || e.metaKey) {
    e.dataTransfer.dropEffect = 'copy'
    runtimeStore.isDraggingCopy = true
  } else {
    e.dataTransfer.dropEffect = 'move'
    runtimeStore.isDraggingCopy = false
  }
}
function handleDragEnd(_e: DragEvent) {
  runtimeStore.isDragging = false
  runtimeStore.isDraggingCopy = false
}

const emit = defineEmits<{
  (name: 'contextmenu', e: MouseEvent, lineIndex: number): void
}>()
function handleContext(e: MouseEvent) {
  touch()
  emit('contextmenu', e, props.index)
}

const secondaryFields = [
  {
    key: 'translation',
    label: tt.fields.trans(),
    model: 'translation',
  },
  {
    key: 'roman',
    label: tt.fields.roman(),
    model: 'romanization',
  },
] as const
const orderedFields = computed(() =>
  prefStore.swapTranslateRoman ? [...secondaryFields].reverse() : secondaryFields,
)

const secondaryInputShellEl = useTemplateRef('secondaryInputShellEl')
// The translation and romanization boxes only show on the selected line
const showSecondary = computed(() => !prefStore.hideTranslateRoman && isSelected.value)
// A focused box is about to be removed: blur it first so a pending lazy edit is committed
watch(
  isSelected,
  (selected) => {
    if (selected) return
    const active = document.activeElement
    if (active instanceof HTMLElement && secondaryInputShellEl.value?.contains(active))
      active.blur()
  },
  { flush: 'pre' },
)
const lineHooks: LineComponentActions = {
  focusRomanInput: (position) => handleSecondaryInputFocus('roman', position),
  focusTranslationInput: (position) => handleSecondaryInputFocus('translation', position),
  hightLightRoman: () => handleSecondaryInputHighlight('roman'),
  hightLightTranslation: () => handleSecondaryInputHighlight('translation'),
}
async function handleSecondaryInputFocus(fieldKey: string, position?: number) {
  // The boxes only exist once the line is selected and rendered
  await nextTick()
  const inputEl = secondaryInputShellEl.value?.querySelector(
    `input[data-line-field-key="${fieldKey}"]`,
  ) as HTMLInputElement | null
  if (!inputEl) return
  inputEl.focus()
  if (position === undefined || Number.isNaN(position)) inputEl.select()
  else if (position < 0) {
    const length = inputEl.value.length
    const cursor = length + position + 1
    inputEl.setSelectionRange(cursor, cursor)
  } else inputEl.setSelectionRange(position, position)
}
const elementTimeouts = new WeakMap<HTMLElement, TimeoutHandle>()
async function handleSecondaryInputHighlight(fieldKey: string) {
  await nextTick()
  document.querySelectorAll('.p-inputtext[data-highlight]').forEach((el) => {
    delete (el as HTMLInputElement).dataset.highlight
  })
  const inputEl = secondaryInputShellEl.value?.querySelector(
    `.p-inputtext[data-line-field-key="${fieldKey}"]`,
  ) as HTMLInputElement | null
  if (!inputEl) return
  delete inputEl.dataset.highlight
  void inputEl.offsetHeight
  inputEl.dataset.highlight = ''
  void inputEl.offsetHeight
  if (elementTimeouts.has(inputEl)) {
    const oldTimeoutId = elementTimeouts.get(inputEl)!
    clearTimeout(oldTimeoutId)
  }
  const timeoutId = setTimeout(() => {
    delete inputEl.dataset.highlight
    elementTimeouts.delete(inputEl)
  }, 2000)
  elementTimeouts.set(inputEl, timeoutId)
}
onMounted(() => {
  staticStore.lineHooks.set(props.line.id, lineHooks)
})
onUnmounted(() => {
  if (staticStore.lineHooks.get(props.line.id) === lineHooks)
    staticStore.lineHooks.delete(props.line.id)
})

function handleRomanApply() {
  if (!prefStore.sylRomanEnabled || !props.line.syllables.length) return
  const romans = props.line.romanization.split(/[\s,']+/)
  for (const syl of props.line.syllables) {
    if (!romans.length || !syl.text.trim()) {
      syl.romanization = ''
      continue
    }
    const sylRomans = romans.splice(0, syl.placeholdingBeat + 1)
    syl.romanization = sylRomans.join(' ')
  }
  if (romans.length > 0) props.line.syllables.at(-1)!.romanization += ' ' + romans.join(' ')
}
function handleRomanGenerate() {
  if (!prefStore.sylRomanEnabled || !props.line.syllables.length) return
  const generatedRomans = props.line.syllables
    .map((syl) => syl.romanization)
    .filter((r) => r.trim())
  props.line.romanization = generatedRomans.join(' ').replace(/\s+/g, ' ')
}
</script>

<style lang="scss">
.cline {
  margin: 0 1rem;
  display: grid;
  grid-template-columns: auto 1fr auto;
  overflow: hidden;
  border: 1px var(--c-border-color) solid;
  background-color: var(--c-bg-color);
  border-radius: 0.7rem;
  --c-border-color: var(--p-content-border-color);
  --c-bg-color: transparent;
  --c-syl-gap: 0.5rem;
  opacity: 0.8;
  transition:
    transform 0.2s,
    border-color 0.15s,
    opacity 0.15s;
  &:hover,
  &.selected {
    --c-bg-color: var(--p-content-background);
  }
  &:hover {
    opacity: 0.95;
  }
  &.selected {
    --c-border-color: var(--p-primary-color);
    opacity: 1;
  }
  &.removing {
    opacity: 0.5;
    transform: scale(0.98);
  }
}
.cline-head {
  display: flex;
  align-items: flex-start;
  --cline-head-background: color-mix(in srgb, var(--p-content-border-color), transparent 55%);
  background-color: var(--cline-head-background);
  color: var(--p-text-muted-color);
  cursor: move;
  .cline.selected & {
    --cline-head-background: color-mix(in srgb, var(--p-primary-color), transparent 88%);
  }
}
.cline-drag-indicator {
  width: 1.4rem;
  padding-top: 0.75rem;
  display: flex;
  justify-content: center;
}
.cline-drag-icon {
  opacity: 0.4;
  font-size: 1.1rem;
  .cline.selected & {
    opacity: 0.8;
  }
}
.cline-head-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.55rem 0.5rem 0 0;
}
.cline-index {
  font-size: 1.1rem;
  font-weight: 500;
  text-align: center;
  min-width: 2.2ch;
  font-family: var(--font-monospace);
  position: relative;
  --ignore-line-bg: currentColor;
  .cline.selected & {
    color: var(--p-primary-color);
  }
  .cline.pgmignored & {
    --ignore-line-bg: var(--p-primary-color);
  }
  .cline.pgmignored.mnlignored & {
    --ignore-line-bg: linear-gradient(90deg, var(--p-primary-color) 50%, currentColor 50%);
  }
  .cline.ignored &::after {
    content: '';
    position: absolute;
    height: 0.1rem;
    width: 2rem;
    top: 0;
    right: 0;
    bottom: 0.1rem;
    left: 0;
    margin: auto;
    background: var(--ignore-line-bg);
    transform: rotate(30deg);
    box-shadow: 0 0 0 0.1rem var(--cline-head-background);
    border-radius: 0.1rem;
  }
}
.cline-tools {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.4rem 0.4rem;
  --p-button-icon-only-width: 2rem;
  --p-button-padding-y: 0.35rem;
}
.cline-tag {
  --p-button-text-secondary-color: color-mix(
    in srgb,
    var(--p-form-field-placeholder-color),
    transparent 30%
  );
  --p-button-text-secondary-hover-background: color-mix(
    in srgb,
    var(--p-content-border-color),
    transparent 40%
  );
  &-duet {
    --p-button-text-primary-color: var(--e-duet-text-color);
    --p-button-text-primary-hover-background: var(--e-duet-hover-background);
    --p-button-text-primary-active-background: var(--e-duet-active-background);
  }
  &-background {
    --p-button-text-primary-color: var(--e-bg-text-color);
    --p-button-text-primary-hover-background: var(--e-bg-hover-background);
    --p-button-text-primary-active-background: var(--e-bg-active-background);
  }
}

.cline-secondary {
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 0.5rem 0.5rem 0.6rem;
  gap: 0.5rem;
  align-items: stretch;
  .p-floatlabel {
    display: flex;
  }
}
.cline-content {
  flex: 1;
  position: relative;
  display: flex;
  padding: var(--c-syl-gap);
  padding-right: 0;
  flex-wrap: wrap;
  row-gap: 0.5rem;
  align-content: flex-start;
}
.cline-drag-ghost {
  position: absolute;
  top: 0;
  left: 0;
  width: 0;
  height: 0;
}
</style>
