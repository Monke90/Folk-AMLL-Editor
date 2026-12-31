<template>
  <div class="meta-panel">
    <section class="meta-card">
      <div class="meta-card-head">
        <span>{{ tt.song() }}</span>
        <Button
          :label="tt.clear()"
          icon="mdi mdi-notification-clear-all"
          size="small"
          text
          severity="secondary"
          :disabled="!Object.keys(coreStore.metadata).length"
          @click="clearAll"
        />
      </div>
      <label class="meta-field">
        <span class="meta-label">{{ ta.musicName() }}</span>
        <InputText
          :model-value="first('musicName')"
          size="small"
          fluid
          :placeholder="ta.musicName()"
          @change="setFirst('musicName', ($event.target as HTMLInputElement).value)"
        />
      </label>
      <div class="meta-field">
        <span class="meta-label">{{ ta.artists() }}</span>
        <MultiInputText
          :model-value="values('artists')"
          @update:model-value="set('artists', $event)"
        />
      </div>
      <label class="meta-field">
        <span class="meta-label">{{ ta.album() }}</span>
        <InputText
          :model-value="first('album')"
          size="small"
          fluid
          :placeholder="ta.album()"
          @change="setFirst('album', ($event.target as HTMLInputElement).value)"
        />
      </label>
    </section>

    <section class="meta-card">
      <div class="meta-card-head">
        <span>{{ ta.songwriters() }}</span>
        <Button
          :label="tt.fetchSongwriters()"
          icon="mdi mdi-account-search-outline"
          size="small"
          text
          @click="runtimeStore.dialogShown.fetchSongwriters = true"
        />
      </div>
      <MultiInputText
        :model-value="values('songwriters')"
        @update:model-value="set('songwriters', $event)"
      />
      <p class="meta-hint">{{ tt.chipsHint() }}</p>
    </section>

    <section class="meta-card">
      <div class="meta-card-head">
        <span>{{ tt.ids() }}</span>
        <Button
          :label="tt.findSpotifyIds()"
          icon="mdi mdi-spotify"
          size="small"
          text
          @click="runtimeStore.dialogShown.spotMatch = true"
        />
      </div>
      <div v-for="f in shownIds" :key="f.key" class="meta-id">
        <i :class="f.icon" class="meta-id-icon" v-tooltip.left="f.label" />
        <div class="meta-id-main">
          <span class="meta-label">{{ f.label }}</span>
          <MultiInputText :model-value="values(f.key)" @update:model-value="set(f.key, $event)" />
          <span v-if="badValues(f).length" class="meta-bad">
            <i class="mdi mdi-alert-circle-outline" />
            {{ badValues(f).join(', ') }}: {{ f.hint }}
          </span>
        </div>
        <Button
          v-if="f.url"
          icon="mdi mdi-open-in-new"
          size="small"
          text
          severity="secondary"
          :disabled="!values(f.key)[0]"
          :aria-label="tt.openLink()"
          v-tooltip.left="tt.openLink()"
          @click="open(f.url!(values(f.key)[0]!))"
        />
      </div>
      <div v-if="hiddenIds.length" class="meta-id-add">
        <button v-for="f in hiddenIds" :key="f.key" @click="addedIds.add(f.key)">
          <i class="mdi mdi-plus" /><i :class="f.icon" /> {{ f.label }}
        </button>
      </div>
    </section>

    <section class="meta-card">
      <div class="meta-card-head">
        <span>{{ tt.otherFields() }}</span>
        <span class="meta-muted">{{ otherKeys.length || '' }}</span>
      </div>
      <p v-if="!otherKeys.length" class="meta-hint">{{ tt.otherEmpty() }}</p>
      <div v-for="key in otherKeys" :key="key" class="meta-other">
        <div class="meta-other-key">
          <InputText
            :model-value="key"
            size="small"
            fluid
            :invalid="!key.trim()"
            :aria-label="tt.keyPlaceholder()"
            @change="renameKey(key, ($event.target as HTMLInputElement).value)"
          />
          <span v-if="knownLabels.get(key)" class="meta-muted">{{ knownLabels.get(key) }}</span>
        </div>
        <MultiInputText :model-value="values(key)" @update:model-value="set(key, $event, true)" />
        <Button
          icon="mdi mdi-trash-can-outline"
          size="small"
          text
          severity="danger"
          :aria-label="tt.removeField()"
          @click="removeKey(key)"
        />
      </div>
      <div class="meta-add">
        <AutoComplete
          v-model="newKey"
          :suggestions="keySuggestions"
          :placeholder="tt.newFieldPlaceholder()"
          size="small"
          fluid
          dropdown
          @complete="searchKeys"
          @keydown.enter="addKey"
        >
          <template #option="{ option }">
            <div class="meta-key-option">
              <span>{{ option }}</span>
              <small>{{ knownLabels.get(option) }}</small>
            </div>
          </template>
        </AutoComplete>
        <Button
          :label="tt.addField()"
          icon="mdi mdi-plus"
          size="small"
          severity="secondary"
          :disabled="!newKey.trim() || newKey.trim() in coreStore.metadata"
          @click="addKey"
        />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, reactive, ref, shallowRef } from 'vue'

