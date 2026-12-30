<template>
  <section class="review" :style="{ '--review-zoom': rs.zoom.value }">
    <header class="review-head">
      <div class="review-title">
        <strong>{{ tt.title() }}</strong>
        <span>{{ subtitle }}</span>
      </div>
      <div class="review-actions">
        <Button
          :label="tt.currentProject()"
          icon="pi pi-pencil"
          size="small"
          severity="secondary"
          @click="loadProject"
        />
        <Button
          :label="tt.openTtml()"
          icon="pi pi-folder-open"
          size="small"
          severity="secondary"
          @click="pickFile"
        />
        <Button
          :label="tt.save()"
          icon="pi pi-save"
          size="small"
          severity="secondary"
          :disabled="!rs.loaded.value"
          @click="saveReview"
        />
        <Button
          :label="tt.saved()"
          icon="pi pi-history"
          size="small"
          severity="secondary"
          :badge="rs.saved.value.length ? String(rs.saved.value.length) : undefined"
          @click="savedPanel?.toggle($event)"
        />
        <Button
          :label="rs.format.value === 'spicy' ? tt.copyForSpicy() : tt.copyForDiscord()"
          icon="pi pi-copy"
          size="small"
          severity="danger"
          :disabled="!rs.flags.value.length"
          @click="copyFlags"
        />
        <Button
          v-tooltip.bottom="tt.downloadMd()"
          icon="pi pi-download"
          size="small"
          severity="secondary"
          :aria-label="tt.downloadMd()"
          :disabled="!rs.flags.value.length"
          @click="downloadFlags"
        />
        <Button
          :label="tt.exit()"
          icon="pi pi-times"
          size="small"
          severity="secondary"
          text
          @click="rs.exit()"
        />
      </div>
    </header>

    <div class="review-subbar">
      <span class="review-count">
        <i class="pi pi-flag" />
        {{ rs.flags.value.length ? tt.flagCount(rs.flags.value.length) : tt.noFlags() }}
      </span>
      <div class="review-view-options">
        <span class="review-zoom">
          {{ tt.zoom() }}
          <Button
            icon="pi pi-search-minus"
            size="small"
            text
            :aria-label="tt.zoomOut()"
            @click="zoomBy(-0.1)"
          />
          <button class="review-zoom-value" @click="rs.zoom.value = 1">
            {{ Math.round(rs.zoom.value * 100) }}%
          </button>
          <Button
            icon="pi pi-search-plus"
            size="small"
            text
            :aria-label="tt.zoomIn()"
            @click="zoomBy(0.1)"
          />
        </span>
        <label class="review-switch">
          <ToggleSwitch v-model="rs.lineNumbers.value" />
          {{ tt.lineNumbers() }}
        </label>
        <SelectButton
          v-model="rs.format.value"
          :options="formatOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          size="small"
        />
      </div>
    </div>

    <div v-if="!rs.loaded.value" class="review-empty">
      <div class="review-empty-icon"><i class="pi pi-flag" /></div>
      <h2>{{ tt.emptyTitle() }}</h2>
      <p>{{ tt.emptyBody() }}</p>
      <div class="review-empty-actions">
        <Button :label="tt.reviewProject()" icon="pi pi-pencil" @click="loadProject" />
        <Button
          :label="tt.chooseFile()"
          icon="pi pi-folder-open"
          severity="secondary"
          @click="pickFile"
        />
      </div>
    </div>

    <div v-else class="review-body" @mouseup="endDrag" @mouseleave="endDrag">
      <div class="review-writers" :class="{ flagged: writerFlags.length }">
        <span class="review-writers-label">{{ tt.songwriters() }}</span>
        <button
          v-for="w in rs.track.value?.songwriters ?? []"
          :key="w"
          class="review-writer"
          :class="{ flagged: writerFlagFor(w) }"
          v-tooltip.bottom="writerFlagFor(w)?.notes || tt.clickToFlagWriter()"
          @click="openWriter(w)"
        >
          <i v-if="writerFlagFor(w)" class="pi pi-exclamation-triangle" />
          {{ w }}
        </button>
        <span v-if="!rs.track.value?.songwriters?.length" class="review-muted">
          {{ tt.noWriters() }}
        </span>
        <Button
          :label="tt.flagWriter()"
          icon="pi pi-flag"
          size="small"
          text
          class="review-writers-add"
          @click="openWriter('')"
        />
        <FlagList v-if="writerFlags.length" :flags="writerFlags" @edit="editFlag" />
      </div>

      <div
        v-for="(line, li) in rs.lines.value"
        :key="line.id"
        class="review-line"
        :class="{ flagged: flagsByLine.get(li)?.length, bg: line.isBg, duet: line.isDuet }"
      >
        <button
          class="review-line-time"
          v-tooltip.left="tt.playFromHere()"
          @click="audioEngine.seek(line.startTime)"
        >
          <span v-if="rs.lineNumbers.value" class="review-line-no">{{ line.lineNumber }}</span>
          {{ clock(line.startTime) }}
        </button>
        <div class="review-line-main">
          <div class="review-words">
            <span
              v-for="(w, wi) in line.words"
              :key="w.id"
              class="review-word"
              :class="{
                flagged: isFlagged(li, wi),
                selecting: isSelecting(li, wi),
                space: !w.word.trim(),
              }"
              @mousedown.prevent="startDrag(li, wi, $event)"
              @mouseenter="dragOver(li, wi)"
              >{{ w.word }}</span
            >
            <span v-if="!line.words.length" class="review-muted">{{ tt.emptyLine() }}</span>
          </div>
          <span v-if="line.isBg" class="review-tag">{{ tt.bg() }}</span>
          <Button
            :label="tt.flagLine()"
            icon="pi pi-flag"
            size="small"
            text
            class="review-flag-line"
            @click="openRange(li, 0, Math.max(0, line.words.length - 1))"
          />
          <FlagList
            v-if="flagsByLine.get(li)?.length"
            :flags="flagsByLine.get(li)!"
            @edit="editFlag"
          />
        </div>
      </div>
    </div>

    <Popover ref="savedPanel">
      <div class="review-saved">
        <strong>{{ tt.savedHeading() }}</strong>
        <p v-if="!rs.saved.value.length" class="review-muted">{{ tt.noSaved() }}</p>
        <div v-for="s in rs.saved.value" :key="s.id" class="review-saved-row">
          <button class="review-saved-open" @click="openSaved(s.id)">
            <span>{{ s.title || s.fileName || tt.untitled() }}</span>
            <small>
              {{ s.artist }} · {{ tt.flagCount(s.flags.length) }} ·
              {{ new Date(s.savedAt).toLocaleString() }}
            </small>
          </button>
          <Button
            icon="pi pi-trash"
            size="small"
            text
            severity="danger"
            :aria-label="tt.deleteSaved()"
            @click="rs.deleteSaved(s.id)"
          />
        </div>
      </div>
    </Popover>

    <FlagSheet v-model="sheetOpen" :target="sheetTarget" />
  </section>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, ref, watch } from 'vue'

