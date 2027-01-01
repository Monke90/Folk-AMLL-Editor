<template>
  <Dialog
    v-model:visible="visible"
    :header="tt.header()"
    class="splitword-dialog"
    modal
    @show="start"
    @after-hide="splitTarget = null"
  >
    <template v-if="target">
      <p class="splitword-hint">{{ tt.hint() }}</p>

      <!-- The word, with a gap between each letter to click -->
      <div class="splitword-word" role="group" :aria-label="tt.header()">
        <template v-for="(ch, i) in chars" :key="ch.at">
          <button
            v-if="i > 0"
            type="button"
            class="splitword-gap"
            :class="{ cut: cuts.has(ch.at), blocked: !cuttable.has(ch.at) }"
            :disabled="!cuttable.has(ch.at)"
            :aria-pressed="cuts.has(ch.at)"
            :aria-label="tt.gapLabel({ before: chars[i - 1]!.text, after: ch.text })"
            @click="toggle(ch.at)"
          >
            <span class="splitword-gap-line" />
          </button>
          <span class="splitword-char" :class="{ space: !ch.text.trim() }">{{
            ch.text.trim() ? ch.text : '␣'
          }}</span>
        </template>
      </div>

      <!-- The same, typed: a | marks each cut -->
      <InputText
        v-model="typed"
        class="splitword-typed"
        :invalid="typedInvalid"
        :aria-label="tt.typedLabel()"
        spellcheck="false"
        @keydown.enter.prevent="apply"
      />
      <small class="splitword-typed-note" :class="{ bad: typedInvalid }">{{
        typedInvalid ? tt.typedBad() : tt.typedNote()
      }}</small>

      <div class="splitword-quick">
        <Button
          size="small"
          severity="secondary"
          icon="mdi mdi-auto-fix"
          :label="tt.syllables()"
          :disabled="!autoCuts.length"
          @click="cuts = new Set(autoCuts)"
        />
        <Button
          size="small"
          severity="secondary"
          icon="mdi mdi-alphabetical-variant"
          :label="tt.letters()"
          @click="cuts = new Set(letterCuts(word))"
        />
        <Button
          size="small"
          severity="secondary"
          text
          icon="mdi mdi-eraser"
          :label="tt.clear()"
          :disabled="!cuts.size"
          @click="cuts = new Set()"
        />
      </div>

      <div class="splitword-preview">
        <span v-for="(p, i) in preview" :key="i" class="splitword-piece">
          <b>{{ p.text }}</b>
          <small v-if="timed">{{ p.time }}</small>
        </span>
      </div>
    </template>

    <template #footer>
      <Button :label="tt.cancel()" severity="secondary" text @click="visible = false" />
      <Button
        :label="cuts.size ? tt.split({ n: cuts.size + 1 }) : tt.splitNothing()"
        icon="mdi mdi-content-cut"
        :disabled="!cuts.size || typedInvalid"
        @click="apply"
      />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, ref, watch } from 'vue'

import { ms2str } from '@utils/formatTime'

import {
  charStarts,
  cleanCuts,
  letterCuts,
  piecesOf,
  splitAndSelect,
  splitTarget,
  syllableCuts,
} from '@ui/editor/content/splitWord'

import { Button, Dialog, InputText } from 'primevue'

const tt = t.splitWord
const visible = defineModel<boolean>({ required: true })

const target = computed(() => splitTarget.value)
const word = computed(() => target.value?.syllable.text ?? '')
const chars = computed(() => {
  const starts = charStarts(word.value)
  return starts.map((at, i) => ({ at, text: word.value.slice(at, starts[i + 1]) }))
})
/** Gaps a cut may go in: inside the word, not next to a space at its ends */
const cuttable = computed(() => new Set(cleanCuts(word.value, charStarts(word.value))))

const cuts = ref(new Set<number>())
const autoCuts = ref<number[]>([])
async function start() {
  cuts.value = new Set()
  autoCuts.value = []
  const text = word.value
  const found = await syllableCuts(text)
  if (word.value !== text) return
  autoCuts.value = found
  // Start from the suggestion, so a click or two fixes it
  if (!cuts.value.size) cuts.value = new Set(found)
}
function toggle(at: number) {
  const next = new Set(cuts.value)
  if (!next.delete(at)) next.add(at)
  cuts.value = next
}

