// Dropping dragged syllables into a line, between two syllables. The drop targets are plain
// elements in Editor.vue (one component per gap made long lyric lists slow).
import type { LyricLine, LyricSyllable } from '@core/types'

import { useCoreStore, useRuntimeStore, useStaticStore } from '@states/stores'

import { alignLineEndTime, alignLineStartTime } from '@utils/alignLineSylTime'
import { sortSyllables } from '@utils/sortLineSyls'

export function dropSyllables(parent: LyricLine, index: number, copy: boolean) {
  const runtimeStore = useRuntimeStore()
  const coreStore = useCoreStore()
  const staticStore = useStaticStore()
  const pendingSyls = sortSyllables(...runtimeStore.selectedSyllables)
  if (copy) {
    const duplicatedWords = pendingSyls.map(coreStore.newSyllable)
    const isBegin = index === 0
    const isEnd = index === parent.syllables.length
    parent.syllables.splice(index, 0, ...duplicatedWords)
    if (isBegin) alignLineStartTime(parent)
    if (isEnd) alignLineEndTime(parent)
    runtimeStore.selectLineSyl(parent, ...duplicatedWords)
    staticStore.touchLineWord(parent, duplicatedWords.at(-1)!)
    return
  }
  const continuity = checkSylsContinuity(parent, pendingSyls)
  if (continuity && runtimeStore.getFirstSelectedLine() === parent) {
    const [start, end] = continuity
    // Dropping into itself, do nothing
    if (index >= start && index <= end + 1) return
  }
  const isBegin = index === 0
  const isEnd = index === parent.syllables.length
  const placeholder = coreStore.newSyllable({ text: '#PLACEHOLDER#', bookmarked: true })
  parent.syllables.splice(index, 0, placeholder)
  coreStore.deleteSyllable(...pendingSyls)
  const insertIndex = parent.syllables.indexOf(placeholder)
  parent.syllables.splice(insertIndex, 1, ...pendingSyls)
  if (isBegin) alignLineStartTime(parent)
  if (isEnd) alignLineEndTime(parent)
  runtimeStore.selectLineSyl(parent, ...pendingSyls)
}

function checkSylsContinuity(
  parent: LyricLine,
  syls: Readonly<LyricSyllable[]>,
): null | [number, number] {
  if (syls.length === 0) return null
  const parentSyls = parent.syllables
  if (syls.length === 1) {
    const index = parentSyls.indexOf(syls[0]!)
    return [index, index]
  }
  const indices: number[] = []
  for (const [index, syl] of parentSyls.entries()) {
    if (!syls.includes(syl)) continue
    if (indices.length === 0) indices.push(index)
    else if (indices.at(-1) === index - 1) indices.push(index)
    else return null
  }
  return [indices[0]!, indices.at(-1)!]
}
