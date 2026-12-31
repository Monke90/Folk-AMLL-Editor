<template>
  <Dialog v-model:visible="visible" :header="tt.title()" class="checklist-dialog" modal>
    <div class="cl-status">
      <span class="cl-sync" :class="syncClass">
        <i :class="syncIcon" aria-hidden="true" />
        {{ syncLabel }}
      </span>
      <span class="cl-summary">{{
        tt.summary({ open: openCount, done: doneEntries.length })
      }}</span>
    </div>

    <form class="cl-add" @submit.prevent="submit">
      <div class="cl-add-row">
        <Select
          v-model="mode"
          :options="modeOptions"
          optionLabel="label"
          optionValue="value"
          class="cl-mode"
          :aria-label="tt.addBy()"
        >
          <template #value="{ value }">
            <i :class="modeIcon(value)" aria-hidden="true" />
          </template>
          <template #option="{ option }">
            <i :class="modeIcon(option.value)" aria-hidden="true" />
            <span class="cl-mode-label">{{ option.label }}</span>
          </template>
        </Select>
        <template v-if="mode === 'spotify'">
          <IconField class="cl-link-field">
            <InputIcon :class="lookupIcon" />
            <InputText
              ref="linkInput"
              v-model="link"
              autofocus
              :placeholder="tt.linkPlaceholder()"
              :aria-label="tt.linkPlaceholder()"
              :invalid="!!lookupError"
              fluid
              spellcheck="false"
              autocomplete="off"
            />
          </IconField>
        </template>
        <template v-else>
          <InputText
            ref="songInput"
            v-model="form.song"
            autofocus
            :placeholder="tt.songPlaceholder()"
            :aria-label="tt.songPlaceholder()"
            :maxlength="CHECKLIST_LIMITS.song"
            class="cl-song-input"
          />
          <InputText
            v-model="form.artist"
            :placeholder="tt.artistPlaceholder()"
            :aria-label="tt.artistPlaceholder()"
            :maxlength="CHECKLIST_LIMITS.artist"
            class="cl-artist-input"
          />
        </template>
      </div>
      <Transition name="cl-found">
        <div v-if="mode === 'spotify' && form.song" class="cl-found">
          <img v-if="form.cover" :src="form.cover" alt="" class="cl-found-cover" />
          <div v-else class="cl-found-cover placeholder"><i class="mdi mdi-music-note" /></div>
          <div class="cl-found-text">
            <span class="cl-found-song">{{ form.song }}</span>
            <span class="cl-found-artist">{{ form.artist }}</span>
          </div>
          <button
            type="button"
            class="cl-found-clear mdi mdi-close"
            :aria-label="tt.clearLink()"
            :data-tip="tt.clearLink()"
            @click="clearLink"
          ></button>
        </div>
        <p v-else-if="mode === 'spotify' && lookupError" class="cl-lookup-error">
          {{ lookupError }}
        </p>
      </Transition>
      <Textarea
        v-model="form.notes"
        :placeholder="tt.notesPlaceholder()"
        :aria-label="tt.notesPlaceholder()"
        :maxlength="CHECKLIST_LIMITS.notes"
        rows="2"
        autoResize
        fluid
      />
      <div class="cl-add-actions">
        <Button
          v-if="projectSong && mode === 'manual'"
          type="button"
          :label="tt.fromProject()"
          icon="mdi mdi-file-music-outline"
          severity="secondary"
          variant="text"
          size="small"
          v-tooltip="`${projectSong.song}${projectSong.artist ? ` · ${projectSong.artist}` : ''}`"
          @click="fillFromProject"
        />
        <span class="grow" />
        <Button
          v-if="editingId"
          type="button"
          :label="tt.cancel()"
          severity="secondary"
          variant="text"
          size="small"
          @click="resetForm"
        />
        <Button
          type="submit"
          :label="editingId ? tt.save() : tt.add()"
          :icon="editingId ? 'mdi mdi-check' : 'mdi mdi-plus'"
          size="small"
          :disabled="!form.song.trim()"
        />
      </div>
    </form>

    <IconField v-if="checklist.length > 4" class="cl-search">
      <InputIcon class="mdi mdi-magnify" />
      <InputText v-model="query" :placeholder="tt.search()" :aria-label="tt.search()" fluid />
    </IconField>

    <div v-if="!checklist.length" class="cl-empty">
      <i class="mdi mdi-playlist-music-outline" aria-hidden="true" />
      <div class="cl-empty-title">{{ tt.emptyTitle() }}</div>
      <p>{{ tt.emptyText() }}</p>
    </div>

    <TransitionGroup v-else tag="ul" name="cl" class="cl-list" :aria-label="tt.openList()">
      <ChecklistRow
        v-for="entry in openEntries"
        :key="entry.id"
        :entry="entry"
        :editing="editingId === entry.id"
        @toggle="checklistActions.setCompleted(entry.id, !entry.completed)"
        @edit="startEdit(entry)"
        @remove="remove(entry)"
      />
      <li v-if="!openEntries.length && query" key="nomatch" class="cl-nomatch">
        {{ tt.noMatch() }}
      </li>
    </TransitionGroup>

    <div v-if="doneEntries.length" class="cl-done">
      <button type="button" class="cl-done-toggle" @click="showDone = !showDone">
        <i
          :class="showDone ? 'mdi mdi-chevron-down' : 'mdi mdi-chevron-right'"
          aria-hidden="true"
        />
        {{ tt.completed({ n: doneEntries.length }) }}
      </button>
      <TransitionGroup v-if="showDone" tag="ul" name="cl" class="cl-list done">
        <ChecklistRow
          v-for="entry in doneEntries"
          :key="entry.id"
          :entry="entry"
          :editing="editingId === entry.id"
          @toggle="checklistActions.setCompleted(entry.id, !entry.completed)"
          @edit="startEdit(entry)"
          @remove="remove(entry)"
        />
      </TransitionGroup>
    </div>
  </Dialog>

  <Toast group="checklist-undo" position="bottom-center">
    <template #message="{ message }">
      <div class="cl-undo">
        <i class="mdi mdi-trash-can-outline" aria-hidden="true" />
        <span class="grow">{{ message.summary }}</span>
        <Button :label="tt.undo()" size="small" variant="text" @click="undo" />
      </div>
    </template>
  </Toast>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue'

