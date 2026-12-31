<template>
  <Dialog v-model:visible="visible" :header="tt.header()" class="translate-dialog" modal>
    <div class="tr-row tr-langs">
      <label class="tr-field">
        <span>{{ tt.from() }}</span>
        <Select
          v-model="choice.from"
          :options="fromOptions"
          option-label="name"
          option-value="code"
          :disabled="running"
          filter
          size="small"
          fluid
        />
      </label>
      <Button
        class="tr-swap"
        icon="mdi mdi-swap-horizontal"
        severity="secondary"
        text
        rounded
        :disabled="running || choice.from === 'auto'"
        :aria-label="tt.swap()"
        v-tooltip.top="tt.swap()"
        @click="swap"
      />
      <label class="tr-field">
        <span>{{ tt.to() }}</span>
        <Select
          v-model="choice.to"
          :options="LANGUAGES"
          option-label="name"
          option-value="code"
          :disabled="running"
          filter
          size="small"
          fluid
        />
      </label>
    </div>

    <div class="tr-row">
      <label class="tr-field tr-grow">
        <span>{{ tt.provider() }}</span>
        <Select
          v-model="choice.provider"
          :options="PROVIDERS"
          option-label="name"
          option-value="id"
          :disabled="running"
          size="small"
          fluid
        >
          <template #option="{ option }">
            <div class="tr-provider">
              <span>{{ option.name }}</span>
              <Tag
                :value="
                  option.key === 'none'
                    ? tt.free()
                    : option.ai
                      ? tt.aiTag()
                      : option.key === 'optional'
                        ? tt.keyOptional()
                        : tt.keyNeeded()
                "
                :severity="option.key === 'none' ? 'success' : option.ai ? 'info' : 'secondary'"
              />
            </div>
          </template>
        </Select>
      </label>
      <label class="tr-field">
        <span>{{ tt.lines() }}</span>
        <SelectButton
          v-model="choice.scope"
          :options="scopeOptions"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          :disabled="running"
          size="small"
        />
      </label>
    </div>

    <div v-if="provider.key !== 'none' || provider.option" class="tr-row">
      <label v-if="provider.key !== 'none'" class="tr-field tr-grow">
        <span>
          {{ provider.key === 'optional' ? tt.keyLabelOptional() : tt.keyLabel() }}
          <a v-if="provider.keyUrl" :href="provider.keyUrl" target="_blank" rel="noopener">
            {{ tt.getKey() }}
          </a>
        </span>
        <Password
          v-model.trim="key"
          :feedback="false"
          toggle-mask
          :disabled="running"
          :placeholder="tt.keyPlaceholder()"
          :invalid="provider.key === 'required' && !key"
          input-class="tr-key"
          size="small"
          fluid
        />
      </label>
      <label
        v-if="provider.option"
        class="tr-field"
        :class="{ 'tr-grow': provider.key === 'none' }"
      >
        <span>{{ tt.options[provider.option.label]() }}</span>
        <Select
          v-if="provider.option.choices"
          v-model="option"
          :options="provider.option.choices"
          :disabled="running"
          editable
          size="small"
          fluid
        />
        <InputText
          v-else
          v-model.trim="option"
          :placeholder="provider.option.default"
          :disabled="running"
          size="small"
          fluid
        />
      </label>
    </div>

    <div class="tr-note">
      <i class="mdi mdi-shield-key-outline" />
      <span>{{ privacyNote }}</span>
    </div>

    <div class="tr-actions">
      <span class="tr-count">{{ tt.lineCount(targetLines.length) }}</span>
      <Button
        v-if="running"
        :label="tt.stop()"
        icon="mdi mdi-stop"
        severity="secondary"
        size="small"
        @click="stop"
      />
      <Button
        v-else
        :label="results.length ? tt.again() : tt.translate()"
        icon="mdi mdi-translate"
        size="small"
        :disabled="!canRun"
        @click="run"
      />
    </div>

    <ProgressBar
      v-if="running"
      :value="progress.total ? Math.round((progress.done / progress.total) * 100) : 0"
      :mode="provider.ai && progress.done === 0 ? 'indeterminate' : 'determinate'"
      class="tr-progress"
    />
    <Message v-if="error" severity="error" size="small" :closable="false">{{ error }}</Message>

    <template v-if="results.length">
      <div class="tr-review-head">
        <Checkbox
          :model-value="allPicked"
          :indeterminate="somePicked && !allPicked"
          binary
          input-id="tr-all"
          @update:model-value="pickAll"
        />
        <label for="tr-all">{{ tt.review(pickedCount, results.length) }}</label>
        <span class="tr-spacer" />
        <span v-if="replacing" class="tr-warn">
          <i class="mdi mdi-alert-outline" />{{ tt.replaces(replacing) }}
        </span>
      </div>
      <div class="tr-review">
        <div
          v-for="(r, i) in results"
          :key="r.line.id"
          class="tr-item"
          :class="{ off: !r.picked, same: r.text === r.line.translation }"
        >
          <Checkbox v-model="r.picked" binary :input-id="`tr-${i}`" />
          <label :for="`tr-${i}`" class="tr-source">
            <span>{{ r.source }}</span>
            <small v-if="r.line.translation && r.line.translation !== r.text">
              {{ tt.now() }} {{ r.line.translation }}
            </small>
          </label>
          <InputText v-model="r.text" size="small" fluid @input="r.picked = true" />
        </div>
      </div>
      <div class="tr-actions">
        <span class="tr-spacer" />
        <Button
          :label="tt.discard()"
          severity="secondary"
          text
          size="small"
          @click="results = []"
        />
        <Button
          :label="tt.apply(pickedCount)"
          icon="mdi mdi-check"
          size="small"
          :disabled="!pickedCount"
          @click="apply"
        />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, reactive, ref, shallowRef, watch } from 'vue'

