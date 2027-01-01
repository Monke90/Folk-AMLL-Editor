<template>
  <div class="rpc-pref">
    <!-- What Discord will show, live -->
    <section class="rpc-stage">
      <div class="rpc-stage-head">
        <span class="rpc-eyebrow">{{ td.preview() }}</span>
        <div class="seg-group rpc-as" role="tablist">
          <button
            v-for="m in previewModes"
            :key="m"
            type="button"
            class="seg-btn"
            :aria-pressed="previewAs === m"
            @click="previewAs = m"
          >
            {{ m === 'live' ? td.live() : modeNames[m] }}
          </button>
        </div>
      </div>

      <div class="rpc-discord">
        <div class="rpc-card" :class="{ off: !enabledHere }">
          <div class="rpc-card-verb">{{ verbLine }}</div>
          <div class="rpc-card-main">
            <div v-if="shown.largeImage" class="rpc-art">
              <img :src="local(shown.largeImage)" alt="" />
              <img
                v-if="shown.smallImage"
                class="rpc-art-small"
                :src="local(shown.smallImage)"
                alt=""
              />
            </div>
            <div class="rpc-card-text">
              <div class="rpc-app">Folk AMLL Editor</div>
              <div v-if="shown.details" class="rpc-line strong">{{ shown.details }}</div>
              <div v-if="shown.state" class="rpc-line">{{ shown.state }}</div>
              <div v-if="bar" class="rpc-bar">
                <span>{{ clock(bar.pos) }}</span>
                <div class="rpc-bar-track">
                  <div class="rpc-bar-fill" :style="{ width: `${bar.pct}%` }"></div>
                </div>
                <span>{{ clock(bar.len) }}</span>
              </div>
              <div v-else-if="shown.startTimestamp" class="rpc-line time">
                <i class="mdi mdi-timer-outline"></i>
                {{ td.elapsed({ time: clock(ctx.now - shown.startTimestamp) }) }}
              </div>
            </div>
          </div>
          <div v-if="shown.buttons.length" class="rpc-buttons">
            <span v-for="b in shown.buttons" :key="b.label" class="rpc-button">{{ b.label }}</span>
          </div>
        </div>

        <div class="rpc-member">
          <span class="rpc-avatar"><i class="mdi mdi-account"></i></span>
          <span class="rpc-member-text">
            <b>{{ td.you() }}</b>
            <span>{{ memberLine }}</span>
          </span>
        </div>
      </div>
    </section>

    <!-- On or off -->
    <PrefItem
      class="pref-wide"
      :label="td.enable()"
      :desc="isDesktopApp ? td.enableDesc() : td.webOnly()"
    >
      <ToggleSwitch v-if="isDesktopApp" v-model="prefStore.discordRichPresenceEnabled" />
      <Button
        v-else
        size="small"
        severity="secondary"
        icon="mdi mdi-download"
        :label="td.download()"
        @click="openDownload"
      />
    </PrefItem>

    <div class="pref-grid rpc-grid">
      <PrefItem :label="td.preset()" :desc="td.presetDesc()">
        <Select
          :model-value="s.preset"
          :options="presetOptions"
          option-label="label"
          option-value="value"
          size="small"
          @update:model-value="applyPreset"
        />
      </PrefItem>
      <PrefItem :label="td.activityType()" :desc="td.activityTypeDesc()">
        <Select
          :model-value="s.activityType"
          :options="activityOptions"
          option-label="label"
          option-value="value"
          size="small"
          @update:model-value="(v) => set('activityType', v)"
        />
      </PrefItem>
      <PrefItem :label="td.statusDisplay()" :desc="td.statusDisplayDesc()">
        <Select
          :model-value="s.statusDisplay"
          :options="displayOptions"
          option-label="label"
          option-value="value"
          size="small"
          @update:model-value="(v) => set('statusDisplay', v)"
        />
      </PrefItem>
      <PrefItem :label="td.timer()" :desc="td.timerDesc()">
        <Select
          :model-value="s.timer"
          :options="timerOptions"
          option-label="label"
          option-value="value"
          size="small"
          @update:model-value="(v) => set('timer', v)"
        />
      </PrefItem>
      <PrefItem :label="td.largeImage()" :desc="td.largeImageDesc()">
        <Select
          :model-value="s.largeImage"
          :options="largeOptions"
          option-label="label"
          option-value="value"
          size="small"
          @update:model-value="(v) => set('largeImage', v)"
        />
      </PrefItem>
      <PrefItem :label="td.smallImage()" :desc="td.smallImageDesc()">
        <Select
          :model-value="s.smallImage"
          :options="smallOptions"
          option-label="label"
          option-value="value"
          size="small"
          @update:model-value="(v) => set('smallImage', v)"
        />
      </PrefItem>
      <PrefItem :label="td.idle()" :desc="td.idleDesc()">
        <Select
          :model-value="s.idleMinutes"
          :options="idleOptions"
          option-label="label"
          option-value="value"
          size="small"
          @update:model-value="(v) => set('idleMinutes', v)"
        />
      </PrefItem>
      <PrefItem :label="td.resetAll()" :desc="td.resetAllDesc()">
        <Button
          size="small"
          severity="secondary"
          icon="mdi mdi-restore"
          :label="td.reset()"
          @click="resetAll"
        />
      </PrefItem>
    </div>

    <!-- The text lines -->
    <section class="rpc-card-set">
      <div class="rpc-set-head">{{ td.texts() }}</div>
      <p class="rpc-hint">
        {{ td.placeholdersHint() }}
        <button
          v-for="p in PLACEHOLDERS"
          :key="p"
          type="button"
          class="rpc-chip"
          :title="td.insert()"
          @click="insert(p)"
        >
          {{ '{' + p + '}' }}
        </button>
      </p>
      <label class="rpc-row">
        <span class="rpc-row-label">{{ td.firstLine() }}</span>
        <InputText
          :model-value="s.details"
          size="small"
          fluid
          @focus="focused = 'details'"
          @update:model-value="(v) => set('details', v ?? '')"
        />
        <Button
          icon="mdi mdi-restore"
          size="small"
          text
          severity="secondary"
          :aria-label="td.reset()"
          v-tooltip="td.reset()"
          :disabled="s.details === defaults.details"
          @click="set('details', defaults.details)"
        />
      </label>
      <label v-for="m in MODES" :key="m" class="rpc-row">
        <span class="rpc-row-label">
          <i :class="modeIcons[m]"></i> {{ td.secondLine({ mode: modeNames[m] }) }}
        </span>
        <InputText
          :model-value="s.texts[m]"
          size="small"
          fluid
          :placeholder="DEFAULT_TEXTS[m]"
          @focus="focused = m"
          @update:model-value="(v) => setText(m, v ?? '')"
        />
        <Button
          icon="mdi mdi-restore"
          size="small"
          text
          severity="secondary"
          :aria-label="td.reset()"
          v-tooltip="td.reset()"
          :disabled="s.texts[m] === DEFAULT_TEXTS[m]"
          @click="setText(m, DEFAULT_TEXTS[m])"
        />
      </label>
    </section>

    <!-- Buttons under the activity -->
    <section class="rpc-card-set">
      <div class="rpc-set-head">{{ td.buttons() }}</div>
      <p class="rpc-hint">{{ td.buttonsHint() }}</p>
      <div class="rpc-button-row">
        <ToggleSwitch
          :model-value="s.websiteButton"
          @update:model-value="(v) => set('websiteButton', v)"
        />
        <div class="rpc-button-fields">
          <InputText
            :model-value="s.websiteLabel"
            size="small"
            fluid
            maxlength="32"
            :disabled="!s.websiteButton"
            :placeholder="td.label()"
            @update:model-value="(v) => set('websiteLabel', v ?? '')"
          />
          <span class="rpc-url"><i class="mdi mdi-link-variant"></i> {{ WEBSITE_URL }}</span>
        </div>
      </div>
      <div class="rpc-button-row">
        <ToggleSwitch
          :model-value="s.customButton"
          @update:model-value="(v) => set('customButton', v)"
        />
        <div class="rpc-button-fields two">
          <InputText
            :model-value="s.customLabel"
            size="small"
            fluid
            maxlength="32"
            :disabled="!s.customButton"
            :placeholder="td.label()"
            @update:model-value="(v) => set('customLabel', v ?? '')"
          />
          <InputText
            :model-value="s.customUrl"
            size="small"
            fluid
            :disabled="!s.customButton"
            placeholder="https://"
            :invalid="s.customButton && !!s.customUrl && !isSafeUrl(s.customUrl)"
            @update:model-value="(v) => set('customUrl', v ?? '')"
          />
        </div>
      </div>
      <p v-if="s.customButton && s.customUrl && !isSafeUrl(s.customUrl)" class="rpc-error">
        {{ td.badUrl() }}
      </p>
      <p class="rpc-hint">{{ td.buttonsNote() }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { computed, onUnmounted, ref } from 'vue'

import {
  DEFAULT_TEXTS,
  type DiscordRpcSettings,
  PLACEHOLDERS,
  PRESETS,
  RPC_IMAGE_BASE,
  type RpcMode,
  type RpcPreset,
  WEBSITE_URL,
  buildActivity,
  defaultDiscordRpc,
  isSafeUrl,
} from '@core/discord/activity'
import { useRpcContext } from '@core/discord/context'

import { usePrefStore } from '@states/stores'

import PrefItem from './PrefItem.vue'
import { Button, InputText, Select, ToggleSwitch } from 'primevue'

const td = t.sidebar.preference.discord
const prefStore = usePrefStore()
const s = computed(() => prefStore.discordRpc)
const defaults = defaultDiscordRpc()
const isDesktopApp = '__TAURI_INTERNALS__' in window
const enabledHere = computed(() => !isDesktopApp || prefStore.discordRichPresenceEnabled)

const MODES: RpcMode[] = ['idle', 'edit', 'time', 'preview', 'playing']
const modeNames: Record<RpcMode, string> = {
  idle: td.modes.idle(),
  edit: td.modes.edit(),
  time: td.modes.time(),
  preview: td.modes.preview(),
  playing: td.modes.playing(),
}
const modeIcons: Record<RpcMode, string> = {
  idle: 'mdi mdi-coffee-outline',
  edit: 'mdi mdi-pencil-outline',
  time: 'mdi mdi-timer-outline',
  preview: 'mdi mdi-play-box-outline',
  playing: 'mdi mdi-music-note',
}

// ---- Changing settings ----
const PRESET_KEYS = new Set(Object.keys(PRESETS.rich))
function set<K extends keyof DiscordRpcSettings>(key: K, value: DiscordRpcSettings[K]) {
  prefStore.discordRpc = {
    ...prefStore.discordRpc,
    [key]: value,
    ...(PRESET_KEYS.has(key) ? { preset: 'custom' as const } : {}),
  }
}
function setText(mode: RpcMode, value: string) {
  prefStore.discordRpc = {
    ...prefStore.discordRpc,
    texts: { ...prefStore.discordRpc.texts, [mode]: value },
  }
}
function applyPreset(p: RpcPreset) {
  prefStore.discordRpc = {
    ...prefStore.discordRpc,
    ...(p === 'custom' ? {} : PRESETS[p]),
    preset: p,
  }
}
const resetAll = () => (prefStore.discordRpc = defaultDiscordRpc())

// Clicking a placeholder adds it to the last text box used
const focused = ref<'details' | RpcMode>('details')
function insert(p: string) {
  const tag = `{${p}}`
  if (focused.value === 'details') set('details', `${s.value.details} ${tag}`.trim())
  else setText(focused.value, `${s.value.texts[focused.value]} ${tag}`.trim())
}

// ---- Options ----
const presetOptions = [
  { value: 'rich', label: td.presets.rich() },
  { value: 'minimal', label: td.presets.minimal() },
  { value: 'private', label: td.presets.private() },
  { value: 'custom', label: td.presets.custom() },
]
const activityOptions = [
  { value: 'listening', label: td.verbs.listening() },
  { value: 'playing', label: td.verbs.playing() },
  { value: 'watching', label: td.verbs.watching() },
  { value: 'competing', label: td.verbs.competing() },
]
const displayOptions = [
  { value: 'name', label: td.displays.name() },
  { value: 'details', label: td.displays.details() },
  { value: 'state', label: td.displays.state() },
]
const timerOptions = [
  { value: 'song', label: td.timers.song() },
  { value: 'session', label: td.timers.session() },
  { value: 'off', label: td.timers.off() },
]
const largeOptions = [
  { value: 'cover', label: td.images.cover() },
  { value: 'icon', label: td.images.icon() },
  { value: 'mode', label: td.images.mode() },
  { value: 'none', label: td.images.none() },
]
const smallOptions = [
  { value: 'mode', label: td.images.mode() },
  { value: 'icon', label: td.images.icon() },
  { value: 'none', label: td.images.none() },
]
const idleOptions = [0, 5, 10, 30, 60].map((m) => ({
  value: m,
  label: m ? td.minutes({ count: m }) : td.never(),
}))

// ---- The preview ----
const previewModes = ['live', ...MODES] as const
const previewAs = ref<(typeof previewModes)[number]>('live')
const { context, stop } = useRpcContext(modeNames)
onUnmounted(stop)

const ctx = computed(() => {
  const c = context.value
  if (previewAs.value === 'live') return c
  const mode = previewAs.value
  const fake = mode === 'playing' && c.mode !== 'playing'
  return {
    ...c,
    mode,
    modeLabel: modeNames[mode],
    // A made-up song position, so the bar moves in the preview
    positionMs: fake ? (c.now - c.sessionStart) % 215_000 : c.positionMs,
    lengthMs: fake ? 215_000 : c.lengthMs,
  }
})
const shown = computed(() => buildActivity(s.value, ctx.value))

// The website serves the pictures Discord loads; the preview uses this copy's own
const local = (url: string) =>
  url.startsWith(RPC_IMAGE_BASE) ? url.replace(RPC_IMAGE_BASE, '/rpc') : url

const bar = computed(() => {
  const a = shown.value
  if (!a.startTimestamp || !a.endTimestamp) return null
  const len = a.endTimestamp - a.startTimestamp
  const pos = Math.min(len, Math.max(0, ctx.value.now - a.startTimestamp))
  return { pos, len, pct: len ? (pos / len) * 100 : 0 }
})

const verbs = computed(() => ({
  listening: td.verbsCaps.listening(),
  playing: td.verbsCaps.playing(),
  watching: td.verbsCaps.watching(),
  competing: td.verbsCaps.competing(),
}))
const verbLine = computed(() => `${verbs.value[shown.value.activityType]} Folk AMLL Editor`)
const memberLine = computed(() => {
  const a = shown.value
  const what =
    a.statusDisplay === 'details'
      ? a.details
      : a.statusDisplay === 'state'
        ? a.state
        : 'Folk AMLL Editor'
  const verb = activityOptions.find((o) => o.value === a.activityType)!.label
  return `${verb} ${what || 'Folk AMLL Editor'}`
})

function clock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const sec = String(total % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

const openDownload = () => window.open(`${__REPO_URL__}/releases/latest`, '_blank')
</script>

<style lang="scss">
.rpc-pref {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}
.rpc-stage {
  padding: 0.75rem;
  border-radius: 12px;
  border: 1px solid var(--p-content-border-color);
  background:
    radial-gradient(120% 140% at 100% 0%, rgb(88 101 242 / 0.22), transparent 60%),
    color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}
.rpc-stage-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.rpc-eyebrow {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
}
.rpc-as .seg-btn {
  padding-inline: 0.5rem;
  font-size: 0.75rem;
}

// Drawn in Discord's own dark colours, whatever the editor's theme
.rpc-discord {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.8fr);
  gap: 0.6rem;
  align-items: start;
  @media (max-width: 1200px) {
    grid-template-columns: 1fr;
  }
}
.rpc-card {
  padding: 0.75rem;
  border-radius: 10px;
  background: #232428;
  color: #f2f3f5;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.25);
  font-family: 'gg sans', var(--font-main);
  transition: opacity 0.2s;
  &.off {
    opacity: 0.55;
  }
}
.rpc-card-verb {
  margin-bottom: 0.55rem;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: #b5bac1;
}
.rpc-card-main {
  display: flex;
  gap: 0.75rem;
  align-items: center;
}
.rpc-art {
  position: relative;
  flex-shrink: 0;
  width: 4.5rem;
  height: 4.5rem;
  > img:first-child {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 8px;
    background: #1e1f22;
  }
}
.rpc-art-small {
  position: absolute;
  right: -0.35rem;
  bottom: -0.35rem;
  width: 1.6rem;
  height: 1.6rem;
  border-radius: 50%;
  border: 3px solid #232428;
  background: #232428;
}
.rpc-card-text {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}
.rpc-app {
  font-size: 0.88rem;
  font-weight: 700;
}
.rpc-line {
  font-size: 0.82rem;
  color: #dbdee1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  &.strong {
    color: #f2f3f5;
  }
  &.time {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    color: #23a55a;
    font-size: 0.78rem;
    font-variant-numeric: tabular-nums;
  }
}
.rpc-bar {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin-top: 0.25rem;
  font-size: 0.7rem;
  font-variant-numeric: tabular-nums;
  color: #b5bac1;
}
.rpc-bar-track {
  flex: 1;
  height: 4px;
  border-radius: 2px;
  background: #4e5058;
  overflow: hidden;
}
.rpc-bar-fill {
  height: 100%;
  background: #f2f3f5;
  transition: width 1s linear;
}
.rpc-buttons {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-top: 0.7rem;
}
.rpc-button {
  padding: 0.4rem;
  border-radius: 6px;
  background: #4e5058;
  text-align: center;
  font-size: 0.8rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rpc-member {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.55rem 0.65rem;
  border-radius: 8px;
  background: #2b2d31;
  color: #f2f3f5;
}
.rpc-avatar {
  position: relative;
  flex-shrink: 0;
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #5865f2;
  &::after {
    content: '';
    position: absolute;
    right: -2px;
    bottom: -2px;
    width: 0.6rem;
    height: 0.6rem;
    border-radius: 50%;
    background: #23a55a;
    border: 2px solid #2b2d31;
  }
}
.rpc-member-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  font-size: 0.82rem;
  > span {
    font-size: 0.72rem;
    color: #b5bac1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.rpc-grid {
  margin: 0;
}
.rpc-card-set {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.7rem 0.75rem;
  border-radius: 10px;
  border: 1px solid var(--p-content-border-color);
  background: color-mix(in srgb, var(--p-text-color) 2.5%, transparent);
}
.rpc-set-head {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--p-text-muted-color);
}
.rpc-hint {
  margin: 0;
  font-size: 0.78rem;
  line-height: 1.6;
  color: var(--p-text-muted-color);
}
.rpc-error {
  margin: 0;
  font-size: 0.78rem;
  color: var(--p-red-400);
}
.rpc-chip {
  all: unset;
  margin: 0 0.15rem;
  padding: 0 0.35rem;
  border-radius: 5px;
  font-family: var(--font-monospace);
  font-size: 0.72rem;
  cursor: pointer;
  color: var(--p-primary-color);
  background: color-mix(in srgb, var(--p-primary-color) 12%, transparent);
  &:hover {
    background: color-mix(in srgb, var(--p-primary-color) 22%, transparent);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
  }
}
.rpc-row {
  display: grid;
  grid-template-columns: 11rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
}
.rpc-row-label {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.82rem;
  i {
    color: var(--p-text-muted-color);
  }
}
.rpc-button-row {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  > .p-toggleswitch {
    margin-top: 0.3rem;
    flex-shrink: 0;
  }
}
.rpc-button-fields {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  &.two {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
    gap: 0.4rem;
  }
}
.rpc-url {
  font-size: 0.72rem;
  color: var(--p-text-muted-color);
}
</style>