import { discordSignInAvailable, signedIn } from '@core/account/discord'
import { CHECKLIST_LIMITS, type ChecklistEntry, type ChecklistInput } from '@core/checklist/logic'
import { checklist, checklistActions, openCount, sync } from '@core/checklist/store'

import { useCoreStore } from '@states/stores'

import ChecklistRow from './ChecklistRow.vue'
import {
  Button,
  Dialog,
  IconField,
  InputIcon,
  InputText,
  Select,
  Textarea,
  Toast,
  useToast,
} from 'primevue'

const tt = t.checklist
const toast = useToast()
const coreStore = useCoreStore()
const [visible] = defineModel<boolean>({ required: true })

const form = reactive<
  Required<Pick<ChecklistInput, 'song' | 'artist' | 'notes'>> &
    Pick<ChecklistInput, 'cover' | 'spotifyId'>
>({ song: '', artist: '', notes: '' })

// Songs are added from a Spotify link by default; the dropdown switches to typing them in
type AddMode = 'spotify' | 'manual'
const mode = ref<AddMode>('spotify')
const modeOptions = [
  { value: 'spotify' as const, label: tt.bySpotify() },
  { value: 'manual' as const, label: tt.byHand() },
]
const modeIcon = (m: AddMode) => (m === 'spotify' ? 'mdi mdi-spotify' : 'mdi mdi-form-textbox')
const link = ref('')
const lookingUp = ref(false)
const lookupError = ref('')
const linkInput = useTemplateRef<{ $el: HTMLInputElement }>('linkInput')
const lookupIcon = computed(() =>
  lookingUp.value
    ? 'pi pi-spin pi-spinner'
    : lookupError.value
      ? 'mdi mdi-alert-circle-outline'
      : 'mdi mdi-link-variant',
)