import { LANGUAGES, languageByCode } from '@core/translate/languages'
import { PROVIDERS, TranslateError, providerById } from '@core/translate/providers'
import { translateLines } from '@core/translate/run'
import { translateChoice, translateKeys, translateOptions } from '@core/translate/settings'
import type { LyricLine } from '@core/types'

import { useCoreStore, useRuntimeStore } from '@states/stores'

import {
  Button,
  Checkbox,
  Dialog,
  InputText,
  Message,
  Password,
  ProgressBar,
  Select,
  SelectButton,
  Tag,
  useToast,
} from 'primevue'

const tt = t.translate
const [visible] = defineModel<boolean>({ required: true })
const coreStore = useCoreStore()
const runtimeStore = useRuntimeStore()
const toast = useToast()

const choice = translateChoice.value
// Older saved choices may name a provider or language that no longer exists
if (!PROVIDERS.some((p) => p.id === choice.provider)) choice.provider = 'google'
if (!languageByCode(choice.to)) choice.to = 'en'

const provider = computed(() => providerById(choice.provider))
const key = computed({
  get: () => translateKeys.value[choice.provider] ?? '',
  set: (v) => (translateKeys.value = { ...translateKeys.value, [choice.provider]: v }),
})
const option = computed({
  get: () => translateOptions.value[choice.provider] ?? provider.value.option?.default ?? '',
  set: (v) => (translateOptions.value = { ...translateOptions.value, [choice.provider]: v }),
})

const fromOptions = [{ code: 'auto', name: tt.detect() }, ...LANGUAGES]
const scopeOptions = [
  { value: 'all', label: tt.scope.all() },
  { value: 'selected', label: tt.scope.selected() },
  { value: 'empty', label: tt.scope.empty() },
]
function swap() {
  ;[choice.from, choice.to] = [choice.to, choice.from]
}

const sameText = (a: string, b: string) =>
  a.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, '') ===
  b.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const lineText = (line: LyricLine) =>
  line.syllables
    .map((s) => s.text)
    .join('')
    .trim()
const targetLines = computed(() => {
  const lines = coreStore.lyricLines.filter((l) => lineText(l))
  if (choice.scope === 'selected') return lines.filter((l) => runtimeStore.selectedLines.has(l))
  if (choice.scope === 'empty') return lines.filter((l) => !l.translation.trim())
  return lines
})

const privacyNote = computed(() => {
  const p = provider.value
  if (p.id === 'google') return tt.privacy.google()
  if (p.id === 'deepl') return tt.privacy.deepl()
  if (p.id === 'libre') return tt.privacy.libre()
  return tt.privacy.direct(p.name)
})

const running = ref(false)
const error = ref('')
const progress = reactive({ done: 0, total: 0 })
interface Result {
  line: LyricLine
  source: string
  text: string
  picked: boolean
}
const results = ref<Result[]>([])
const abort = shallowRef<AbortController>()