import { audioEngine } from '@core/audio'
import { parseTTML } from '@core/convert/formats/ttml'
import { buildDiscordReviewMarkdown, formatTimestampClock } from '@core/review/export'
import type { ReviewFlag } from '@core/review/types'

import { reviewService as rs } from '@states/services/review'
import { useRuntimeStore } from '@states/stores'

import FlagList from './FlagList.vue'
import FlagSheet, { type FlagTarget } from './FlagSheet.vue'
import { Button, Popover, SelectButton, ToggleSwitch, useToast } from 'primevue'

const tt = t.review
const toast = useToast()
const runtimeStore = useRuntimeStore()
const notify = (summary: string, severity: 'success' | 'info' | 'warn' | 'error' = 'success') =>
  toast.add({ severity, summary, life: 2500 })

// Choosing Edit, Time or Preview at the top leaves review mode
watch(
  () => runtimeStore.currentView,
  () => rs.exit(),
)

const subtitle = computed(() => {
  const tr = rs.track.value
  if (!tr) return tt.subtitle()
  return [tr.title, tr.artist].filter(Boolean).join(' — ') || tr.fileName || tt.subtitle()
})
const formatOptions = [
  { value: 'discord', label: 'Discord' },
  { value: 'spicy', label: 'Spicy' },
]
const clock = formatTimestampClock
const zoomBy = (d: number) =>
  (rs.zoom.value = Math.min(1.8, Math.max(0.8, Math.round((rs.zoom.value + d) * 10) / 10)))

function loadProject() {
  rs.loadCurrentProject()
  if (!rs.lines.value.length) notify(tt.projectEmpty(), 'warn')
}
function pickFile() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.ttml,.xml,application/xml,text/xml'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      rs.loadFile(parseTTML(text), file.name, text)
    } catch (e) {
      notify(`${tt.openFailed()} ${e instanceof Error ? e.message : ''}`, 'error')
    }
  }
  input.click()
}