// Each paste or edit of the link starts a new lookup; an older one finishing late is ignored
let lookupRun = 0
watch(link, async (value) => {
  const run = ++lookupRun
  lookupError.value = ''
  const text = value.trim()
  if (!text) {
    lookingUp.value = false
    clearSpotify()
    return
  }
  if (/open\.spotify\.com\/(album|playlist|artist|episode|show)\//.test(text)) {
    lookupError.value = tt.notATrack()
    return
  }
  const id =
    text.match(
      /(?:spotify:track:|open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/)([A-Za-z0-9]{22})/,
    )?.[1] ?? (/^[A-Za-z0-9]{22}$/.test(text) ? text : null)
  if (!id) {
    lookupError.value = tt.badLink()
    return
  }
  if (id === form.spotifyId) return
  lookingUp.value = true
  try {
    const { resolveSourceTrack } = await import('@core/spotmatch/engine')
    const track = await resolveSourceTrack(id)
    if (run !== lookupRun) return
    form.song = track.title.slice(0, CHECKLIST_LIMITS.song)
    form.artist = track.artists.join(', ').slice(0, CHECKLIST_LIMITS.artist)
    form.cover = track.cover
    form.spotifyId = id
  } catch {
    if (run !== lookupRun) return
    clearSpotify()
    lookupError.value = tt.lookupFailed()
  } finally {
    if (run === lookupRun) lookingUp.value = false
  }
})
function clearSpotify() {
  if (mode.value !== 'spotify') return
  form.song = form.artist = ''
  form.cover = form.spotifyId = undefined
}
function clearLink() {
  link.value = ''
  clearSpotify()
  nextTick(() => linkInput.value?.$el?.focus())
}
// Switching to typing keeps what the link found, so it can be corrected by hand. A song typed
// by hand has no cover.
watch(mode, (m) => {
  lookupError.value = ''
  if (m === 'manual') {
    form.cover = form.spotifyId = undefined
    link.value = ''
  } else if (!form.spotifyId) {
    form.song = form.artist = ''
  }
  focusSong()
})
const editingId = ref<string | null>(null)
const query = ref('')
const showDone = ref(false)
const songInput = useTemplateRef<{ $el: HTMLInputElement }>('songInput')

const matches = (e: ChecklistEntry) => {
  const q = query.value.trim().toLowerCase()
  return !q || `${e.song} ${e.artist} ${e.notes}`.toLowerCase().includes(q)
}
const openEntries = computed(() => checklist.value.filter((e) => !e.completed && matches(e)))
const doneEntries = computed(() => checklist.value.filter((e) => e.completed && matches(e)))

const projectSong = computed(() => {
  const song = coreStore.metadata.musicName?.[0]?.trim()
  if (!song) return null
  return { song, artist: coreStore.metadata.artists?.filter(Boolean).join(', ') ?? '' }
})

const syncClass = computed(() => (signedIn.value ? sync.state : 'local'))
const syncIcon = computed(() =>
  !signedIn.value
    ? 'mdi mdi-laptop'
    : {
        off: 'mdi mdi-cloud-off-outline',
        syncing: 'pi pi-spin pi-spinner',
        synced: 'mdi mdi-cloud-check-outline',
        error: 'mdi mdi-cloud-alert-outline',
        notConfigured: 'mdi mdi-cloud-cancel-outline',
      }[sync.state],
)
const syncLabel = computed(() =>
  !signedIn.value
    ? discordSignInAvailable
      ? tt.localOnlySignIn()
      : tt.localOnly()
    : t.account.sync[sync.state](),
)

function resetForm() {
  form.song = form.artist = form.notes = ''
  form.cover = form.spotifyId = undefined
  lookupRun++
  link.value = ''
  lookingUp.value = false
  lookupError.value = ''
  editingId.value = null
}
function focusSong() {
  nextTick(() => (mode.value === 'spotify' ? linkInput : songInput).value?.$el?.focus())
}
function submit() {
  if (!form.song.trim()) return
  if (editingId.value) checklistActions.update(editingId.value, { ...form })
  else checklistActions.add({ ...form })
  resetForm()
  focusSong()
}
function startEdit(entry: ChecklistEntry) {
  editingId.value = entry.id
  // Set the link first: its lookup sees the same ID and leaves the fields alone
  form.spotifyId = entry.spotifyId
  mode.value = entry.spotifyId ? 'spotify' : 'manual'
  link.value = entry.spotifyId ? `https://open.spotify.com/track/${entry.spotifyId}` : ''
  form.song = entry.song
  form.artist = entry.artist
  form.notes = entry.notes
  form.cover = entry.cover
  nextTick(() => {
    lookupError.value = ''
    focusSong()
  })
}
function fillFromProject() {
  if (!projectSong.value) return
  form.song = projectSong.value.song
  form.artist = projectSong.value.artist
}
function remove(entry: ChecklistEntry) {
  if (editingId.value === entry.id) resetForm()
  checklistActions.remove(entry.id)
  // One undo at a time: the toast for an earlier deletion goes
  toast.removeGroup('checklist-undo')
  lastRemoved = entry
  toast.add({
    severity: 'info',
    summary: tt.removed({ song: entry.song }),
    group: 'checklist-undo',
    life: 5000,
  })
}

