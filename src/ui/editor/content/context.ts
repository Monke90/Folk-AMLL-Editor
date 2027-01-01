import { t } from '@i18n'
import { type Ref, computed, nextTick, shallowRef, watch } from 'vue'

import { compatibilityMap } from '@core/compat'
import { getHotkeyStr } from '@core/hotkey'
import type { LyricLine, LyricSyllable } from '@core/types'

import { useCoreStore, useRuntimeStore, useStaticStore } from '@states/stores'

import { alignLineEndTime, alignLineTime } from '@utils/alignLineSylTime'
import { sortLines, sortSyllables } from '@utils/sortLineSyls'

import type { MenuItem } from 'primevue/menuitem'

import { toogleAttr } from '../shared'
import {
  deserializeClipboardData,
  getClipboardData,
  packLines,
  packSyllables,
  serializeClipboardData,
  setClipboardData,
} from './clipboard'
import {
  allBookmarked,
  canMergeSyllables,
  canMoveLines,
  canPlay,
  copyLineText,
  mergeSyllables,
  moveLines,
  playFromSelectedLine,
  playSelectedLines,
  playSelectedSyllables,
  selectWholeLines,
  toggleBookmark,
} from './contextExtras'
import {
  cleanCuts,
  letterCuts,
  piecesOf,
  splitAndSelect,
  splitIntoSyllables,
  splitTarget,
  syllableCuts,
} from './splitWord'

interface ContentCtxStates {
  lineIndex: Ref<number | undefined>
  sylIndex: Ref<number | undefined>
  /** Where in the word's text the menu was opened, when it was opened on the text */
  splitAt: Ref<number | undefined>
  /** Goes up each time the menu opens */
  openCount: Ref<number>
}

/** A short preview of a split, like `beau·ti·ful` */
function previewOf(text: string, cuts: readonly number[], mark = '·') {
  const shown = piecesOf(text, cuts)
    .map((p) => p.trim())
    .join(mark)
  return shown.length > 26 ? shown.slice(0, 25) + '…' : shown
}

const tt = t.editor.context

//#region Shared

export function combineLines() {
  const runtimeStore = useRuntimeStore()
  const coreStore = useCoreStore()
  if (runtimeStore.selectedLines.size < 2) return
  const lines = sortLines(...runtimeStore.selectedLines)
  const [mainLine, ...linesToMerge] = lines
  if (!mainLine) return
  for (const line of linesToMerge) {
    if (line.syllables.length)
      mainLine.syllables.push(coreStore.newSyllable({ text: ' ' }), ...line.syllables)
    if (line.translation.trim()) mainLine.translation += ' ' + line.translation.trim()
    if (line.romanization.trim()) mainLine.romanization += ' ' + line.romanization.trim()
  }
  coreStore.deleteLine(...linesToMerge)
  alignLineEndTime(mainLine)
  runtimeStore.selectLine(mainLine)
}

export function execCopy() {
  if (!compatibilityMap.clipboard) return
  const runtimeStore = useRuntimeStore()
  if (runtimeStore.selectedLines.size === 0 && runtimeStore.selectedSyllables.size === 0) return
  const pendingData = runtimeStore.selectedSyllables.size
    ? packSyllables(sortSyllables(...runtimeStore.selectedSyllables))
    : packLines(sortLines(...runtimeStore.selectedLines))
  const serializedData = serializeClipboardData(pendingData)
  setClipboardData(serializedData)
}
export function execCut() {
  if (!compatibilityMap.clipboard) return
  execCopy()
  const runtimeStore = useRuntimeStore()
  const coreStore = useCoreStore()
  if (runtimeStore.selectedSyllables.size)
    coreStore.deleteSyllable(...runtimeStore.selectedSyllables)
  else coreStore.deleteLine(...runtimeStore.selectedLines)
}