const canRun = computed(
  () =>
    targetLines.value.length > 0 &&
    choice.from !== choice.to &&
    (provider.value.key !== 'required' || !!key.value),
)

async function run() {
  error.value = ''
  results.value = []
  running.value = true
  const lines = [...targetLines.value]
  abort.value = new AbortController()
  try {
    const out = await translateLines(
      provider.value,
      lines.map(lineText),
      {
        from: choice.from,
        to: choice.to,
        key: key.value,
        option: option.value,
        song: {
          title: coreStore.metadata.musicName?.[0] ?? '',
          artist: coreStore.metadata.artists?.[0] ?? '',
        },
        signal: abort.value.signal,
      },
      (p) => Object.assign(progress, p),
    )
    results.value = lines.map((line, i) => ({
      line,
      source: lineText(line),
      text: out[i] ?? '',
      // Lines that already have a translation, or came back unchanged, stay as they are unless picked
      picked: !!out[i] && !line.translation.trim() && !sameText(out[i]!, lineText(line)),
    }))
    if (results.value.every((r) => !r.picked) && results.value.some((r) => r.text))
      results.value.forEach((r) => (r.picked = !!r.text && r.text !== r.line.translation))
  } catch (e) {
    if ((e as Error).name === 'AbortError') return
    error.value =
      e instanceof TranslateError
        ? e.message
        : e instanceof TypeError
          ? tt.networkError(provider.value.name)
          : String((e as Error).message ?? e)
  } finally {
    running.value = false
  }
}
function stop() {
  abort.value?.abort()
}

const pickedCount = computed(() => results.value.filter((r) => r.picked).length)
const allPicked = computed(() => pickedCount.value === results.value.length)
const somePicked = computed(() => pickedCount.value > 0)
function pickAll(on: boolean) {
  results.value.forEach((r) => (r.picked = on && !!r.text))
}
const replacing = computed(
  () =>
    results.value.filter(
      (r) => r.picked && r.line.translation.trim() && r.line.translation !== r.text,
    ).length,
)

function apply() {
  let n = 0
  for (const r of results.value) {
    if (!r.picked) continue
    r.line.translation = r.text
    n++
  }
  results.value = []
  // Closed, so the editor's shortcuts (Ctrl+Z among them) work straight away
  visible.value = false
  toast.add({ severity: 'success', summary: tt.applied(n), life: 4000 })
}

watch(visible, (v) => {
  if (v) {
    // A fresh start each time: the lyrics may have changed since
    results.value = []
    error.value = ''
  } else stop()
})
</script>

<style lang="scss">
.translate-dialog {
  width: 44rem;
  max-width: calc(100vw - 2rem);
  .p-dialog-content {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
}
.tr-row {
  display: flex;
  gap: 0.75rem;
  align-items: flex-end;
  flex-wrap: wrap;
}
.tr-langs .tr-field {
  flex: 1;
}
.tr-swap {
  flex: none;
}
.tr-field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  min-width: 10rem;
  > span {
    font-size: 0.8rem;
    color: var(--p-text-muted-color);
    display: flex;
    gap: 0.5rem;
    a {
      color: var(--p-primary-color);
    }
  }
}
.tr-grow {
  flex: 1;
}
.tr-provider {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  width: 100%;
}
.tr-note {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
  i {
    font-size: 1rem;
    line-height: 1.1;
  }
}
.tr-actions,
.tr-review-head {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.tr-count {
  margin-right: auto;
  font-size: 0.85rem;
  color: var(--p-text-muted-color);
}
.tr-spacer {
  flex: 1;
}
.tr-progress {
  height: 0.35rem;
}
.tr-warn {
  font-size: 0.8rem;
  color: var(--p-orange-400);
  display: flex;
  gap: 0.25rem;
  align-items: center;
}
.tr-review {
  display: flex;
  flex-direction: column;
  max-height: 22rem;
  overflow-y: auto;
  border: 1px solid var(--p-content-border-color);
  border-radius: 8px;
}
.tr-item {
  display: grid;
  grid-template-columns: auto 1fr 1fr;
  gap: 0.6rem;
  align-items: center;
  padding: 0.4rem 0.6rem;
  & + & {
    border-top: 1px solid var(--p-content-border-color);
  }
  &.off .tr-source {
    opacity: 0.55;
  }
}
.tr-source {
  display: flex;
  flex-direction: column;
  font-size: 0.9rem;
  min-width: 0;
  small {
    color: var(--p-text-muted-color);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
