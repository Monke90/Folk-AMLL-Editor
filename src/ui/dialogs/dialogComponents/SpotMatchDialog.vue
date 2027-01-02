<template>
  <Dialog v-model:visible="visible" :header="tt.header()" class="spotmatch-dialog" modal>
    <div class="spotmatch-hint">{{ tt.hint() }}</div>
    <form class="spotmatch-search" @submit.prevent="search">
      <InputText
        v-model="input"
        :placeholder="tt.placeholder()"
        :invalid="!!input && !trackId"
        :disabled="running"
        fluid
      />
      <Button
        type="submit"
        :label="running ? tt.searching() : tt.find()"
        :icon="running ? 'pi pi-spin pi-spinner' : 'pi pi-search'"
        :disabled="!trackId || running"
      />
    </form>
    <div class="spotmatch-options">
      <label class="spotmatch-option">
        <span>{{ tt.depth() }}</span>
        <Select
          v-model="preset"
          :options="presets"
          option-label="label"
          option-value="value"
          :disabled="running"
          size="small"
        />
      </label>
      <label class="spotmatch-option">
        <span>{{ tt.minMatch() }}</span>
        <Select
          v-model="minScore"
          :options="minScoreOptions"
          option-label="label"
          option-value="value"
          :disabled="running"
          size="small"
        />
      </label>
      <label class="spotmatch-option">
        <ToggleSwitch v-model="exactTitle" :disabled="running" />
        <span>{{ tt.exactTitle() }}</span>
      </label>
    </div>

    <div v-if="running" class="spotmatch-progress">
      <ProgressBar :value="progress" :show-value="false" />
      <span>{{ progressText }}</span>
    </div>
    <Message v-if="error" severity="error" size="small" :closable="false">{{ error }}</Message>

    <div v-if="source" class="spotmatch-source">
      <img
        v-if="source.cover"
        :src="source.cover"
        alt=""
        crossorigin="anonymous"
        referrerpolicy="no-referrer"
        @error="hideImage"
      />
      <div class="spotmatch-track-text">
        <div class="spotmatch-label">{{ tt.source() }}</div>
        <div class="spotmatch-title">{{ source.title }}</div>
        <div class="spotmatch-sub">
          {{ source.artists.join(', ') }}
          <template v-if="source.album"> · {{ source.album }}</template>
          · {{ formatMs(source.durationMs) }}
        </div>
      </div>
    </div>

    <template v-if="source && !running">
      <div class="spotmatch-results-head">
        <span>
          {{ tt.found(matches.length) }}
          <span v-if="matches.length" class="spotmatch-selected">
            · {{ tt.selectedOf(selected.size, matches.length) }}
          </span>
        </span>
        <button v-if="matches.length" class="spotmatch-link" @click="toggleAll">
          {{ selected.size === matches.length ? tt.selectNone() : tt.selectAll() }}
        </button>
      </div>
      <ul v-if="matches.length" class="spotmatch-results">
        <li
          v-for="m in matches"
          :key="m.trackId"
          class="spotmatch-result"
          :class="{ checked: selected.has(m.trackId) }"
          @click="toggle(m.trackId)"
        >
          <!-- The box sets the state it shows; a click on it doesn't also reach the row -->
          <span class="spotmatch-check" @click.stop>
            <Checkbox
              :model-value="selected.has(m.trackId)"
              binary
              @update:model-value="(on: boolean) => setPicked(m.trackId, on)"
            />
          </span>
          <img
            v-if="m.cover"
            :src="m.cover"
            alt=""
            crossorigin="anonymous"
            referrerpolicy="no-referrer"
            loading="lazy"
            @error="hideImage"
          />
          <span v-else class="spotmatch-nocover"><i class="pi pi-image"></i></span>
          <div class="spotmatch-track-text">
            <div class="spotmatch-title">{{ m.title }}</div>
            <div class="spotmatch-sub">{{ m.artists }} · {{ m.album }}</div>
          </div>
          <div class="spotmatch-num">
            <div>{{ formatMs(m.durationMs) }}</div>
            <div class="spotmatch-delta">{{ formatDelta(m.durationDeltaMs) }}</div>
          </div>
          <span class="spotmatch-score" :class="scoreClass(m.score)">{{
            Math.round(m.score)
          }}</span>
          <a
            :href="m.spotifyUrl"
            target="_blank"
            rel="noopener"
            class="spotmatch-open"
            :aria-label="tt.openInSpotify()"
            v-tooltip.left="tt.openInSpotify()"
            @click.stop
          >
            <i class="pi pi-external-link"></i>
          </a>
        </li>
      </ul>
    </template>

    <template #footer>
      <label
        v-if="source"
        class="spotmatch-option spotmatch-include"
        v-tooltip.top="tt.includeOriginalTip()"
      >
        <ToggleSwitch v-model="includeOriginal" />
        <span>{{ tt.includeOriginal() }}</span>
      </label>
      <Button
        :label="tt.copyIds()"
        icon="pi pi-copy"
        severity="secondary"
        :disabled="!idsToUse.length"
        @click="copyIds"
      />
      <Button
        :label="tt.addToMetadata(idsToUse.length)"
        icon="pi pi-plus"
        :disabled="!idsToUse.length"
        @click="addToMetadata"
      />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { useLocalStorage } from '@vueuse/core'
