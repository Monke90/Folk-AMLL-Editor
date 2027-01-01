<template>
  <div
    class="editor content"
    @mousedown="handleMouseDown"
    @dragover="handleDragOver"
    @contextmenu="handleBlankContext"
    data-escape-auto-blur
    spellcheck="false"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
    :class="{
      'syl-roman-enabled': prefStore.sylRomanEnabled,
      'dragging-syl': runtimeStore.isDraggingSyl,
    }"
  >
    <VList
      :data="coreStore.lyricLines"
      class="editor-scroller"
      :buffer-size="600"
      #default="{ item: line, index: lineIndex }"
      ref="vscroll"
    >
      <div :key="line.id" class="line-item-shell">
        <LineInsertIndicator
          v-if="lineIndex === 0"
          :index="0"
          @contextmenu="handleLineInsertContext"
        />
        <Line :line="line" :index="lineIndex" @contextmenu="handleLineContext">
          <div class="winsert-indicator beginning" :data-line="lineIndex" data-gap="0"></div>
          <template v-for="(syllable, sylIndex) in (<LyricLine>line).syllables" :key="syllable.id">
            <Syllable
              :syllable="syllable"
              :index="sylIndex"
              :parent="line"
              :line-index="lineIndex"
              @contextmenu="handleWordContext"
            />
            <div class="winsert-indicator" :data-line="lineIndex" :data-gap="sylIndex + 1"></div>
          </template>
          <button
            type="button"
            class="p-button p-component p-button-icon-only p-button-secondary add-syl-button"
            @click="appendWord(line)"
            :data-tip="tt.line.addSyllable()"
          >
            <span class="p-button-icon mdi mdi-plus"></span>
          </button>
        </Line>
        <LineInsertIndicator :index="lineIndex + 1" @contextmenu="handleLineInsertContext" />
      </div>
    </VList>
    <ContextMenu ref="menu" :model="menuItems">
      <template #item="{ item, props }">
        <TieredMenuItem :item="item" :binding="props" context />
      </template>
    </ContextMenu>
    <EmptyLyrics v-if="coreStore.lyricLines.length === 0" />
    <Teleport to="body">
      <DragGhost v-if="runtimeStore.isDragging" />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import type { ScrollToIndexOpts } from 'virtua/unstable_core'
import { VList } from 'virtua/vue'
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUnmounted,
  ref,
  shallowRef,
  useTemplateRef,
} from 'vue'

import { useGlobalKeyboard } from '@core/hotkey'
import { type LyricLine, View } from '@core/types'

import { useCoreStore, usePrefStore, useRuntimeStore, useStaticStore } from '@states/stores'
import type { EditorComponentActions } from '@states/stores/static'

import { forceOutsideBlur } from '@utils/forceOutsideBlur'
import { isInputEl } from '@utils/isInputEl'
import { tryRaf } from '@utils/tryRaf'

import DragGhost from './DragGhost.vue'
import Line from './Line.vue'
import LineInsertIndicator from './LineInsertIndicator.vue'
import Syllable from './Syllable.vue'
import TieredMenuItem from '@ui/components/TieredMenuItem.vue'
import EmptyLyrics from '@ui/editor/EmptyLyrics.vue'
import { ContextMenu } from 'primevue'
import type { MenuItem } from 'primevue/menuitem'

import { toogleAttr } from '../shared'
import {
  breakLine,
  combineLines,
  execCopy,
  execCut,
  execPaste,
  useContentCtxItems,
} from './context'
import { offsetAtPoint } from './splitWord'
import { dropSyllables } from './syllableDrop'

const tt = t.editor

const coreStore = useCoreStore()
const runtimeStore = useRuntimeStore()
const staticStore = useStaticStore()
const prefStore = usePrefStore()

const vscroll = useTemplateRef('vscroll')

function appendWord(line: LyricLine) {
  const newSyllable = coreStore.newSyllable()
  line.syllables.push(newSyllable)
  runtimeStore.selectLineSyl(line, newSyllable)
  nextTick(() => staticStore.syllableHooks.get(newSyllable.id)?.focusInput())
}
function handleMouseDown(e: MouseEvent) {
  if (e.ctrlKey || e.metaKey) return
  forceOutsideBlur()
  staticStore.lastTouchedLine = staticStore.lastTouchedSyl = null
  runtimeStore.clearSelection()
}
// Drop targets between syllables
const gapOf = (e: DragEvent) =>
  (e.target as Element | null)?.closest?.('.winsert-indicator') as HTMLElement | null
function handleDragLeave(e: DragEvent) {
  const gap = gapOf(e)
  if (!gap) return
  gap.classList.remove('dragover')
  runtimeStore.canDrop = false
}
function handleDrop(e: DragEvent) {
  const gap = gapOf(e)
  if (!gap || !runtimeStore.isDraggingSyl) return
  gap.classList.remove('dragover')
  runtimeStore.canDrop = false
  const line = coreStore.lyricLines[Number(gap.dataset.line)]
  if (line) dropSyllables(line, Number(gap.dataset.gap), e.ctrlKey || e.metaKey)
}
function handleDragOver(e: DragEvent) {
  const gap = gapOf(e)
  if (gap && runtimeStore.isDraggingSyl) {
    e.preventDefault()
    gap.classList.add('dragover')
    runtimeStore.canDrop = true
  }
  if (!runtimeStore.isDragging) return
  if (!e.dataTransfer) return
  if (e.ctrlKey || e.metaKey) {
    e.dataTransfer.dropEffect = 'copy'
    runtimeStore.isDraggingCopy = true
  } else {
    e.dataTransfer.dropEffect = 'move'
    runtimeStore.isDraggingCopy = false
  }
}

const contextLineIndex = ref<number | undefined>(undefined)
const contextSylIndex = ref<number | undefined>(undefined)

