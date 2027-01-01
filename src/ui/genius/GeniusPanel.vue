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
        <template v-if="pref.geniusCompare">
          <div v-for="x in extrasAfter.get(-1) ?? []" :key="x.id" class="g-line g-extra">
            <span v-tooltip.left="tt.extraTip()" class="g-extra-text" @click="jumpToId(x.id)">{{
              x.text
            }}</span>
            <span class="g-actions">
              <button v-tooltip.left="tt.removeLine()" @click="removeExtra(x.id)">
                <i class="mdi mdi-delete-outline" />
              </button>
            </span>
          </div>
        </template>
        <template v-for="(item, i) in items" :key="i">
          <div v-if="item.kind === 'section'" class="g-section">{{ item.text }}</div>
          <div v-else-if="item.kind === 'blank'" class="g-gap" />
          <template v-else>
            <div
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
                  <template v-if="w.kind === 'same'">{{ w.text }}</template
                  ><button
                    v-else
                    class="g-word"
                    :class="`w-${w.kind}`"
                    v-tooltip.top="wordTip(w.kind)"
                    @click.stop="applyWord(item, w.gap)"
                  >
                    {{ w.text }}</button
                  >{{ ' ' }}
                </template>
                <span class="g-actions" @click.stop>
                  <button
                    v-if="compared.get(item.index)?.gapCount"
                    v-tooltip.left="tt.useLine()"
                    @click="applyLine(item)"
                  >
                    <i class="mdi mdi-check-all" />
                  </button>
                  <template v-if="compared.get(item.index)?.status === 'missing'">
                    <button
                      v-if="movable.get(item.index)"
                      v-tooltip.left="tt.moveHere()"
                      @click="moveHere(item.index)"
                    >
                      <i class="mdi mdi-swap-vertical" />
                    </button>
                    <button v-tooltip.left="tt.addLine()" @click="addHere(item)">
                      <i class="mdi mdi-plus" />
                    </button>
                  </template>
                </span>
              </template>
              <template v-else>{{ item.text }}</template>
            </div>
            <template v-if="pref.geniusCompare">
              <div
                v-for="x in extrasAfter.get(item.index) ?? []"
                :key="x.id"
                class="g-line g-extra"
              >
                <span v-tooltip.left="tt.extraTip()" class="g-extra-text" @click="jumpToId(x.id)">{{
                  x.text
                }}</span>
                <span class="g-actions">
                  <button v-tooltip.left="tt.removeLine()" @click="removeExtra(x.id)">
                    <i class="mdi mdi-delete-outline" />
                  </button>
                </span>
              </div>
            </template>
          </template>
        </template>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { useLocalStorage, watchDebounced } from '@vueuse/core'
import { computed, onMounted, ref, shallowRef } from 'vue'

import {
  applyGeniusGap,
  applyGeniusLine,
  insertGeniusLine,
  moveLine,
  removeLines,
} from '@core/genius/apply'
import { type GeniusSong, fetchGeniusLyrics, searchGeniusSongs } from '@core/genius/client'
import {
  type GeniusItem,
  type WordMark,
  compareWithEditor,
  normalizeWord,
  parseGeniusLyrics,
  tokenize,
} from '@core/genius/compare'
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
  if (ids?.length) jumpToId(ids[0]!)
}
function jumpToId(id: string) {
  const lineIndex = coreStore.lyricLines.findIndex((l) => l.id === id)
  const line = coreStore.lyricLines[lineIndex]
  if (!line) return
  runtimeStore.selectLine(line)
  staticStore.editorHook?.scrollTo(lineIndex, { align: 'center' })
}
//#endregion

//#region Fixing the editor from Genius
type Lyric = Extract<GeniusItem, { kind: 'lyric' }>

/** Editor lines no Genius line matched, placed after the Genius line they follow (-1: first) */
const extrasAfter = computed(() => {
  const at = new Map<string, number>()
  editorText.value.forEach((l, k) => at.set(l.id, k))
  const matched = new Set<string>()
  // For each editor line, the Genius line matched just before it
  const anchors: [number, number][] = []
  for (const [index, c] of compared.value) {
    c.editorIds.forEach((id) => matched.add(id))
    if (c.editorIds.length) anchors.push([Math.max(...c.editorIds.map((id) => at.get(id)!)), index])
  }
  anchors.sort((a, b) => a[0] - b[0])
  const out = new Map<number, { id: string; text: string }[]>()
  editorText.value.forEach((l, k) => {
    if (matched.has(l.id) || !l.text.trim()) return
    const after = anchors.filter(([e]) => e < k).at(-1)?.[1] ?? -1
    out.set(after, [...(out.get(after) ?? []), { id: l.id, text: l.text.trim() }])
  })
  return out
})