export async function execPaste(): Promise<void>
export async function execPaste(lineIndex?: number): Promise<void>
export async function execPaste(lineIndex?: number) {
  if (!compatibilityMap.clipboard) return
  const runtimeStore = useRuntimeStore()
  const coreStore = useCoreStore()
  const staticStore = useStaticStore()
  const serialized = await getClipboardData()
  const data = deserializeClipboardData(serialized)
  if (!data) return
  if (data.type === 'lines') {
    const getDuplicatedLines = () =>
      data.lines.map((ol) =>
        coreStore.newLine({
          ...ol,
          syllables: ol.syllables.map((os) => coreStore.newSyllable({ ...os })),
        }),
      )
    if (typeof lineIndex === 'number') {
      const duplicatedLines = getDuplicatedLines()
      coreStore.lyricLines.splice(lineIndex, 0, ...duplicatedLines)
      runtimeStore.selectLine(...duplicatedLines)
      nextTick(() => staticStore.scrollToHook?.(lineIndex, { align: 'nearest' }))
      return
    }
    if (runtimeStore.selectedLines.size === 0) {
      const duplicatedLines = getDuplicatedLines()
      coreStore.lyricLines.push(...duplicatedLines)
      runtimeStore.selectLine(...duplicatedLines)
      nextTick(() =>
        staticStore.scrollToHook?.(coreStore.lyricLines.length - duplicatedLines.length, {
          align: 'nearest',
        }),
      )
      return
    }
    const shouldSelectLines: LyricLine[] = []
    for (let i = coreStore.lyricLines.length - 1; i >= 0; i--) {
      const line = coreStore.lyricLines[i]!
      if (!runtimeStore.selectedLines.has(line)) continue
      const duplicatedLines = getDuplicatedLines()
      coreStore.lyricLines.splice(i + 1, 0, ...duplicatedLines)
      shouldSelectLines.push(...duplicatedLines)
    }
    if (shouldSelectLines.length) runtimeStore.selectLine(...shouldSelectLines)
    if (staticStore.lastTouchedLine) {
      const index = coreStore.lyricLines.indexOf(staticStore.lastTouchedLine)
      if (index !== -1) nextTick(() => staticStore.scrollToHook?.(index + 1, { align: 'nearest' }))
    }
  } else if (data.type === 'syllables') {
    const getDuplicatedSyls = () => data.syllables.map((os) => coreStore.newSyllable({ ...os }))
    if (typeof lineIndex === 'number') {
      const newLine = coreStore.newLine({ syllables: getDuplicatedSyls() })
      coreStore.lyricLines.splice(lineIndex, 0, newLine)
      runtimeStore.selectLineSyl(newLine, ...newLine.syllables)
      nextTick(() => staticStore.scrollToHook?.(lineIndex, { align: 'nearest' }))
      return
    }
    if (runtimeStore.selectedLines.size === 0) {
      const newLine = coreStore.newLine({ syllables: getDuplicatedSyls() })
      coreStore.lyricLines.push(newLine)
      runtimeStore.selectLineSyl(newLine, ...newLine.syllables)
      nextTick(() =>
        staticStore.scrollToHook?.(coreStore.lyricLines.length - 1, { align: 'nearest' }),
      )
      return
    }
    const shouldSelectSyls: LyricSyllable[] = []
    for (const line of runtimeStore.selectedLines) {
      if (runtimeStore.selectedSyllables.size === 0) {
        const duplicatedSyls = getDuplicatedSyls()
        line.syllables.push(...duplicatedSyls)
        shouldSelectSyls.push(...duplicatedSyls)
        alignLineEndTime(line)
        continue
      }
      for (let i = line.syllables.length - 1; i >= 0; i--) {
        const syl = line.syllables[i]!
        if (!runtimeStore.selectedSyllables.has(syl)) continue
        const duplicatedSyls = getDuplicatedSyls()
        line.syllables.splice(i + 1, 0, ...duplicatedSyls)
        shouldSelectSyls.push(...duplicatedSyls)
      }
    }
    if (shouldSelectSyls.length) runtimeStore.selectSyllable(...shouldSelectSyls)
    if (staticStore.lastTouchedLine) {
      const index = coreStore.lyricLines.indexOf(staticStore.lastTouchedLine)
      if (index !== -1) nextTick(() => staticStore.scrollToHook?.(index, { align: 'nearest' }))
    }
  }
}

