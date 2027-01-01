<template>
  <Dialog v-model:visible="visible" :header="tt.header()" class="getsong-dialog" modal>
    <p class="getsong-hint">
      <i class="mdi mdi-scale-balance" aria-hidden="true" />
      {{ tt.hint() }}
    </p>

    <div class="seg-group getsong-sources" role="tablist">
      <button
        v-for="s in sources"
        :key="s.value"
        type="button"
        role="tab"
        class="seg-btn"
        :aria-pressed="source === s.value"
        :aria-selected="source === s.value"
        @click="source = s.value"
      >
        <i :class="s.icon" aria-hidden="true" /> {{ s.label }}
      </button>
    </div>

    <!-- Direct link -->
    <template v-if="source === 'link'">
      <form class="getsong-search" @submit.prevent="loadLink">
        <InputText
          v-model="link"
          :placeholder="tt.linkPlaceholder()"
          :invalid="!!link && !linkOk"
          :disabled="!!busy"
          fluid
        />
        <Button
          type="submit"
          :label="tt.load()"
          icon="mdi mdi-download"
          :disabled="!linkOk || !!busy"
        />
      </form>
      <p class="getsong-note">{{ tt.linkNote() }}</p>
    </template>

    <template v-else>
      <!-- Jamendo needs a free client ID -->
      <div v-if="source === 'jamendo' && (!jamendoClientId || editingKey)" class="getsong-key">
        <p>
          {{ tt.jamendoKey() }}
          <a :href="JAMENDO_DEVPORTAL_URL" target="_blank" rel="noopener">{{
            tt.jamendoKeyLink()
          }}</a>
        </p>
        <form class="getsong-search" @submit.prevent="saveKey">
          <InputText v-model="keyDraft" :placeholder="tt.jamendoKeyPlaceholder()" fluid />
          <Button type="submit" :label="tt.save()" :disabled="!keyDraft.trim()" />
        </form>
      </div>
      <template v-else>
        <form class="getsong-search" @submit.prevent="search">
          <InputText
            v-model="query"
            :placeholder="tt.searchPlaceholder()"
            :disabled="searching"
            fluid
          />
          <Button
            type="submit"
            :label="tt.search()"
            :icon="searching ? 'pi pi-spin pi-spinner' : 'pi pi-search'"
            :disabled="!query.trim() || searching"
          />
        </form>
        <button
          v-if="source === 'jamendo'"
          type="button"
          class="getsong-link"
          @click="((editingKey = true), (keyDraft = jamendoClientId))"
        >
          {{ tt.changeKey() }}
        </button>
      </template>
    </template>

    <Message v-if="error" severity="error" size="small" :closable="false">{{ error }}</Message>

    <div v-if="busy" class="getsong-progress">
      <ProgressBar
        :value="progress * 100"
        :show-value="false"
        :mode="progress ? 'determinate' : 'indeterminate'"
      />
      <span>{{ tt.downloading({ name: busy }) }}</span>
    </div>

    <ul v-if="source !== 'link' && results.length" class="getsong-results">
      <li v-for="r in results" :key="r.id" class="getsong-item">
        <div class="getsong-row">
          <img v-if="r.cover" :src="r.cover" alt="" loading="lazy" @error="hideImg" />
          <span v-else class="getsong-cover-empty"><i class="mdi mdi-music-note" /></span>
          <div class="getsong-info">
            <div class="getsong-title">{{ r.title }}</div>
            <div class="getsong-meta">
              <span v-if="r.artist">{{ r.artist }}</span>
              <span v-if="r.duration">{{ clock(r.duration) }}</span>
              <a :href="r.licenseUrl" target="_blank" rel="noopener" class="getsong-license">{{
                r.license
              }}</a>
              <a :href="r.pageUrl" target="_blank" rel="noopener" class="getsong-page">{{
                r.source === 'archive' ? 'archive.org' : 'jamendo.com'
              }}</a>
            </div>
          </div>
          <Button
            v-if="r.source === 'archive'"
            size="small"
            severity="secondary"
            :label="opened === r.id ? tt.hideTracks() : tt.tracks()"
            :icon="tracksLoading === r.id ? 'pi pi-spin pi-spinner' : 'mdi mdi-playlist-music'"
            :disabled="!!busy"
            @click="toggleTracks(r)"
          />
          <Button
            v-else
            size="small"
            :label="tt.load()"
            icon="mdi mdi-download"
            :disabled="!!busy || !r.audioUrl"
            @click="load(r)"
          />
        </div>
        <ul v-if="opened === r.id" class="getsong-tracks">
          <li v-if="!tracks.length && tracksLoading !== r.id" class="getsong-empty">
            {{ tt.noTracks() }}
          </li>
          <li v-for="tr in tracks" :key="tr.id">
            <span class="getsong-track-title">{{ tr.title }}</span>
            <span class="getsong-meta">
              <span v-if="tr.duration">{{ clock(tr.duration) }}</span>
              <span v-if="tr.ext" class="getsong-ext">{{ tr.ext }}</span>
            </span>
            <Button
              size="small"
              text
              :label="tt.load()"
              icon="mdi mdi-download"
              :disabled="!!busy"
              @click="load(tr)"
            />
          </li>
        </ul>
      </li>
    </ul>
    <p v-else-if="searched && !searching && source !== 'link' && !error" class="getsong-empty">
      {{ tt.noResults() }}
    </p>
  </Dialog>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, ref, shallowRef, watch } from 'vue'