const flagsByLine = computed(() => {
  const map = new Map<number, ReviewFlag[]>()
  for (const f of rs.flags.value) {
    if (f.targetType === 'writer' || f.lineIndex < 0) continue
    map.set(f.lineIndex, [...(map.get(f.lineIndex) ?? []), f])
  }
  return map
})
const writerFlags = computed(() =>
  rs.flags.value.filter((f) => f.targetType === 'writer' || f.lineIndex < 0),
)
const writerFlagFor = (name: string) =>
  writerFlags.value.find((f) => f.writerName === name || f.quotedText === name)
const isFlagged = (li: number, wi: number) =>
  flagsByLine.value.get(li)?.some((f) => wi >= f.startWordIndex && wi <= f.endWordIndex) ?? false

// Click a word to flag it, drag or Shift+click to flag several words of one line
const drag = ref<{ line: number; from: number; to: number } | null>(null)
let lastClick: { line: number; word: number } | null = null
function startDrag(li: number, wi: number, e: MouseEvent) {
  const from = e.shiftKey && lastClick?.line === li ? lastClick.word : wi
  drag.value = { line: li, from, to: wi }
  if (!e.shiftKey) lastClick = { line: li, word: wi }
}
function dragOver(li: number, wi: number) {
  if (drag.value && drag.value.line === li) drag.value = { ...drag.value, to: wi }
}
function endDrag() {
  const d = drag.value
  if (!d) return
  drag.value = null
  openRange(d.line, Math.min(d.from, d.to), Math.max(d.from, d.to))
}
const isSelecting = (li: number, wi: number) => {
  const d = drag.value
  return !!d && d.line === li && wi >= Math.min(d.from, d.to) && wi <= Math.max(d.from, d.to)
}

const sheetOpen = ref(false)
const sheetTarget = ref<FlagTarget | null>(null)
function openRange(lineIndex: number, startWordIndex: number, endWordIndex: number) {
  sheetTarget.value = { lineIndex, startWordIndex, endWordIndex }
  sheetOpen.value = true
}
function openWriter(name: string) {
  const flag = name ? writerFlagFor(name) : undefined
  sheetTarget.value = { lineIndex: -1, startWordIndex: 0, endWordIndex: 0, writerName: name, flag }
  sheetOpen.value = true
}
function editFlag(flag: ReviewFlag) {
  sheetTarget.value = {
    flag,
    lineIndex: flag.targetType === 'writer' ? -1 : flag.lineIndex,
    startWordIndex: flag.startWordIndex,
    endWordIndex: flag.endWordIndex,
    writerName: flag.writerName,
  }
  sheetOpen.value = true
}

const markdown = () =>
  buildDiscordReviewMarkdown({
    flags: rs.flags.value,
    lines: rs.lines.value,
    includeLineNumbers: rs.lineNumbers.value,
    format: rs.format.value,
  })
