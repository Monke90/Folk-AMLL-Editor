<template>
  <aside class="genius-panel" :aria-label="tt.title()">
    <div class="genius-head">
      <span class="genius-brand"><i class="mdi mdi-music-note-outline" /> {{ tt.title() }}</span>
      <Button
        v-if="song"
        icon="mdi mdi-magnify"
        size="small"
        text
        severity="secondary"
        :aria-label="tt.changeSong()"
        v-tooltip.bottom="tt.changeSong()"
        @click="song = null"
      />
      <Button
        icon="pi pi-times"
        size="small"
        text
        severity="secondary"
        :aria-label="tt.close()"
        v-tooltip.left="tt.close()"
        @click="pref.geniusPanel = false"
      />
    </div>

    <!-- Search -->
    <div v-if="!song" class="genius-body genius-search">
      <form class="genius-query" @submit.prevent="search">
        <InputText v-model="query" size="small" :placeholder="tt.searchPlaceholder()" fluid />
        <Button type="submit" icon="mdi mdi-magnify" size="small" :loading="searching" />
      </form>
      <div class="genius-token">
        <template v-if="geniusAccessToken">
          <i class="mdi mdi-key-outline" /> {{ tt.usingToken() }}
          <button class="genius-link" @click="geniusAccessToken = ''">
            {{ tt.forgetToken() }}
          </button>
        </template>
        <template v-else-if="showTokenBox">
          <InputText
            v-model.trim="tokenDraft"
            size="small"
            :placeholder="tt.tokenPlaceholder()"
            fluid
            @keydown.enter="saveToken"
          />
          <Button :label="tt.saveToken()" size="small" @click="saveToken" />
          <a :href="GENIUS_TOKEN_GUIDE_URL" target="_blank" rel="noopener noreferrer">{{
            tt.tokenGuide()
          }}</a>
        </template>
        <button v-else class="genius-link" @click="showTokenBox = true">
          {{ tt.addToken() }}
        </button>
      </div>
      <p v-if="error" class="genius-error">
        <i class="mdi mdi-alert-circle-outline" /> {{ error }}
      </p>
      <ul v-if="results.length" class="genius-results">
        <li v-for="r in results" :key="r.id">
          <button @click="pick(r)">
            <img v-if="r.cover" :src="r.cover" alt="" crossorigin="anonymous" @error="hideImg" />
            <span v-else class="genius-nocover"><i class="mdi mdi-music" /></span>
            <span class="genius-result-text">
              <b>{{ r.title }}</b>
              <small>{{ r.artist }}</small>
            </span>
          </button>
        </li>
      </ul>
      <p v-else-if="searched && !searching && !error" class="genius-empty">{{ tt.noResults() }}</p>
    </div>

    <!-- Lyrics -->
    <div v-else class="genius-body">
      <div class="genius-song">
        <div class="genius-song-text">
          <b>{{ song.title }}</b>
          <small>{{ song.artist }}</small>
        </div>
        <a
          :href="song.url || `https://genius.com/songs/${song.id}`"
          target="_blank"
          rel="noopener noreferrer"
          class="genius-open"
          v-tooltip.left="tt.openOnGenius()"
          :aria-label="tt.openOnGenius()"
          ><i class="mdi mdi-open-in-new"
        /></a>
      </div>
      <div class="genius-summary">
        <span class="s-match">{{ tt.matchCount({ n: counts.match }) }}</span>
        <span class="s-differ">{{ tt.differCount({ n: counts.differ }) }}</span>
        <span class="s-missing">{{ tt.missingCount({ n: counts.missing }) }}</span>
        <label class="genius-compare-toggle">
          <ToggleSwitch v-model="pref.geniusCompare" />
          {{ tt.compare() }}
        </label>
      </div>
      <p v-if="loadingLyrics" class="genius-empty">
        <i class="pi pi-spin pi-spinner" /> {{ tt.loading() }}
      </p>
      <p v-else-if="error" class="genius-error">
        <i class="mdi mdi-alert-circle-outline" /> {{ error }}
        <button class="genius-link" @click="loadLyrics(song)">{{ tt.retry() }}</button>
      </p>
      <div v-else class="genius-lyrics" :class="{ plain: !pref.geniusCompare }">
        <template v-for="(item, i) in items" :key="i">
          <div v-if="item.kind === 'section'" class="g-section">{{ item.text }}</div>
          <div v-else-if="item.kind === 'blank'" class="g-gap" />
          <div
            v-else
            class="g-line"
            :class="pref.geniusCompare ? `g-${compared.get(item.index)?.status}` : ''"
            :role="compared.get(item.index)?.editorIds.length ? 'button' : undefined"
            :tabindex="compared.get(item.index)?.editorIds.length ? 0 : undefined"
            v-tooltip.left="pref.geniusCompare ? lineTip(item.index) : undefined"
            @click="jumpTo(item.index)"
            @keydown.enter="jumpTo(item.index)"
          >
            <template v-if="pref.geniusCompare">
              <template v-for="(w, k) in compared.get(item.index)?.words ?? []" :key="k">
                <mark v-if="w.changed">{{ w.text }}</mark
                ><template v-else>{{ w.text }}</template
                >{{ ' ' }}
              </template>
            </template>
            <template v-else>{{ item.text }}</template>
          </div>
        </template>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { useLocalStorage, watchDebounced } from '@vueuse/core'