/** Where a missing Genius line belongs in the editor: after the line matched before it */
function insertIndexFor(index: number) {
  const lines = coreStore.lyricLines
  const pos = (id: string) => lines.findIndex((l) => l.id === id)
  let before = -1
  let after = Infinity
  for (const [i, c] of compared.value) {
    if (!c.editorIds.length) continue
    if (i < index) before = Math.max(before, ...c.editorIds.map(pos))
    else if (i > index) after = Math.min(after, ...c.editorIds.map(pos))
  }
  if (before >= 0) {
    while (lines[before + 1]?.background) before++
    return before + 1
  }
  return Number.isFinite(after) ? after : lines.length
}

const words = (s: string) => tokenize(s).map((t) => normalizeWord(t.text))
function similar(a: string[], b: string[]) {
  if (!a.length || !b.length) return 0
  const set = new Set(b)
  const shared = a.filter((w) => set.has(w)).length
  return (2 * shared) / (a.length + b.length)
}
/** For a missing Genius line, an editor line in the wrong place that reads the same */
const movable = computed(() => {
  const extras = [...extrasAfter.value.values()].flat()
  const out = new Map<number, string>()
  for (const item of items.value) {
    if (item.kind !== 'lyric' || compared.value.get(item.index)?.status !== 'missing') continue
    const g = words(item.text)
    const best = extras
      .map((x) => ({ id: x.id, score: similar(g, words(x.text)) }))
      .sort((a, b) => b.score - a.score)[0]
    if (best && best.score >= 0.7) out.set(item.index, best.id)
  }
  return out
})

/** Redo the comparison at once, so a second click works on the editor as it now is */
const refresh = () => (editorText.value = readEditor())

function wordTip(kind: WordMark['kind']) {
  if (kind === 'add') return tt.wordAddTip()
  if (kind === 'remove') return tt.wordRemoveTip()
  return tt.wordPunctTip()
}
function applyWord(item: Lyric, gap: number | undefined) {
  const c = compared.value.get(item.index)
  if (gap === undefined || !c) return
  if (c.status === 'missing') return addHere(item)
  applyGeniusGap(item.text, c.editorIds, gap)
  refresh()
}
function applyLine(item: Lyric) {
  const c = compared.value.get(item.index)
  if (!c?.editorIds.length) return
  applyGeniusLine(item.text, c.editorIds)
  refresh()
}
function addHere(item: Lyric) {
  const index = insertIndexFor(item.index)
  const line = insertGeniusLine(item.text, index)
  refresh()
  jumpToId(line.id)
}
function moveHere(index: number) {
  const id = movable.value.get(index)
  if (!id) return
  moveLine(id, insertIndexFor(index))
  refresh()
  jumpToId(id)
}
function removeExtra(id: string) {
  removeLines(id)
  refresh()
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
  position: relative;
  // Room for the row's buttons, so they never cover the words
  &:has(.g-actions) {
    padding-right: 3.6rem;
  }
  &:hover .g-actions,
  &:focus-within .g-actions {
    opacity: 1;
  }
}
// A word that differs: click it to make the editor match
.g-word {
  font: inherit;
  color: inherit;
  border: none;
  padding: 0 0.15em;
  margin: 0;
  border-radius: 3px;
  cursor: pointer;
  transition:
    background-color 0.15s,
    box-shadow 0.15s;
  &.w-add {
    background: color-mix(in srgb, var(--g-differ) 30%, transparent);
  }
  &.w-remove {
    background: color-mix(in srgb, var(--g-missing) 18%, transparent);
    text-decoration: line-through;
    color: var(--p-text-muted-color);
  }
  &.w-punct {
    background: none;
    text-decoration: underline dotted var(--g-differ) 2px;
    text-underline-offset: 3px;
  }
  &:hover,
  &:focus-visible {
    box-shadow: 0 0 0 1.5px var(--p-primary-color);
    outline: none;
  }
}
// Buttons that show on a line while the pointer is over it
.g-actions {
  position: absolute;
  right: 0.2rem;
  // Centred with top/bottom, not a half-height transform, which can land on half a pixel
  // and blur the icons
  top: 0;
  bottom: 0;
  align-items: center;
  display: flex;
  gap: 0.15rem;
  opacity: 0;
  transition: opacity 0.15s;
  font-style: normal;
  button {
    width: 1.6rem;
    height: 1.6rem;
    padding: 0;
    display: grid;
    place-items: center;
    font-size: 1rem;
    line-height: 1;
    .mdi {
      display: block;
      line-height: 1;
    }
    .mdi::before {
      display: block;
      line-height: 1;
    }
    border: 1px solid var(--p-content-border-color);
    border-radius: 6px;
    background: var(--p-content-background);
    color: var(--p-text-color);
    cursor: pointer;
    &:hover {
      background: var(--p-primary-color);
      border-color: var(--p-primary-color);
      color: var(--p-primary-contrast-color);
    }
  }
}
// An editor line Genius doesn't have
.g-line.g-extra {
  border-left-color: color-mix(in srgb, var(--g-missing) 55%, transparent);
  border-left-style: dashed;
  color: var(--p-text-muted-color);
  .g-extra-text {
    text-decoration: line-through;
    cursor: pointer;
  }
}
</style>
