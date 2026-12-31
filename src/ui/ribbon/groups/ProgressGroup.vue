<template>
  <RibbonGroup :label="tt.groupLabel()" icon="mdi mdi-progress-check">
    <div class="progress-tracker" :class="{ complete: percent === 100 && stats.lines.total }">
      <div class="progress-head">
        <span class="progress-percent">
          <span class="progress-percent-num">{{ percent }}</span
          ><span class="progress-percent-sign">%</span>
        </span>
        <span class="progress-status">
          <i v-if="percent === 100 && stats.lines.total" class="mdi mdi-check-decagram"></i>
          {{ statusText }}
        </span>
      </div>
      <div class="progress-rows">
        <div class="progress-row">
          <span class="progress-row-label">{{ tt.lines() }}</span>
          <span class="progress-bar"><span :style="{ width: share(stats.lines) }"></span></span>
          <span class="progress-row-count">
            <b>{{ stats.lines.done }}</b> / {{ stats.lines.total }}
          </span>
        </div>
        <div class="progress-row">
          <span class="progress-row-label">{{ tt.words() }}</span>
          <span class="progress-bar"><span :style="{ width: share(stats.words) }"></span></span>
          <span class="progress-row-count">
            <b>{{ stats.words.done }}</b> / {{ stats.words.total }}
          </span>
        </div>
      </div>
      <div class="progress-map" :aria-label="tt.mapLabel()" role="list">
        <button
          v-for="cell in map"
          :key="cell.index"
          class="progress-cell"
          :class="[cell.state, { selected: cell.selected }]"
          role="listitem"
          :aria-label="tt.cellLabel(cell.index + 1)"
          v-tooltip.bottom="cell.tip"
          @click="jump(cell.index)"
        ></button>
      </div>
    </div>
  </RibbonGroup>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed } from 'vue'

import type { LyricLine } from '@core/types'

import { useCoreStore, useRuntimeStore, useStaticStore } from '@states/stores'

import RibbonGroup from '../RibbonGroupShell.vue'

/**
 * How much of the song is timed: a percentage, lines and words done, and a strip with
 * one cell per line (or per few lines in long songs) to see which parts are left.
 */
const tt = t.ribbon.progress
const coreStore = useCoreStore()
const runtimeStore = useRuntimeStore()
const staticStore = useStaticStore()

type State = 'done' | 'partial' | 'todo' | 'skip'
const isTimed = (s: { startTime: number; endTime: number }) =>
  (s.startTime > 0 || s.endTime > 0) && s.endTime > s.startTime

function lineState(line: LyricLine): { state: State; done: number; total: number } {
  const words = line.syllables.filter((s) => s.text.trim())
  if (!words.length || line.ignoreInTiming) return { state: 'skip', done: 0, total: 0 }
  const done = words.filter(isTimed).length
  const state = done === words.length ? 'done' : done ? 'partial' : 'todo'
  return { state, done, total: words.length }
}

const perLine = computed(() => coreStore.lyricLines.map(lineState))
const stats = computed(() => {
  const counted = perLine.value.filter((l) => l.state !== 'skip')
  return {
    lines: { done: counted.filter((l) => l.state === 'done').length, total: counted.length },
    words: {
      done: counted.reduce((n, l) => n + l.done, 0),
      total: counted.reduce((n, l) => n + l.total, 0),
    },
  }
})
const share = (x: { done: number; total: number }) => `${x.total ? (x.done / x.total) * 100 : 0}%`
const percent = computed(() => {
  const { done, total } = stats.value.words
  if (!total) return 0
  // Never show 100 until the last word is timed
  const p = Math.floor((done / total) * 100)
  return done < total ? Math.min(p, 99) : 100
})
const statusText = computed(() => {
  const { lines } = stats.value
  if (!lines.total) return tt.noLines()
  if (lines.done === lines.total) return tt.allSynced()
  return tt.left(lines.total - lines.done)
})