// The typed form, kept in step with the clicks
const typed = ref('')
const typedInvalid = ref(false)
watch(
  [cuts, word],
  () => {
    const bounds = [0, ...cleanCuts(word.value, cuts.value), word.value.length]
    const next = bounds
      .slice(1)
      .map((b, i) => word.value.slice(bounds[i], b))
      .join('|')
    if (next !== typed.value) typed.value = next
    typedInvalid.value = false
  },
  { immediate: true },
)
watch(typed, (value) => {
  if (value.replaceAll('|', '') !== word.value) return void (typedInvalid.value = true)
  typedInvalid.value = false
  const found: number[] = []
  let at = 0
  for (const piece of value.split('|').slice(0, -1)) found.push((at += piece.length))
  const next = new Set(cleanCuts(word.value, found))
  if ([...next].join() !== [...cuts.value].sort((a, b) => a - b).join()) cuts.value = next
})

// What the pieces will be, with their share of the word's time
const timed = computed(() => {
  const s = target.value?.syllable
  return !!s && s.endTime > s.startTime
})
const preview = computed(() => {
  const s = target.value?.syllable
  if (!s) return []
  const pieces = piecesOf(s.text, [...cuts.value])
  const total = pieces.reduce((n, p) => n + p.trim().length, 0) || 1
  let used = 0
  return pieces.map((p) => {
    const from = s.startTime + Math.round(((s.endTime - s.startTime) * used) / total)
    used += p.trim().length
    return { text: p.trim() || '␣', time: ms2str(from) }
  })
})

function apply() {
  const tgt = target.value
  if (!tgt || !cuts.value.size || typedInvalid.value) return
  splitAndSelect(tgt.line, tgt.syllable, [...cuts.value])
  visible.value = false
}
</script>

<style lang="scss">
.splitword-dialog {
  width: min(34rem, 94vw);
  .p-dialog-content {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }
}
.splitword-hint {
  margin: 0;
  font-size: 0.9rem;
  color: var(--p-text-muted-color);
}
.splitword-word {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: stretch;
  padding: 0.9rem 0.5rem;
  border-radius: 12px;
  border: 1px solid var(--p-content-border-color);
  background: var(--p-content-background);
  font-size: 2rem;
  font-weight: 600;
  line-height: 1.2;
  user-select: none;
}
.splitword-char.space {
  color: var(--p-text-muted-color);
  font-weight: 400;
}
.splitword-gap {
  position: relative;
  width: 0.9rem;
  margin: 0 -0.2rem;
  padding: 0;
  border: none;
  background: none;
  cursor: col-resize;
  z-index: 1;
  .splitword-gap-line {
    position: absolute;
    left: 50%;
    top: 8%;
    bottom: 8%;
    width: 2px;
    transform: translateX(-50%) scaleY(0.35);
    border-radius: 2px;
    background: var(--p-content-border-color);
    opacity: 0;
    transition:
      transform 0.15s,
      opacity 0.15s,
      background 0.15s;
  }
  &:hover:not(:disabled) .splitword-gap-line,
  &:focus-visible .splitword-gap-line {
    opacity: 1;
    transform: translateX(-50%) scaleY(0.8);
    background: color-mix(in srgb, var(--p-primary-color) 55%, transparent);
  }
  &.cut .splitword-gap-line {
    opacity: 1;
    width: 3px;
    transform: translateX(-50%) scaleY(1);
    background: var(--p-primary-color);
    box-shadow: 0 0 8px color-mix(in srgb, var(--p-primary-color) 60%, transparent);
  }
  &:disabled {
    cursor: default;
  }
}
.splitword-typed {
  font-family: var(--font-monospace);
  text-align: center;
  letter-spacing: 0.04em;
}
.splitword-typed-note {
  margin-top: -0.4rem;
  text-align: center;
  color: var(--p-text-muted-color);
  &.bad {
    color: var(--p-red-400);
  }
}
.splitword-quick {
  display: flex;
  gap: 0.4rem;
  justify-content: center;
  flex-wrap: wrap;
}
.splitword-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  justify-content: center;
}
.splitword-piece {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  padding: 0.3rem 0.6rem;
  border-radius: 8px;
  background: color-mix(in srgb, var(--p-primary-color) 12%, var(--p-content-background));
  border: 1px solid color-mix(in srgb, var(--p-primary-color) 35%, var(--p-content-border-color));
  animation: fade 0.15s;
  small {
    font-size: 0.7rem;
    color: var(--p-text-muted-color);
    font-variant-numeric: tabular-nums;
  }
}
</style>