import { useCoreStore, useRuntimeStore } from '@states/stores'

import MultiInputText from '@ui/components/MultiInputText.vue'
import { AutoComplete, Button, InputText } from 'primevue'

import { type IdField, idFields, mainFieldKeys } from './fields'
import { amllMetaTemplate, lrcMetaTemplate } from './templates'

const tt = t.sidebar.metadata
const ta = tt.templates.amll
const coreStore = useCoreStore()
const runtimeStore = useRuntimeStore()

const values = (key: string) => coreStore.metadata[key] ?? []
const first = (key: string) => values(key)[0] ?? ''
/** Writes a field; an emptied field is removed unless it was added by hand */
function set(key: string, list: string[], keepEmpty = false) {
  const clean = list.map((v) => v.trim()).filter(Boolean)
  const next = { ...coreStore.metadata }
  if (clean.length || keepEmpty) next[key] = clean
  else delete next[key]
  coreStore.metadata = next
}
const setFirst = (key: string, value: string) => set(key, [value, ...values(key).slice(1)])

// Only IDs with a value are listed; the others are one click away
const addedIds = reactive(new Set<string>())
const shownIds = computed(() => idFields.filter((f) => values(f.key).length || addedIds.has(f.key)))
const hiddenIds = computed(() => idFields.filter((f) => !shownIds.value.includes(f)))

const badValues = (f: IdField) => (f.check ? values(f.key).filter((v) => !f.check!(v)) : [])
const open = (url: string) => window.open(url, '_blank', 'noopener')

const otherKeys = computed(() =>
  Object.keys(coreStore.metadata).filter((k) => !mainFieldKeys.has(k)),
)
const knownLabels = new Map<string, string>(
  [...lrcMetaTemplate.fields, ...amllMetaTemplate.fields].map((f) => [f.key, f.label]),
)
const newKey = ref('')
const keySuggestions = shallowRef<string[]>([])
function searchKeys({ query }: { query: string }) {
  const q = query.trim().toLowerCase()
  const free = [...knownLabels.keys()].filter(
    (k) => !mainFieldKeys.has(k) && !(k in coreStore.metadata),
  )
  keySuggestions.value = q ? free.filter((k) => k.toLowerCase().startsWith(q)) : free
}
function addKey() {
  const key = newKey.value.trim()
  if (!key || key in coreStore.metadata) return
  set(key, [], true)
  newKey.value = ''
}
function renameKey(from: string, to: string) {
  to = to.trim()
  if (!to || to === from || to in coreStore.metadata) return
  // Keep the order of the fields
  coreStore.metadata = Object.fromEntries(
    Object.entries(coreStore.metadata).map(([k, v]) => [k === from ? to : k, v]),
  )
}
function removeKey(key: string) {
  const next = { ...coreStore.metadata }
  delete next[key]
  coreStore.metadata = next
}
function clearAll() {
  coreStore.metadata = {}
}
</script>

<style lang="scss">
.meta-panel {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.meta-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.65rem 0.75rem;
  border-radius: 10px;
  border: 1px solid var(--p-content-border-color);
  background: color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
}
.meta-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  min-height: 1.8rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
  .p-button {
    letter-spacing: 0;
    text-transform: none;
  }
}
.meta-field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.meta-label {
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
}
.meta-hint {
  margin: 0;
  font-size: 0.75rem;
  line-height: 1.4;
  color: var(--p-text-muted-color);
}
.meta-muted {
  font-size: 0.75rem;
  color: var(--p-text-muted-color);
}
.meta-id {
  display: grid;
  grid-template-columns: 1.5rem 1fr auto;
  align-items: start;
  gap: 0.4rem;
  & + & {
    padding-top: 0.45rem;
    border-top: 1px dashed var(--p-content-border-color);
  }
}
.meta-id-icon {
  margin-top: 0.15rem;
  font-size: 1.2rem;
  color: var(--p-text-muted-color);
}
.meta-id-main {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}
.meta-id-add {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  button {
    all: unset;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    font-size: 0.78rem;
    color: var(--p-text-muted-color);
    border: 1px dashed var(--p-content-border-color);
    cursor: pointer;
    &:hover {
      color: var(--p-primary-color);
      border-color: var(--p-primary-color);
    }
    &:focus-visible {
      outline: 2px solid var(--p-primary-color);
    }
  }
}
// Chip boxes the size of the small inputs around them
.meta-panel .r-multiinputtext {
  font-size: 0.875rem;
  padding: 0.2rem 0.3rem;
  min-height: 2rem;
  box-sizing: border-box;
  .r-multiinputtext-item {
    height: 1.45rem;
    padding: 0 0.4rem;
  }
}
.meta-bad {
  display: flex;
  gap: 0.3rem;
  font-size: 0.75rem;
  color: var(--lint-error);
}
.meta-other {
  display: grid;
  grid-template-columns: minmax(6rem, 9rem) 1fr auto;
  align-items: start;
  gap: 0.4rem;
}
.meta-other-key {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
}
.meta-add {
  display: flex;
  gap: 0.4rem;
  .p-autocomplete {
    flex: 1;
  }
}
.meta-key-option {
  display: flex;
  flex-direction: column;
  small {
    color: var(--p-text-muted-color);
  }
}
</style>