const menu = useTemplateRef('menu')

const contextSplitAt = ref<number | undefined>(undefined)
const contextOpenCount = ref(0)

const menuItemsMap = useContentCtxItems({
  lineIndex: contextLineIndex,
  sylIndex: contextSylIndex,
  splitAt: contextSplitAt,
  openCount: contextOpenCount,
})
const menuSrc = shallowRef<keyof typeof menuItemsMap | null>(null)
// Live, so items that fill in a moment later (the syllable preview) update in the open menu
const menuItems = computed<MenuItem[]>(() =>
  menuSrc.value ? menuItemsMap[menuSrc.value].value : [],
)

const handleContext =
  (src: keyof typeof menuItemsMap) => (e: MouseEvent, lineIndex?: number, sylIndex?: number) => {
    const target = e.target as HTMLElement
    contextSplitAt.value = undefined
    if (isInputEl(target)) {
      // A word's own text gets Folk's menu, so it can be split where it was clicked. Shift,
      // or text selected in it, keeps the browser's menu for copying and spelling.
      const input = target.closest<HTMLInputElement>('input[data-syllable-field]')
      const hasSelection = !!input && input.selectionStart !== input.selectionEnd
      if (
        src !== 'syl' ||
        !input ||
        e.shiftKey ||
        (hasSelection && document.activeElement === input)
      ) {
        menu.value?.hide()
        return
      }
      e.preventDefault()
      contextSplitAt.value = offsetAtPoint(input, e.clientX)
    }
    contextLineIndex.value = lineIndex
    contextSylIndex.value = sylIndex
    menuSrc.value = src
    contextOpenCount.value++
    menu.value?.show(e)
  }
const handleBlankContext = handleContext('blank')
const handleLineContext = handleContext('line')
const handleLineInsertContext = handleContext('lineInsert')
const handleWordContext = handleContext('syl')

useGlobalKeyboard('delete', () => {
  if (runtimeStore.selectedSyllables.size) {
    coreStore.deleteSyllable(...runtimeStore.selectedSyllables)
  } else coreStore.deleteLine(...runtimeStore.selectedLines)
})
useGlobalKeyboard('breakLine', breakLine)
useGlobalKeyboard('duet', () => toogleAttr('duet'))
useGlobalKeyboard('background', () => toogleAttr('background'))
useGlobalKeyboard('connectNextLine', () => toogleAttr('connectNext'))
useGlobalKeyboard('combineLines', combineLines)
useGlobalKeyboard('copy', execCopy)
useGlobalKeyboard('cut', execCut)
useGlobalKeyboard('paste', execPaste)

// onBeforeUnmounted instead of onUnmounted: vscroll quits at unmounted phase
onBeforeUnmount(() => {
  if (runtimeStore.currentView !== View.Timing || !vscroll.value) return
  const start = vscroll.value.findStartIndex()
  const end = vscroll.value.findEndIndex()
  const centerIndex = Math.floor((start + end) / 2)
  tryRaf(() => {
    if (staticStore.editorHook?.view !== View.Timing) return
    if (start === 0) staticStore.editorHook.scrollTo(0, { align: 'start' })
    else if (end === coreStore.lyricLines.length - 1)
      staticStore.editorHook.scrollTo(end, { align: 'end' })
    else staticStore.editorHook.scrollTo(centerIndex, { align: 'center' })
    return true
  })
})
onMounted(() => {
  const scrollToHook = (index: number, options?: ScrollToIndexOpts) =>
    vscroll.value?.scrollToIndex(index, options)
  staticStore.scrollToHook = scrollToHook
  onUnmounted(() => {
    if (staticStore.scrollToHook === scrollToHook) staticStore.scrollToHook = null
  })
})

const editorHook: EditorComponentActions = {
  view: View.Content,
  scrollTo: (...args) => {
    vscroll.value?.scrollToIndex(...args)
  },
}
onMounted(() => {
  staticStore.editorHook = editorHook
})
onUnmounted(() => {
  if (staticStore.editorHook === editorHook) staticStore.editorHook = null
})
</script>

<style lang="scss">
.winsert-indicator {
  box-sizing: content-box;
  width: 0;
  position: relative;
  --extra-width: 0.85rem;
  margin: -0.2rem 0;
  margin-left: calc(var(--c-syl-gap) / -2 - var(--extra-width));
  margin-right: calc(var(--c-syl-gap) / 2 - var(--extra-width));
  padding: 0.1rem calc(var(--extra-width));
  z-index: 1;
  pointer-events: none;
  .editor.content.dragging-syl & {
    pointer-events: auto;
  }
  &.dragover {
    &::after {
      visibility: visible;
    }
  }
  &::after {
    visibility: hidden;
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    width: 0;
    margin: 0.2rem auto;
    box-shadow: 0 0 0 0.08rem var(--p-primary-color);
    .winsert-indicator.beginning & {
      box-shadow: none;
      width: 0.3rem;
    }
  }
  &.beginning {
    margin: -0.1rem -0.5rem;
    padding: 0.1rem 0.5rem 0.1rem 0;
    width: var(--c-syl-gap);
    &::after {
      transform: translateX(-0.2rem);
    }
  }
}
.editor.content {
  --csyl-height: calc(var(--csyl-head-height) + var(--csyl-body-height));
  --csyl-head-height: 1.8rem;
  --csyl-body-height: 3rem;
  --csyl-roman-height: 2rem;
  &.syl-roman-enabled {
    --csyl-height: calc(
      var(--csyl-head-height) + var(--csyl-body-height) + var(--csyl-roman-height)
    );
  }
}
.editor-scroller {
  height: 100%;
}
.add-syl-button {
  height: var(--csyl-height);
}
</style>