export function breakLine() {
  const runtimeStore = useRuntimeStore()
  const coreStore = useCoreStore()
  if (runtimeStore.selectedSyllables.size === 0) return
  const syls = sortSyllables(...runtimeStore.selectedSyllables)
  let currentLineIndex = 0
  for (const syl of syls) {
    while (!coreStore.lyricLines[currentLineIndex]?.syllables.includes(syl)) currentLineIndex++
    const line = coreStore.lyricLines[currentLineIndex]
    if (!line) return
    const sylIndex = line.syllables.indexOf(syl)
    const remainingSyls = line.syllables.splice(sylIndex)
    const newLine = coreStore.newLine({ ...line, syllables: remainingSyls })
    alignLineEndTime(line)
    alignLineTime(newLine)
    coreStore.lyricLines.splice(currentLineIndex + 1, 0, newLine)
    currentLineIndex++
  }
  runtimeStore.selectSyllable(...syls)
}

//#endregion

export function useContentCtxItems(states: ContentCtxStates) {
  const { lineIndex } = states
  const coreStore = useCoreStore()
  const runtimeStore = useRuntimeStore()
  const staticStore = useStaticStore()

  //#region Blank
  const blankMenuItems = computed<MenuItem[]>(() => [
    ...(compatibilityMap.clipboard
      ? [
          {
            label: tt.shared.paste(),
            icon: 'mdi mdi-content-paste',
            command: execPaste,
            tip: getHotkeyStr('paste'),
          },
          { separator: true },
        ]
      : []),
    {
      label: tt.blank.insertLine(),
      icon: 'mdi mdi-plus',
      command: () => {
        const newLine = coreStore.newLine()
        coreStore.lyricLines.push(newLine)
        runtimeStore.selectLine(newLine)
      },
    },
    ...(coreStore.lyricLines.length
      ? [
          {
            label: tt.blank.selectAll(),
            icon: 'mdi mdi-select-all',
            command: () => runtimeStore.selectLine(...coreStore.lyricLines),
            tip: getHotkeyStr('selectAllLines'),
          },
        ]
      : []),
  ])
  //#endregion

  //#region Line insert
  const lineInsertMenuItems = computed<MenuItem[]>(() => [
    ...(compatibilityMap.clipboard
      ? [
          {
            label: tt.shared.paste(),
            icon: 'mdi mdi-content-paste',
            command: () => execPaste(lineIndex.value),
            tip: getHotkeyStr('paste'),
          },
          { separator: true },
        ]
      : []),
    {
      label: tt.betweenLines.insertLine(),
      icon: 'pi pi-plus',
      command: () => {
        if (lineIndex.value === undefined) return
        const newLine = coreStore.newLine()
        coreStore.lyricLines.splice(lineIndex.value, 0, newLine)
        runtimeStore.selectLine(newLine)
      },
    },
  ])
  //#endregion

  //#region Line
  type LineFlag = 'duet' | 'background' | 'ignoreInTiming' | 'connectNext'
  // A line flag as a menu item that shows whether all selected lines have it
  const lineFlag = (label: string, flag: LineFlag, hotkey?: 'duet' | 'background'): MenuItem => {
    const on =
      runtimeStore.selectedLines.size > 0 && [...runtimeStore.selectedLines].every((l) => l[flag])
    return {
      label,
      icon: on ? 'mdi mdi-checkbox-marked' : 'mdi mdi-checkbox-blank-outline',
      class: on ? 'menu-checked' : undefined,
      command: () => toogleAttr(flag),
      tip: hotkey ? getHotkeyStr(hotkey) : undefined,
    }
  }

  function insertLine(delta: 0 | 1) {
    const newLines: LyricLine[] = []
    for (const line of runtimeStore.selectedLines) {
      const newLine = coreStore.newLine()
      newLines.push(newLine)
      const lineIndex = coreStore.lyricLines.indexOf(line)
      if (lineIndex === -1) continue
      coreStore.lyricLines.splice(lineIndex + delta, 0, newLine)
    }
    runtimeStore.selectLine(...newLines)
    nextTick(() =>
      staticStore.scrollToHook?.(
        Math.max(0, ...newLines.map((l) => coreStore.lyricLines.indexOf(l))),
        { align: 'nearest' },
      ),
    )
  }
  const insertLineAfter = () => insertLine(1)
  const insertLineBefore = () => insertLine(0)

  function duplicateLine() {
    const duplicates = [...runtimeStore.selectedLines].map((line) =>
      coreStore.newLine({
        ...line,
        syllables: line.syllables.map(coreStore.newSyllable),
      }),
    )
    const lastLineIndex = (() => {
      for (let i = coreStore.lyricLines.length - 1; i >= 0; i--)
        if (runtimeStore.selectedLines.has(coreStore.lyricLines[i]!)) return i
      return -1
    })()
    if (lastLineIndex === -1) return
    coreStore.lyricLines.splice(lastLineIndex + 1, 0, ...duplicates)
    runtimeStore.selectLine(...duplicates)
    nextTick(() =>
      staticStore.scrollToHook?.(lastLineIndex + duplicates.length, { align: 'nearest' }),
    )
  }

  function deleteLine() {
    coreStore.deleteLine(...runtimeStore.selectedLines)
  }

  const lineMenuItems = computed<MenuItem[]>(() => [
    ...(compatibilityMap.clipboard
      ? [
          {
            label: tt.shared.cut(),
            icon: 'mdi mdi-content-cut',
            command: execCut,
            tip: getHotkeyStr('cut'),
          },
          {
            label: tt.shared.copy(),
            icon: 'mdi mdi-content-copy',
            command: execCopy,
            tip: getHotkeyStr('copy'),
          },
          {
            label: tt.shared.paste(),
            icon: 'mdi mdi-content-paste',
            command: execPaste,
            tip: getHotkeyStr('paste'),
          },
          { separator: true },
        ]
      : []),
    {
      label: tt.line.copyText(),
      icon: 'mdi mdi-format-text',
      command: copyLineText,
    },
    { separator: true },
    ...(canPlay()
      ? [
          {
            label: runtimeStore.selectedLines.size > 1 ? tt.line.playLines() : tt.line.playLine(),
            icon: 'mdi mdi-play-circle-outline',
            command: playSelectedLines,
          },
          {
            label: tt.line.playFromHere(),
            icon: 'mdi mdi-play-speed',
            command: playFromSelectedLine,
          },
          { separator: true },
        ]
      : []),
    {
      label: tt.line.lineType(),
      icon: 'mdi mdi-tag-outline',
      items: [
        lineFlag(tt.line.toggleDuet(), 'duet', 'duet'),
        lineFlag(tt.line.toggleBackground(), 'background', 'background'),
        lineFlag(tt.line.ignoreInTiming(), 'ignoreInTiming'),
        lineFlag(tt.line.endToNext(), 'connectNext'),
      ],
    },
    {
      label: allBookmarked('lines') ? tt.shared.removeBookmark() : tt.shared.bookmark(),
      icon: allBookmarked('lines') ? 'mdi mdi-bookmark-remove-outline' : 'mdi mdi-bookmark-outline',
      command: () => toggleBookmark('lines'),
    },
    { separator: true },
    // multi-line operations
    ...(runtimeStore.selectedLines.size < 2
      ? []
      : [
          {
            label: tt.line.combineLines(),
            icon: 'mdi mdi-format-align-middle',
            command: combineLines,
            tip: getHotkeyStr('combineLines'),
          },
          { separator: true },
        ]),
    {
      label: tt.line.insertLineAbove(),
      icon: 'mdi mdi-arrow-up',
      command: insertLineBefore,
    },
    {
      label: tt.line.insertLineBelow(),
      icon: 'mdi mdi-arrow-down',
      command: insertLineAfter,
    },
    {
      label: tt.line.duplicateLine(),
      icon: 'mdi mdi-plus-box-multiple-outline',
      command: duplicateLine,
    },
    {
      label: tt.line.moveUp(),
      icon: 'mdi mdi-chevron-up',
      command: () => moveLines(-1),
      disabled: !canMoveLines(-1),
    },
    {
      label: tt.line.moveDown(),
      icon: 'mdi mdi-chevron-down',
      command: () => moveLines(1),
      disabled: !canMoveLines(1),
    },
    { separator: true },
    {
      label: tt.line.deleteLine(),
      icon: 'mdi mdi-trash-can-outline',
      command: deleteLine,
      tip: getHotkeyStr('delete'),
    },
  ])
  //#endregion

  //#region Syllable
  function insertSyl(delta: 0 | 1) {
    const shouldSelectSyls: LyricSyllable[] = []
    for (const line of runtimeStore.selectedLines) {
      for (let i = line.syllables.length - 1; i >= 0; i--) {
        const syl = line.syllables[i]!
        if (!runtimeStore.selectedSyllables.has(syl)) continue
        const newSyl = coreStore.newSyllable()
        line.syllables.splice(i + delta, 0, newSyl)
        shouldSelectSyls.push(newSyl)
        console.log(i)
      }
    }
    if (shouldSelectSyls.length > 0) {
      runtimeStore.selectSyllable(...shouldSelectSyls)
    }
  }
  const insertSylBefore = () => insertSyl(0)
  const insertSylAfter = () => insertSyl(1)

  function deleteSyl() {
    coreStore.deleteSyllable(...runtimeStore.selectedSyllables)
  }

  //#region Splitting a word
  const ctxTarget = () => {
    const line = coreStore.lyricLines[states.lineIndex.value ?? -1]
    const syllable = line?.syllables[states.sylIndex.value ?? -1]
    return line && syllable ? { line, syllable } : null
  }
  const autoCuts = shallowRef<{ id: string; text: string; cuts: number[] } | null>(null)
  watch(states.openCount, async () => {
    const target = ctxTarget()
    autoCuts.value = null
    if (!target) return
    const { id, text } = target.syllable
    const cuts = await syllableCuts(text)
    if (ctxTarget()?.syllable.id === id) autoCuts.value = { id, text, cuts }
  })
  /** The selected words, in order, when the menu was opened on one of them */
  const selectedTargets = () => {
    const target = ctxTarget()
    if (!target || !runtimeStore.selectedSyllables.has(target.syllable)) return []
    return coreStore.lyricLines.flatMap((line) =>
      line.syllables
        .filter((s) => runtimeStore.selectedSyllables.has(s))
        .map((syllable) => ({ line, syllable })),
    )
  }
  const splitHereItem = computed<MenuItem | null>(() => {
    const target = ctxTarget()
    const at = states.splitAt.value
    if (!target || at === undefined) return null
    const cuts = cleanCuts(target.syllable.text, [at])
    if (!cuts.length) return null
    return {
      label: tt.syllable.splitHere(),
      icon: 'mdi mdi-content-cut',
      tip: previewOf(target.syllable.text, cuts, '|'),
      command: () => splitAndSelect(target.line, target.syllable, cuts, true),
    }
  })
  const splitWordItem = computed<MenuItem | null>(() => {
    const target = ctxTarget()
    if (!target) return null
    const { line, syllable } = target
    const letters = letterCuts(syllable.text)
    const many = selectedTargets().filter((t) => t.syllable.text.trim().length > 1)
    if (!letters.length && many.length < 2) return null
    const auto = autoCuts.value?.id === syllable.id ? autoCuts.value : null
    const items: MenuItem[] = []
    if (many.length > 1)
      items.push({
        label: tt.syllable.splitSelected({ n: many.length }),
        icon: 'mdi mdi-auto-fix',
        command: () => void splitIntoSyllables(selectedTargets()),
      })
    else
      items.push({
        label: tt.syllable.splitSyllables(),
        icon: 'mdi mdi-auto-fix',
        tip: auto
          ? auto.cuts.length
            ? previewOf(syllable.text, auto.cuts)
            : tt.syllable.splitNone()
          : '…',
        disabled: !auto?.cuts.length,
        command: () => auto && splitAndSelect(line, syllable, auto.cuts),
      })
    if (letters.length)
      items.push({
        label: tt.syllable.splitLetters(),
        icon: 'mdi mdi-alphabetical-variant',
        tip: previewOf(syllable.text, letters),
        command: () => splitAndSelect(line, syllable, letters),
      })
    if (letters.length)
      items.push(
        { separator: true },
        {
          label: tt.syllable.splitChoose(),
          icon: 'mdi mdi-scissors-cutting',
          command: () => {
            splitTarget.value = { line, syllable }
            runtimeStore.dialogShown.splitWord = true
          },
        },
      )
    return { label: tt.syllable.splitWord(), icon: 'mdi mdi-call-split', items }
  })
  //#endregion

  const sylMenuItems = computed<MenuItem[]>(() => [
    ...(splitHereItem.value ? [splitHereItem.value, { separator: true }] : []),
    ...(compatibilityMap.clipboard
      ? [
          {
            label: tt.shared.cut(),
            icon: 'mdi mdi-content-cut',
            command: execCut,
            tip: getHotkeyStr('cut'),
          },
          {
            label: tt.shared.copy(),
            icon: 'mdi mdi-content-copy',
            command: execCopy,
            tip: getHotkeyStr('copy'),
          },
          {
            label: tt.shared.paste(),
            icon: 'mdi mdi-content-paste',
            command: execPaste,
            tip: getHotkeyStr('paste'),
          },
          { separator: true },
        ]
      : []),
    ...(canPlay()
      ? [
          {
            label: tt.syllable.play(),
            icon: 'mdi mdi-play-circle-outline',
            command: playSelectedSyllables,
          },
          { separator: true },
        ]
      : []),
    ...(splitWordItem.value ? [splitWordItem.value] : []),
    {
      label: tt.syllable.insertSylBefore(),
      icon: 'mdi mdi-arrow-left',
      command: insertSylBefore,
    },
    {
      label: tt.syllable.insertSylAfter(),
      icon: 'mdi mdi-arrow-right',
      command: insertSylAfter,
    },
    {
      label:
        runtimeStore.selectedSyllables.size > 1 ? tt.syllable.mergeSyls() : tt.syllable.mergeNext(),
      icon: 'mdi mdi-set-merge',
      command: mergeSyllables,
      disabled: !canMergeSyllables(),
    },
    {
      label: tt.syllable.breakLineAtSyl(),
      icon: 'mdi mdi-subdirectory-arrow-left',
      command: breakLine,
      tip: getHotkeyStr('breakLine'),
    },
    { separator: true },
    {
      label: allBookmarked('syllables') ? tt.shared.removeBookmark() : tt.shared.bookmark(),
      icon: allBookmarked('syllables')
        ? 'mdi mdi-bookmark-remove-outline'
        : 'mdi mdi-bookmark-outline',
      command: () => toggleBookmark('syllables'),
    },
    {
      label: tt.syllable.selectLine(),
      icon: 'mdi mdi-select-group',
      command: selectWholeLines,
    },
    { separator: true },
    {
      label: tt.syllable.deleteSyl(),
      icon: 'mdi mdi-trash-can-outline',
      command: deleteSyl,
      tip: getHotkeyStr('delete'),
    },
  ])
  //#endregion

  const menuItemsMap = {
    blank: blankMenuItems,
    line: lineMenuItems,
    lineInsert: lineInsertMenuItems,
    syl: sylMenuItems,
  } as const

  return menuItemsMap
}