/** The most cells that fit; longer songs put a few lines in each cell */
const MAX_CELLS = 64
const rank: Record<State, number> = { todo: 0, partial: 1, done: 2, skip: 3 }
const map = computed(() => {
  const lines = perLine.value
  const per = Math.max(1, Math.ceil(lines.length / MAX_CELLS))
  const cells: { index: number; state: State; selected: boolean; tip: string }[] = []
  for (let i = 0; i < lines.length; i += per) {
    const group = lines.slice(i, i + per)
    const counted = group.filter((l) => l.state !== 'skip')
    // A cell is as done as its least done line
    const state = counted.length
      ? counted.reduce<State>((a, l) => (rank[l.state] < rank[a] ? l.state : a), 'done')
      : 'skip'
    const selected = coreStore.lyricLines
      .slice(i, i + per)
      .some((l) => runtimeStore.selectedLines.has(l))
    const last = Math.min(i + per, lines.length)
    const tip = per === 1 ? tt.cellLabel(i + 1) : tt.cellRange(i + 1, last)
    cells.push({ index: i, state, selected, tip })
  }
  return cells
})

function jump(index: number) {
  const line = coreStore.lyricLines[index]
  if (!line) return
  runtimeStore.selectLine(line)
  staticStore.scrollToHook?.(index, { align: 'center' })
}
</script>

<style lang="scss">
.progress-tracker {
  width: 15.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  --pt-done: var(--p-primary-color);
  --pt-partial: color-mix(in srgb, var(--p-primary-color) 40%, transparent);
  --pt-todo: color-mix(in srgb, var(--p-text-color) 12%, transparent);
}
.progress-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}
.progress-percent {
  font-variant-numeric: tabular-nums;
  line-height: 1;
  color: var(--p-text-color);
  .progress-percent-num {
    font-size: 1.35rem;
    font-weight: 750;
    letter-spacing: -0.02em;
  }
  .progress-percent-sign {
    font-size: 0.8rem;
    font-weight: 700;
    margin-left: 0.05rem;
    color: var(--p-text-muted-color);
  }
}
.progress-status {
  font-size: 0.75rem;
  color: var(--p-text-muted-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  .mdi {
    color: var(--p-primary-color);
  }
}
.progress-tracker.complete .progress-percent-num {
  color: var(--p-primary-color);
}
.progress-rows {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.progress-row {
  display: grid;
  grid-template-columns: 2.9rem 1fr auto;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.75rem;
}
.progress-row-label {
  color: var(--p-text-muted-color);
}
.progress-row-count {
  font-variant-numeric: tabular-nums;
  color: var(--p-text-muted-color);
  min-width: 4.6rem;
  text-align: right;
  b {
    color: var(--p-text-color);
    font-weight: 650;
  }
}
.progress-bar {
  height: 0.3rem;
  border-radius: 999px;
  background: var(--pt-todo);
  overflow: hidden;
  > span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--p-primary-color) 70%, transparent),
      var(--p-primary-color)
    );
    transition: width 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
}
.progress-map {
  display: flex;
  gap: 2px;
  width: 100%;
  min-width: 0;
  height: 0.85rem;
  margin-top: 0.1rem;
}
.progress-cell {
  all: unset;
  flex: 1 1 0;
  min-width: 0;
  border-radius: 2px;
  background: var(--pt-todo);
  cursor: pointer;
  transition:
    background 0.3s,
    transform 0.12s;
  &.done {
    background: var(--pt-done);
  }
  &.partial {
    background: repeating-linear-gradient(-45deg, var(--pt-done) 0 2px, var(--pt-partial) 2px 4px);
  }
  &.skip {
    background: transparent;
    box-shadow: inset 0 0 0 1px var(--pt-todo);
  }
  &.selected {
    outline: 1.5px solid var(--p-text-color);
    outline-offset: 1px;
  }
  &:hover {
    transform: scaleY(1.35);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: 1px;
  }
}
</style>