let lastRemoved: ChecklistEntry | null = null
function undo() {
  if (lastRemoved) checklistActions.restore(lastRemoved)
  lastRemoved = null
  toast.removeGroup('checklist-undo')
}

// The dialog focuses the field marked autofocus when it opens
watch(visible, (open) => {
  if (!open) {
    resetForm()
    query.value = ''
  }
})
</script>

<style lang="scss">
.cl-undo {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  width: 100%;
  .grow {
    flex: 1;
  }
}
.checklist-dialog {
  width: min(40rem, 94vw);
  .p-dialog-content {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }
}
</style>

<style lang="scss" scoped>
.cl-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  font-size: 0.85rem;
}
.cl-sync {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  background: var(--p-content-hover-background);
  &.synced i {
    color: var(--p-green-500);
  }
  &.error i,
  &.notConfigured i {
    color: var(--p-orange-500);
  }
}
.cl-summary {
  opacity: 0.65;
}
.cl-add {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.7rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
  background: color-mix(in srgb, var(--p-content-hover-background), transparent 50%);
}
.cl-mode {
  flex: none;
  --p-select-padding-x: 0.65rem;
  .p-select-label {
    display: flex;
    align-items: center;
    font-size: 1.1rem;
  }
  .mdi-spotify {
    color: #1db954;
  }
}
.cl-mode-label {
  margin-left: 0.5rem;
}
.p-select-option .mdi-spotify {
  color: #1db954;
}
.cl-link-field {
  flex: 1;
  min-width: 0;
}
.cl-found {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem;
  border-radius: calc(var(--p-content-border-radius) + 2px);
  background: color-mix(in srgb, var(--p-primary-color), transparent 92%);
  border: 1px solid color-mix(in srgb, var(--p-primary-color), transparent 70%);
}
.cl-found-cover {
  width: 3rem;
  height: 3rem;
  flex: none;
  border-radius: 0.45rem;
  object-fit: cover;
  box-shadow: 0 2px 8px #0003;
  &.placeholder {
    display: grid;
    place-items: center;
    background: var(--p-content-hover-background);
    color: var(--p-text-muted-color);
    font-size: 1.3rem;
  }
}
.cl-found-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
.cl-found-song {
  font-weight: 600;
}
.cl-found-artist {
  font-size: 0.875rem;
  color: var(--p-text-muted-color);
}
.cl-found-clear {
  flex: none;
  width: 2rem;
  height: 2rem;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--p-text-muted-color);
  cursor: pointer;
  font-size: 1.05rem;
  &:hover {
    background: var(--p-content-hover-background);
    color: var(--p-text-color);
  }
}
.cl-lookup-error {
  margin: 0;
  font-size: 0.85rem;
  color: var(--p-red-400);
}
.cl-found-enter-active,
.cl-found-leave-active {
  transition:
    opacity 0.18s,
    transform 0.18s;
}
.cl-found-enter-from,
.cl-found-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
.cl-add-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  .cl-song-input {
    flex: 3 1 12rem;
  }
  .cl-artist-input {
    flex: 2 1 9rem;
  }
}
.cl-add-actions {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  .grow {
    flex: 1;
  }
}
.cl-list {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  margin: 0;
  padding: 0;
  list-style: none;
  &.done {
    margin-top: 0.4rem;
  }
}
.cl-nomatch {
  padding: 1rem;
  text-align: center;
  opacity: 0.6;
}
.cl-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 1.6rem 1rem;
  text-align: center;
  i {
    font-size: 2.4rem;
    color: var(--p-primary-color);
    opacity: 0.8;
  }
  .cl-empty-title {
    font-weight: 700;
  }
  p {
    margin: 0;
    max-width: 24rem;
    font-size: 0.9rem;
    opacity: 0.7;
  }
}
.cl-done-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.25rem 0.4rem;
  border: none;
  border-radius: 6px;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 0.9rem;
  opacity: 0.75;
  cursor: pointer;
  &:hover {
    opacity: 1;
    background: var(--p-content-hover-background);
  }
}
.cl-enter-active,
.cl-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s;
}
.cl-enter-from,
.cl-leave-to {
  opacity: 0;
  transform: translateX(-8px);
}
.cl-move {
  transition: transform 0.25s;
}
@media (prefers-reduced-motion: reduce) {
  .cl-enter-active,
  .cl-leave-active,
  .cl-move {
    transition: none;
  }
}
</style>