import { computed, onMounted, ref, shallowRef } from 'vue'

import { type GeniusSong, fetchGeniusLyrics, searchGeniusSongs } from '@core/genius/client'
import { compareWithEditor, parseGeniusLyrics } from '@core/genius/compare'
import { GENIUS_TOKEN_GUIDE_URL } from '@core/lyricsImport/sources/genius'
import { ImportHttpError } from '@core/lyricsImport/sources/http'
import { geniusAccessToken } from '@core/lyricsImport/storage'

import { lyricsVersion } from '@states/services/lyricsVersion'
import { useCoreStore, usePrefStore, useRuntimeStore, useStaticStore } from '@states/stores'

import { Button, InputText, ToggleSwitch } from 'primevue'

const tt = t.genius
const pref = usePrefStore()
const coreStore = useCoreStore()
const runtimeStore = useRuntimeStore()
const staticStore = useStaticStore()

/** The song picked for each project, by title and artist, with its lyrics kept */
interface Picked extends GeniusSong {
  lyrics: string
}
const picks = useLocalStorage<Record<string, Picked>>('folk-genius-picks', {})
const projectKey = computed(() =>
  [coreStore.metadata.musicName?.[0], coreStore.metadata.artists?.[0]]
    .map((s) => (s ?? '').trim().toLowerCase())
    .join('|'),
)
const song = computed<Picked | null>({
  get: () => picks.value[projectKey.value] ?? null,
  set: (v) => {
    const next = { ...picks.value }
    if (v) next[projectKey.value] = v
    else delete next[projectKey.value]
    picks.value = next
  },
})

//#region Search
const defaultQuery = () =>
  [coreStore.metadata.artists?.[0], coreStore.metadata.musicName?.[0]].filter(Boolean).join(' ')
const query = ref(defaultQuery())
const results = shallowRef<GeniusSong[]>([])
const searching = ref(false)
const searched = ref(false)
const error = ref('')
const showTokenBox = ref(false)
const tokenDraft = ref('')

function describe(e: unknown) {
  if (e instanceof ImportHttpError && (e.status === 401 || e.status === 403))
    return geniusAccessToken.value ? tt.badToken() : tt.needToken()
  if (e instanceof ImportHttpError && e.status === 0) return tt.unreachable()
  return e instanceof Error ? e.message : String(e)
}

async function search() {
  error.value = ''
  searching.value = true
  try {
    results.value = await searchGeniusSongs(query.value, geniusAccessToken.value)
  } catch (e) {
    results.value = []
    error.value = describe(e)
    if (!geniusAccessToken.value) showTokenBox.value = true
  } finally {
    searching.value = false
    searched.value = true
  }
}
function saveToken() {
  if (!tokenDraft.value) return
  geniusAccessToken.value = tokenDraft.value
  tokenDraft.value = ''
  showTokenBox.value = false
  void search()
}
onMounted(() => {
  if (!song.value && query.value) void search()
})
//#endregion

//#region Lyrics
const loadingLyrics = ref(false)
async function loadLyrics(s: GeniusSong) {
  error.value = ''
  loadingLyrics.value = true
  try {
    song.value = { ...s, lyrics: await fetchGeniusLyrics(s.id) }
  } catch (e) {
    error.value = describe(e)
  } finally {
    loadingLyrics.value = false
  }
}
async function pick(s: GeniusSong) {
  song.value = { ...s, lyrics: '' }
  await loadLyrics(s)
}
function hideImg(e: Event) {
  ;(e.target as HTMLElement).style.visibility = 'hidden'
}