import { audioEngine } from '@core/audio'
import { ImportHttpError } from '@core/lyricsImport/sources/http'
import {
  type FreeSong,
  JAMENDO_DEVPORTAL_URL,
  archiveTracks,
  downloadSong,
  jamendoClientId,
  nameFromUrl,
  searchArchive,
  searchJamendo,
} from '@core/songs/free'

import { useCoreStore } from '@states/stores'

import { Button, Dialog, InputText, Message, ProgressBar, useToast } from 'primevue'

const tt = t.getSong
const visible = defineModel<boolean>({ required: true })
const coreStore = useCoreStore()
const toast = useToast()

type Source = 'archive' | 'jamendo' | 'link'
const sources: { value: Source; label: string; icon: string }[] = [
  { value: 'archive', label: 'Internet Archive', icon: 'mdi mdi-bank-outline' },
  { value: 'jamendo', label: 'Jamendo', icon: 'mdi mdi-music-circle-outline' },
  { value: 'link', label: tt.link(), icon: 'mdi mdi-link-variant' },
]
const source = ref<Source>('archive')

const defaultQuery = () =>
  [coreStore.metadata.artists?.[0], coreStore.metadata.musicName?.[0]].filter(Boolean).join(' ')
const query = ref('')
watch(visible, (v) => {
  if (v && !query.value) query.value = defaultQuery()
})

const results = shallowRef<FreeSong[]>([])
const searching = ref(false)
const searched = ref(false)
const error = ref('')
watch(source, () => {
  results.value = []
  searched.value = false
  error.value = ''
  opened.value = null
})

function describe(e: unknown) {
  if (e instanceof ImportHttpError && e.status === 401) return tt.badKey()
  if (e instanceof ImportHttpError && e.status === 0) return tt.unreachable()
  return e instanceof Error ? e.message : String(e)
}

async function search() {
  error.value = ''
  searching.value = true
  opened.value = null
  try {
    results.value =
      source.value === 'jamendo'
        ? await searchJamendo(query.value)
        : await searchArchive(query.value)
  } catch (e) {
    results.value = []
    error.value = describe(e)
  } finally {
    searching.value = false
    searched.value = true
  }
}

// Jamendo's client ID
const editingKey = ref(false)
const keyDraft = ref('')
function saveKey() {
  jamendoClientId.value = keyDraft.value.trim()
  keyDraft.value = ''
  editingKey.value = false
  if (query.value.trim()) void search()
}

// An Internet Archive item's songs
const opened = ref<string | null>(null)
const tracks = shallowRef<FreeSong[]>([])
const tracksLoading = ref<string | null>(null)
async function toggleTracks(item: FreeSong) {
  if (opened.value === item.id) return void (opened.value = null)
  opened.value = item.id
  tracks.value = []
  tracksLoading.value = item.id
  error.value = ''
  try {
    tracks.value = await archiveTracks(item)
  } catch (e) {
    error.value = describe(e)
  } finally {
    tracksLoading.value = null
  }
}