import { computed, reactive, ref, watch } from 'vue'

import {
  type SpotMatchCandidate,
  type SpotMatchPreset,
  type SpotMatchSourceTrack,
  extractSpotifyTrackId,
  findSpotMatches,
  formatSpicyLyricsIds,
} from '@core/spotmatch/engine'

import { useCoreStore } from '@states/stores'

import {
  Button,
  Checkbox,
  Dialog,
  InputText,
  Message,
  ProgressBar,
  Select,
  ToggleSwitch,
  useToast,
} from 'primevue'

const tt = t.spotMatch
const [visible] = defineModel<boolean>({ required: true })
const coreStore = useCoreStore()
const toast = useToast()

const input = ref('')
const trackId = computed(() => {
  try {
    return extractSpotifyTrackId(input.value.trim())
  } catch {
    // Not a Spotify link or ID (yet)
    return ''
  }
})
const presets: { value: SpotMatchPreset; label: string }[] = [
  { value: 'Quick', label: tt.presets.quick() },
  { value: 'Balanced', label: tt.presets.balanced() },
  { value: 'Deep', label: tt.presets.deep() },
  { value: 'Exhaustive', label: tt.presets.exhaustive() },
]
const preset = useLocalStorage<SpotMatchPreset>('folk-spotmatch-preset', 'Balanced')
const minScoreOptions = [50, 60, 70, 75, 80, 90].map((v) => ({ value: v, label: `${v}%` }))
const minScore = useLocalStorage('folk-spotmatch-min-score', 60)
const exactTitle = useLocalStorage('folk-spotmatch-exact-title', false)
const includeOriginal = useLocalStorage('folk-spotmatch-include-original', false)

const running = ref(false)
const progress = ref(0)
const progressText = ref('')
const error = ref('')
const source = ref<SpotMatchSourceTrack | null>(null)
const matches = ref<SpotMatchCandidate[]>([])
const selected = reactive(new Set<string>())

// Start from the song's Spotify ID when it has one
watch(visible, (v) => {
  if (!v || input.value) return
  const id = coreStore.metadata.spotifyId?.[0]
  if (id) input.value = id
})

async function search() {
  if (!trackId.value || running.value) return
  running.value = true
  error.value = ''
  source.value = null
  matches.value = []
  selected.clear()
  try {
    const result = await findSpotMatches(
      trackId.value,
      { preset: preset.value },
      (msg, cur, tot) => {
        progressText.value = msg
        progress.value = tot ? (cur / tot) * 100 : 0
      },
    )
    source.value = result.source
    matches.value = result.matches
    // The surest matches start ticked
    result.matches.filter((m) => m.score >= 85).forEach((m) => selected.add(m.trackId))
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    running.value = false
  }
}

function setPicked(id: string, on: boolean) {
  if (on) selected.add(id)
  else selected.delete(id)
}
function toggle(id: string) {
  setPicked(id, !selected.has(id))
}
function toggleAll() {
  if (selected.size === matches.value.length) selected.clear()
  else matches.value.forEach((m) => selected.add(m.trackId))
}
/** The IDs to copy or add: the ticked matches, after the searched one if that is wanted */
const idsToUse = computed(() => {
  const picked = matches.value.filter((m) => selected.has(m.trackId))
  const ids = formatSpicyLyricsIds(picked, includeOriginal.value ? source.value?.id : null)
  return ids ? ids.split(',') : []
})

async function copyIds() {
  await navigator.clipboard.writeText(idsToUse.value.join(','))
  toast.add({ severity: 'success', summary: tt.copied(), life: 2500 })
}
function addToMetadata() {
  const ids = idsToUse.value
  const current = coreStore.metadata.spotifyId ?? []
  const merged = [...new Set([...current, ...ids])]
  coreStore.metadata.spotifyId = merged
  toast.add({
    severity: 'success',
    summary: tt.added(merged.length - current.length),
    life: 3000,
  })
}