const items = computed(() => parseGeniusLyrics(song.value?.lyrics ?? ''))
// Comparing on every keystroke is wasteful; the editor's text is read a moment after edits stop
const editorText = shallowRef(readEditor())
function readEditor() {
  return coreStore.lyricLines.map((l) => ({
    id: l.id,
    text: l.syllables.map((s) => s.text).join(''),
    background: l.background,
  }))
}
watchDebounced(
  () => lyricsVersion.value,
  () => (editorText.value = readEditor()),
  { debounce: 250 },
)
const compared = computed(() => compareWithEditor(items.value, editorText.value))
const counts = computed(() => {
  const c = { match: 0, differ: 0, missing: 0 }
  for (const v of compared.value.values()) c[v.status]++
  return c
})

function lineTip(index: number) {
  const c = compared.value.get(index)
  if (!c) return undefined
  if (c.status === 'missing') return tt.missingTip()
  if (c.status === 'differ') return tt.differTip({ text: c.editorText })
  return undefined
}

function jumpTo(index: number) {
  const ids = compared.value.get(index)?.editorIds
  if (!ids?.length) return
  const lineIndex = coreStore.lyricLines.findIndex((l) => l.id === ids[0])
  const line = coreStore.lyricLines[lineIndex]
  if (!line) return
  runtimeStore.selectLine(line)
  staticStore.editorHook?.scrollTo(lineIndex, { align: 'center' })
}
//#endregion
</script>

<style lang="scss">
.genius-panel {
  width: 26rem;
  max-width: 34vw;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  margin: 0.5rem 0.5rem 0.5rem 0;
  border-radius: 10px;
  border: 1px solid var(--p-content-border-color);
  background: var(--p-content-background);
  overflow: hidden;
  animation: fade 0.25s;
  --g-match: var(--p-green-500);
  --g-differ: var(--p-amber-500);
  --g-missing: var(--p-red-500);
}
.genius-head {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  padding: 0.3rem 0.3rem 0.3rem 0.8rem;
  border-bottom: 1px solid var(--p-content-border-color);
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--p-text-muted-color);
}
.genius-brand {
  margin-right: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  i {
    color: var(--p-primary-color);
  }
}
.genius-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0.7rem 0.8rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.genius-query {
  display: flex;
  gap: 0.35rem;
}
.genius-token {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.78rem;
  color: var(--p-text-muted-color);
  a {
    color: var(--p-primary-color);
  }
}
.genius-link {
  all: unset;
  cursor: pointer;
  color: var(--p-primary-color);
  font-size: 0.78rem;
  &:hover {
    text-decoration: underline;
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
  }
}
.genius-error {
  margin: 0;
  font-size: 0.82rem;
  color: var(--p-red-500);
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
}
.genius-empty {
  margin: 0;
  font-size: 0.85rem;
  color: var(--p-text-muted-color);
}
.genius-results {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  button {
    all: unset;
    box-sizing: border-box;
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.35rem 0.4rem;
    border-radius: 8px;
    cursor: pointer;
    &:hover,
    &:focus-visible {
      background: var(--p-content-hover-background);
    }
  }
  img,
  .genius-nocover {
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 5px;
    object-fit: cover;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    background: var(--p-content-hover-background);
  }
}
.genius-result-text,
.genius-song-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  b,
  small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  small {
    color: var(--p-text-muted-color);
  }
}
.genius-song {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  .genius-song-text {
    flex: 1;
  }
  .genius-open {
    color: var(--p-text-muted-color);
    &:hover {
      color: var(--p-primary-color);
    }
  }
}
.genius-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.6rem;
  font-size: 0.75rem;
  span::before {
    content: '';
    display: inline-block;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    margin-right: 0.3rem;
  }
  .s-match::before {
    background: var(--g-match);
  }
  .s-differ::before {
    background: var(--g-differ);
  }
  .s-missing::before {
    background: var(--g-missing);
  }
}
.genius-compare-toggle {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
  color: var(--p-text-muted-color);
}
.genius-lyrics {
  font-size: 0.95rem;
  line-height: 1.45;
}
.g-section {
  margin: 0.2rem 0 0.15rem;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
}
.g-gap {
  height: 0.7rem;
}
.g-line {
  padding: 0.08rem 0 0.08rem 0.55rem;
  border-left: 3px solid transparent;
  border-radius: 2px;
  &[role='button'] {
    cursor: pointer;
    &:hover {
      background: var(--p-content-hover-background);
    }
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
  }
  &.g-match {
    border-left-color: color-mix(in srgb, var(--g-match) 55%, transparent);
  }
  &.g-differ {
    border-left-color: var(--g-differ);
  }
  &.g-missing {
    border-left-color: var(--g-missing);
    color: var(--p-text-muted-color);
    font-style: italic;
  }
  mark {
    background: color-mix(in srgb, var(--g-differ) 30%, transparent);
    color: inherit;
    border-radius: 3px;
    padding: 0 0.1em;
  }
}
</style>
