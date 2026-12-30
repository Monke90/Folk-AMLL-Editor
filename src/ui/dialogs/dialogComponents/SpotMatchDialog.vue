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
      <span>{{ tt.depth() }}</span>
      <SelectButton
        v-model="preset"
        :options="presets"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        :disabled="running"
        size="small"
      />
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
          · {{ formatDuration(source.durationMs) }}
        </div>
      </div>
    </div>

    <template v-if="source && !running">
      <div class="spotmatch-results-head">
        <span>{{ tt.found(matches.length) }}</span>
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
          <Checkbox :model-value="selected.has(m.trackId)" binary @click.stop="toggle(m.trackId)" />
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
            <div>{{ formatDuration(m.durationMs) }}</div>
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
      <Button
        :label="tt.copyIds()"
        icon="pi pi-copy"
        severity="secondary"
        :disabled="!source || !selected.size"
        @click="copyIds"
      />
      <Button
        :label="tt.addToMetadata(selected.size)"
        icon="pi pi-plus"
        :disabled="!source || !selected.size"
        @click="addToMetadata"
      />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, reactive, ref, watch } from 'vue'

import {
  type SpotMatchCandidate,
  type SpotMatchPreset,
  type SpotMatchSourceTrack,
  extractSpotifyTrackId,
  findSpotMatches,
  formatDuration,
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
  SelectButton,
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
const preset = ref<SpotMatchPreset>('Balanced')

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

function toggle(id: string) {
  if (selected.has(id)) selected.delete(id)
  else selected.add(id)
}
function toggleAll() {
  if (selected.size === matches.value.length) selected.clear()
  else matches.value.forEach((m) => selected.add(m.trackId))
}
const chosen = () => matches.value.filter((m) => selected.has(m.trackId))

async function copyIds() {
  await navigator.clipboard.writeText(formatSpicyLyricsIds(chosen(), source.value?.id))
  toast.add({ severity: 'success', summary: tt.copied(), life: 2500 })
}
function addToMetadata() {
  const ids = formatSpicyLyricsIds(chosen(), source.value?.id).split(',')
  const current = coreStore.metadata.spotifyId ?? []
  const merged = [...new Set([...current, ...ids])]
  coreStore.metadata.spotifyId = merged
  toast.add({
    severity: 'success',
    summary: tt.added(merged.length - current.length),
    life: 3000,
  })
}

function formatDelta(ms: number) {
  const s = Math.round(ms / 100) / 10
  if (!s) return '±0s'
  return `${s > 0 ? '+' : ''}${s}s`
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
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.6rem;
  font-size: 0.9rem;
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