/** m:ss.mmm */
function formatMs(ms: number | undefined) {
  const total = Math.max(0, Math.round(ms ?? 0))
  const m = Math.floor(total / 60000)
  const s = Math.floor((total % 60000) / 1000)
  return `${m}:${String(s).padStart(2, '0')}.${String(total % 1000).padStart(3, '0')}`
}
/** How much longer or shorter than your track, in seconds with milliseconds */
function formatDelta(ms: number) {
  const r = Math.round(ms)
  if (!r) return '±0.000s'
  return `${r > 0 ? '+' : '−'}${(Math.abs(r) / 1000).toFixed(3)}s`
}
// The site only loads pictures from other sites that allow it; hide any that fail
const hideImage = (e: Event) => ((e.target as HTMLElement).style.visibility = 'hidden')
const scoreClass = (score: number) => (score >= 85 ? 'high' : score >= 70 ? 'mid' : 'low')
</script>

<style lang="scss">
.spotmatch-dialog {
  width: 40rem;
  max-width: 95vw;
}
.spotmatch-hint {
  font-size: 0.9rem;
  color: var(--p-text-muted-color);
  margin-bottom: 0.8rem;
}
.spotmatch-search {
  display: flex;
  gap: 0.5rem;
}
.spotmatch-options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem 1.2rem;
  margin-top: 0.7rem;
}
.spotmatch-option {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  color: var(--p-text-muted-color);
  cursor: pointer;
}
.spotmatch-include {
  margin-right: auto;
}
.spotmatch-check {
  display: inline-flex;
}
.spotmatch-selected {
  font-weight: 400;
  color: var(--p-text-muted-color);
}
.spotmatch-progress {
  margin-top: 0.9rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.85rem;
  color: var(--p-text-muted-color);
  .p-progressbar {
    height: 0.35rem;
  }
}
.spotmatch-dialog .p-message {
  margin-top: 0.8rem;
}
.spotmatch-source {
  display: flex;
  gap: 0.8rem;
  align-items: center;
  margin-top: 1rem;
  padding: 0.7rem;
  border-radius: 10px;
  background: color-mix(in srgb, var(--p-primary-color) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--p-primary-color) 25%, transparent);
  img {
    width: 3.4rem;
    height: 3.4rem;
    border-radius: 6px;
  }
}
.spotmatch-track-text {
  flex: 1;
  min-width: 0;
}
.spotmatch-label {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--p-primary-color);
}
.spotmatch-title {
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.spotmatch-sub {
  font-size: 0.82rem;
  color: var(--p-text-muted-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.spotmatch-results-head {
  display: flex;
  justify-content: space-between;
  margin: 1rem 0 0.3rem;
  font-size: 0.85rem;
  font-weight: 600;
}
.spotmatch-link {
  all: unset;
  color: var(--p-primary-color);
  cursor: pointer;
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
  }
}
.spotmatch-results {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 42vh;
  overflow: auto;
}
.spotmatch-result {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.45rem 0.4rem;
  border-radius: 8px;
  cursor: pointer;
  &:hover {
    background: color-mix(in srgb, var(--p-text-color) 5%, transparent);
  }
  img,
  .spotmatch-nocover {
    width: 2.4rem;
    height: 2.4rem;
    border-radius: 5px;
    flex-shrink: 0;
  }
  .spotmatch-nocover {
    display: grid;
    place-items: center;
    background: var(--p-content-border-color);
  }
}
.spotmatch-num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-size: 0.82rem;
  .spotmatch-delta {
    color: var(--p-text-muted-color);
  }
}
.spotmatch-score {
  min-width: 2rem;
  text-align: center;
  font-size: 0.78rem;
  font-weight: 700;
  padding: 0.15rem 0.3rem;
  border-radius: 5px;
  &.high {
    color: var(--p-primary-contrast-color);
    background: var(--p-primary-color);
  }
  &.mid {
    color: var(--p-primary-color);
    background: color-mix(in srgb, var(--p-primary-color) 15%, transparent);
  }
  &.low {
    color: var(--p-text-muted-color);
    background: color-mix(in srgb, var(--p-text-color) 8%, transparent);
  }
}
.spotmatch-open {
  color: var(--p-text-muted-color);
  padding: 0.3rem;
  &:hover {
    color: var(--p-primary-color);
  }
}
</style>
