<template>
  <Dialog
    v-model:visible="visible"
    :header="editing ? tt.editFlag() : tt.newFlag()"
    class="flag-sheet"
    modal
  >
    <div class="flag-quote">
      <span class="flag-quote-label">{{ isWriter ? tt.songwriter() : tt.flagged() }}</span>
      <InputText v-if="isWriter" v-model="writerName" size="small" fluid />
      <q v-else>{{ draft.quotedText }}</q>
    </div>

    <div class="flag-section-label">{{ tt.category() }}</div>
    <div class="flag-categories">
      <button
        v-for="c in categories"
        :key="c"
        class="flag-chip"
        :class="{ active: draft.tpl === c }"
        @click="pick(c)"
      >
        {{ c }}
      </button>
    </div>

    <div v-if="draft.tpl === 'Timing'" class="flag-timing">
      <SelectButton
        v-model="draft.where"
        :options="whereOptions"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        size="small"
      />
      <SelectButton
        v-model="draft.when"
        :options="whenOptions"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        size="small"
      />
    </div>
    <div v-if="draft.tpl === 'Suggest syllable split'" class="flag-split">
      <div class="flag-section-label">{{ tt.splitAs() }}</div>
      <InputText v-model="splitPreview" size="small" fluid class="flag-mono" />
    </div>

    <div class="flag-section-label">{{ tt.note() }}</div>
    <Textarea v-model="draft.notes" rows="3" auto-resize fluid @input="noteEdited = true" />

    <template #footer>
      <Button
        v-if="editing"
        :label="tt.removeFlag()"
        icon="pi pi-trash"
        severity="danger"
        text
        class="flag-remove"
        @click="remove"
      />
      <Button :label="tt.cancel()" severity="secondary" text @click="visible = false" />
      <Button :label="tt.saveFlag()" icon="pi pi-flag" :disabled="!canSave" @click="save" />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, reactive, ref, watch } from 'vue'

import { getWordsSplitText } from '@core/review/export'
import {
  BUILTIN_CATEGORIES,
  TIMING_WHEN_LABELS,
  TIMING_WHERE_LABELS,
  WRITER_CATEGORIES,
  getDefaultFlagNote,
} from '@core/review/templates'
import type { ReviewFlag, TimingWhen, TimingWhere } from '@core/review/types'

import { reviewService } from '@states/services/review'

import { Button, Dialog, InputText, SelectButton, Textarea } from 'primevue'

/** What the sheet is opened for: words of a line, or a songwriter */
export interface FlagTarget {
  flag?: ReviewFlag
  lineIndex: number
  startWordIndex: number
  endWordIndex: number
  writerName?: string
}

const props = defineProps<{ target: FlagTarget | null }>()
const [visible] = defineModel<boolean>({ required: true })
const tt = t.review

const isWriter = computed(() => !!props.target && props.target.lineIndex < 0)
const editing = computed(() => !!props.target?.flag)
const categories = computed(() => (isWriter.value ? WRITER_CATEGORIES : BUILTIN_CATEGORIES))
const whereOptions = (Object.keys(TIMING_WHERE_LABELS) as TimingWhere[]).map((value) => ({
  value,
  label: TIMING_WHERE_LABELS[value],
}))
const whenOptions = (Object.keys(TIMING_WHEN_LABELS) as TimingWhen[]).map((value) => ({
  value,
  label: TIMING_WHEN_LABELS[value],
}))

const draft = reactive<Omit<ReviewFlag, 'id'>>({
  lineIndex: 0,
  startWordIndex: 0,
  endWordIndex: 0,
  tpl: 'Timing',
  where: 'sync',
  when: 'early',
  notes: '',
  quotedText: '',
})
const writerName = ref('')
const splitPreview = ref('')
const noteEdited = ref(false)

function quoteFor(target: FlagTarget) {
  const line = reviewService.lines.value[target.lineIndex]
  if (!line) return ''
  const words = line.words.slice(target.startWordIndex, target.endWordIndex + 1)
  return (
    words
      .map((w) => w.word)
      .join('')
      .trim() || line.text.trim()
  )
}

watch(
  () => [visible.value, props.target] as const,
  ([v, target]) => {
    if (!v || !target) return
    const f = target.flag
    const writer = target.lineIndex < 0
    Object.assign(draft, {
      targetType: writer ? 'writer' : 'line',
      lineIndex: target.lineIndex,
      startWordIndex: target.startWordIndex,
      endWordIndex: target.endWordIndex,
      writerName: target.writerName,
      tpl: f?.tpl ?? (writer ? 'Incorrect writer' : 'Timing'),
      where: f?.where ?? 'sync',
      when: f?.when ?? 'early',
      notes: f?.notes ?? '',
      quotedText: writer ? (target.writerName ?? '') : quoteFor(target),
    })
    writerName.value = target.writerName ?? ''
    const line = reviewService.lines.value[target.lineIndex]
    splitPreview.value = line
      ? getWordsSplitText(line.words.slice(target.startWordIndex, target.endWordIndex + 1))
      : ''
    noteEdited.value = !!f?.notes
    if (!f) fillNote()
  },
  { immediate: true },
)

function fillNote() {
  if (noteEdited.value) return
  const quoted = isWriter.value ? writerName.value : draft.quotedText
  draft.notes = getDefaultFlagNote(
    draft.tpl,
    quoted,
    draft.where,
    draft.when,
    [],
    splitPreview.value,
  )
}
function pick(c: string) {
  draft.tpl = c
  noteEdited.value = false
  fillNote()
}
watch(() => [draft.where, draft.when, splitPreview.value, writerName.value], fillNote)

const canSave = computed(() => !isWriter.value || !!writerName.value.trim())
function save() {
  if (isWriter.value) {
    draft.writerName = writerName.value.trim()
    draft.quotedText = draft.writerName
  }
  reviewService.saveFlag({ ...draft, id: props.target?.flag?.id })
  visible.value = false
}
function remove() {
  if (props.target?.flag) reviewService.deleteFlag(props.target.flag.id)
  visible.value = false
}
</script>

<style lang="scss">
.flag-sheet {
  width: 30rem;
  max-width: 95vw;
}
.flag-quote {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.6rem 0.75rem;
  border-radius: 8px;
  background: color-mix(in srgb, var(--lint-error) 8%, transparent);
  border-left: 3px solid var(--lint-error);
  q {
    font-size: 1.05rem;
    font-weight: 600;
  }
}
.flag-quote-label,
.flag-section-label {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
}
.flag-section-label {
  margin: 0.9rem 0 0.4rem;
}
.flag-categories {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.flag-chip {
  all: unset;
  padding: 0.3rem 0.65rem;
  border-radius: 999px;
  font-size: 0.85rem;
  border: 1px solid var(--p-content-border-color);
  cursor: pointer;
  &:hover {
    border-color: var(--p-primary-color);
  }
  &.active {
    color: var(--p-primary-contrast-color);
    background: var(--p-primary-color);
    border-color: var(--p-primary-color);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: 2px;
  }
}
.flag-timing {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.7rem;
}
.flag-mono input,
.flag-mono {
  font-family: var(--font-monospace);
}
.flag-remove {
  margin-right: auto;
}
</style>