// Downloading into the player
const busy = ref('')
const progress = ref(0)
async function load(song: Pick<FreeSong, 'audioUrl' | 'title' | 'artist' | 'ext' | 'license'>) {
  error.value = ''
  busy.value = song.title
  progress.value = 0
  try {
    const file = await downloadSong(song, (p) => (progress.value = p))
    audioEngine.mount(file)
    toast.add({
      severity: 'success',
      summary: tt.loaded(),
      detail: song.license
        ? tt.loadedDetail({ name: file.name, license: song.license })
        : file.name,
      life: 4000,
    })
    visible.value = false
  } catch (e) {
    error.value = e instanceof ImportHttpError && e.status === 0 ? tt.blocked() : describe(e)
  } finally {
    busy.value = ''
  }
}

// A direct link
const link = ref('')
const linkOk = computed(() => {
  try {
    return ['https:', 'http:'].includes(new URL(link.value.trim()).protocol)
  } catch {
    return false
  }
})
function loadLink() {
  const url = link.value.trim()
  const ext = /\.([a-z0-9]{2,5})(?:$|[?#])/i.exec(new URL(url).pathname)?.[1]?.toLowerCase()
  void load({ audioUrl: url, title: nameFromUrl(url), artist: '', ext, license: '' })
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
function hideImg(e: Event) {
  ;(e.target as HTMLElement).style.visibility = 'hidden'
}
</script>

<style lang="scss">
.getsong-dialog {
  width: min(44rem, 94vw);
  .p-dialog-content {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
}
.getsong-hint {
  margin: 0;
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  font-size: 0.9rem;
  color: var(--p-text-muted-color);
  .mdi {
    color: var(--p-primary-color);
    font-size: 1.1rem;
    line-height: 1.2;
  }
}
.getsong-sources {
  align-self: flex-start;
  .seg-btn {
    display: inline-flex;
    gap: 0.35rem;
    align-items: center;
  }
}
.getsong-search {
  display: flex;
  gap: 0.5rem;
}
.getsong-note,
.getsong-key p {
  margin: 0;
  font-size: 0.85rem;
  color: var(--p-text-muted-color);
}
.getsong-key {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.getsong-link {
  align-self: flex-start;
  border: none;
  background: none;
  padding: 0;
  font: inherit;
  font-size: 0.8rem;
  color: var(--p-primary-color);
  cursor: pointer;
}
.getsong-progress {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: 0.85rem;
  color: var(--p-text-muted-color);
  .p-progressbar {
    height: 6px;
  }
}
.getsong-results {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 24rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.getsong-item {
  border: 1px solid var(--p-content-border-color);
  border-radius: 10px;
  background: var(--p-content-background);
  animation: fade 0.2s;
}
.getsong-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.6rem;
  img,
  .getsong-cover-empty {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    border-radius: 6px;
    object-fit: cover;
    background: var(--p-content-hover-background);
  }
  .getsong-cover-empty {
    display: grid;
    place-items: center;
    color: var(--p-text-muted-color);
  }
}
.getsong-info {
  flex: 1;
  min-width: 0;
}
.getsong-title {
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.getsong-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.6rem;
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
  a {
    color: inherit;
    text-decoration: underline dotted;
    &:hover {
      color: var(--p-primary-color);
    }
  }
  .getsong-license {
    color: var(--p-primary-color);
    font-weight: 600;
  }
}
.getsong-ext {
  text-transform: uppercase;
  font-family: var(--font-monospace);
}
.getsong-tracks {
  list-style: none;
  margin: 0;
  padding: 0.25rem 0.6rem 0.5rem 3.9rem;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  border-top: 1px solid var(--p-content-border-color);
  li {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }
  .getsong-track-title {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 0.9rem;
  }
}
.getsong-empty {
  margin: 0.2rem 0;
  font-size: 0.85rem;
  color: var(--p-text-muted-color);
}
</style>