async function copyFlags() {
  try {
    await navigator.clipboard.writeText(markdown())
    notify(tt.copied(rs.flags.value.length))
  } catch {
    notify(tt.copyFailed(), 'error')
  }
}
function downloadFlags() {
  const name = (rs.track.value?.title || rs.track.value?.fileName || 'review').replace(
    /[\\/:*?"<>|]+/g,
    '_',
  )
  const url = URL.createObjectURL(new Blob([markdown()], { type: 'text/markdown' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${name} review.md` })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const savedPanel = ref<InstanceType<typeof Popover>>()
function saveReview() {
  const s = rs.saveReview()
  if (s) notify(tt.reviewSaved(s.title || s.fileName || tt.untitled()))
}
function openSaved(id: string) {
  if (rs.openSaved(id)) savedPanel.value?.hide()
}
</script>

<style lang="scss" scoped>
.review {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  margin: 0 0.5rem;
  border-radius: 10px;
  border: 1px solid var(--p-content-border-color);
  background: var(--p-content-background);
  overflow: hidden;
}
.review-head,
.review-subbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0.55rem 0.9rem;
  border-bottom: 1px solid var(--p-content-border-color);
}
.review-title {
  display: flex;
  flex-direction: column;
  min-width: 0;
  strong {
    font-size: 1.05rem;
  }
  span {
    font-size: 0.8rem;
    color: var(--p-text-muted-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
.review-actions,
.review-view-options {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
}
.review-view-options {
  gap: 1rem;
}
.review-subbar {
  padding-block: 0.35rem;
  font-size: 0.85rem;
}
.review-count {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  color: var(--p-text-muted-color);
}
.review-zoom,
.review-switch {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}
.review-switch {
  gap: 0.5rem;
  cursor: pointer;
}
.review-zoom-value {
  all: unset;
  min-width: 2.6rem;
  text-align: center;
  font-weight: 600;
  cursor: pointer;
}
.review-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6rem 1rem 2rem;
  text-align: center;
  h2 {
    margin: 1rem 0 0.4rem;
    font-size: 1.2rem;
  }
  p {
    max-width: 26rem;
    margin: 0 0 1.2rem;
    color: var(--p-text-muted-color);
    line-height: 1.5;
  }
}
.review-empty-icon {
  display: grid;
  place-items: center;
  width: 4rem;
  height: 4rem;
  border-radius: 50%;
  background: color-mix(in srgb, var(--p-text-color) 7%, transparent);
  font-size: 1.4rem;
  color: var(--p-text-muted-color);
}
.review-empty-actions {
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
  justify-content: center;
}
.review-body {
  flex: 1;
  overflow-y: auto;
  padding: 0.9rem 1.2rem 3rem;
  font-size: calc(1rem * var(--review-zoom));
}
.review-writers {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  padding: 0.6rem 0.75rem;
  margin-bottom: 0.9rem;
  border-radius: 8px;
  border: 1px solid var(--p-content-border-color);
  &.flagged {
    border-left: 3px solid var(--lint-error);
    background: color-mix(in srgb, var(--lint-error) 6%, transparent);
  }
}
.review-writers-label {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
}
.review-writers-add {
  margin-left: auto;
}
.review-writer {
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.2rem 0.6rem;
  border-radius: 6px;
  border: 1px solid var(--p-content-border-color);
  font-size: 0.9em;
  cursor: pointer;
  &:hover {
    border-color: var(--p-primary-color);
  }
  &.flagged {
    color: #fff;
    background: var(--lint-error);
    border-color: var(--lint-error);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
  }
}
.review-line {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.8rem;
  padding: 0.35rem 0.5rem;
  border-radius: 8px;
  &:hover {
    background: color-mix(in srgb, var(--p-text-color) 4%, transparent);
    .review-flag-line {
      opacity: 1;
    }
  }
  &.flagged {
    background: color-mix(in srgb, var(--lint-error) 6%, transparent);
    box-shadow: inset 3px 0 0 var(--lint-error);
  }
  &.bg .review-words {
    opacity: 0.75;
    font-size: 0.85em;
  }
  &.duet .review-words {
    font-style: italic;
  }
}
.review-line-time {
  all: unset;
  display: inline-flex;
  gap: 0.5rem;
  align-self: start;
  padding-top: 0.25em;
  font-family: var(--font-monospace);
  font-size: 0.78em;
  color: var(--p-text-muted-color);
  cursor: pointer;
  &:hover {
    color: var(--p-primary-color);
  }
}
.review-line-no {
  min-width: 1.8em;
  text-align: right;
  opacity: 0.7;
}
.review-line-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem 0.6rem;
  min-width: 0;
}
.review-words {
  white-space: pre-wrap;
  font-size: 1.08em;
  line-height: 1.7;
  user-select: none;
}
.review-word {
  padding: 0.05em 0;
  border-radius: 3px;
  cursor: pointer;
  &:not(.space):hover {
    background: color-mix(in srgb, var(--p-primary-color) 18%, transparent);
  }
  &.flagged {
    text-decoration: underline wavy var(--lint-error);
    text-underline-offset: 0.25em;
    background: color-mix(in srgb, var(--lint-error) 16%, transparent);
  }
  &.selecting {
    background: color-mix(in srgb, var(--p-primary-color) 32%, transparent);
  }
}
.review-tag {
  padding: 0.05rem 0.4rem;
  border-radius: 4px;
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--p-text-muted-color);
  border: 1px solid var(--p-content-border-color);
}
.review-flag-line {
  opacity: 0;
  transition: opacity 0.15s;
  &:focus-visible {
    opacity: 1;
  }
}
.review-muted {
  color: var(--p-text-muted-color);
  font-size: 0.9em;
}
.review-saved {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  width: 22rem;
  max-height: 24rem;
  overflow-y: auto;
}
.review-saved-row {
  display: flex;
  align-items: center;
  gap: 0.3rem;
}
.review-saved-open {
  all: unset;
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0.35rem 0.5rem;
  border-radius: 6px;
  cursor: pointer;
  span,
  small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  small {
    color: var(--p-text-muted-color);
  }
  &:hover {
    background: color-mix(in srgb, var(--p-text-color) 6%, transparent);
  }
}
</style>
