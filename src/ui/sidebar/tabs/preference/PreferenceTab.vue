<script setup lang="ts">
import { currentLocaleItem, localeItemList, localeOptNotMatch, localeOptRef, t } from '@i18n'
import { useLocalStorage } from '@vueuse/core'
import { shallowRef, watch } from 'vue'

import { compatibilityMap } from '@core/compat'
import { type PreferenceSchema, getDefaultPref } from '@core/pref'
import type { SpectrogramColor } from '@core/spectrogram/colors'
import { THEME_ACCENTS, THEME_ACCENT_LABELS, type ThemeAccent } from '@core/theme'

import { usePrefStore, useRuntimeStore, useStaticStore } from '@states/stores'

import LintRulesPref from './LintRulesPref.vue'
import PrefItem from './PrefItem.vue'
import PrefNumberItem from './PrefNumberItem.vue'
import PrefSwitchItem from './PrefSwitchItem.vue'
import TranslateKeysPref from './TranslateKeysPref.vue'
import AnimatedFold from '@ui/components/AnimatedFold.vue'
import PreviewOptions from '@ui/editor/preview/PreviewOptions.vue'
import { Button, InputText, Select } from 'primevue'

const tt = t.sidebar.preference

const prefTabs = [
  { key: 'general', icon: 'mdi mdi-tune-variant', label: tt.tabs.general() },
  { key: 'appearance', icon: 'mdi mdi-palette-outline', label: tt.tabs.appearance() },
  { key: 'editing', icon: 'mdi mdi-pencil-outline', label: tt.tabs.editing() },
  { key: 'preview', icon: 'mdi mdi-play-box-outline', label: tt.tabs.preview() },
  { key: 'linter', icon: 'mdi mdi-check-decagram-outline', label: tt.tabs.linter() },
  { key: 'services', icon: 'mdi mdi-connection', label: tt.tabs.services() },
  { key: 'about', icon: 'mdi mdi-information-outline', label: tt.tabs.about() },
] as const
type PrefTabKey = (typeof prefTabs)[number]['key']
const prefTab = useLocalStorage<PrefTabKey>('folk-settings-tab', 'general')
if (!prefTabs.some((x) => x.key === prefTab.value)) prefTab.value = 'general'

const prefStore = usePrefStore()
const staticStore = useStaticStore()
const runtimeStore = useRuntimeStore()

async function handleReset() {
  const confirmed = await staticStore.waitForConfirmHook?.({
    header: tt.resetConfirm.header(),
    message: tt.resetConfirm.message(),
    acceptLabel: tt.resetConfirm.action(),
    acceptIcon: 'mdi mdi-restore',
  })
  if (!confirmed) return
  const defaultPrefs = getDefaultPref()
  for (const [_key, value] of Object.entries(defaultPrefs)) {
    const key = _key as keyof PreferenceSchema
    ;(prefStore as any)[key] = value
  }
}

const isDesktopApp = '__TAURI_INTERNALS__' in window
function openReleases() {
  window.open(`${__REPO_URL__}/releases`, '_blank')
}

function openGithubRepo() {
  window.open(__REPO_URL__, '_blank')
}
const displayName = __APP_DISPLAY_NAME__

const selectedLanguageItem = shallowRef(currentLocaleItem)
watch(selectedLanguageItem, (val) => {
  if (!val) return
  localeOptRef.value = val.code
})

const specStyleOptns = [
  { label: 'Bars', value: 'bars' },
  { label: 'Spectrogram', value: 'spectrogram' },
]
const so = t.spectrogram.options
const specScaleOptns = [
  { label: so.linear(), value: 'linear' },
  { label: so.log(), value: 'log' },
  { label: so.mel(), value: 'mel' },
]
const specTopOptns = [
  { label: so.full(), value: 'full' },
  { label: so.voice(), value: 'voice' },
]
const specFollowOptns = [
  { label: so.off(), value: 'off' },
  { label: so.page(), value: 'page' },
  { label: so.centre(), value: 'smooth' },
]
const specColorOptns = [
  { label: 'Amber', value: 'amber' },
  { label: 'Icy Blue', value: 'icyBlue' },
  { label: 'Inferno', value: 'inferno' },
  { label: 'Cubehelix', value: 'cubehelix' },
  { label: 'Viridis', value: 'viridis' },
  { label: 'Gray', value: 'gray' },
]
const selectedSpecColorOptn = shallowRef(
  (() => {
    if (typeof prefStore.spectrogramColor === 'string')
      return (
        specColorOptns.find((opt) => opt.value === prefStore.spectrogramColor) ?? specColorOptns[0]
      )
  })(),
)
watch(selectedSpecColorOptn, (val) => {
  if (!val) return
  prefStore.spectrogramColor = val.value as SpectrogramColor
})

const themeModeOptns = [
  { label: 'System', value: 'system' },
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
]
const selectedThemeModeOptn = shallowRef(
  themeModeOptns.find((opt) => opt.value === prefStore.themeMode) ?? themeModeOptns[0],
)
watch(selectedThemeModeOptn, (val) => {
  if (!val) return
  prefStore.themeMode = val.value as PreferenceSchema['themeMode']
})

const themeAccentOptns = THEME_ACCENTS.map((accent) => ({
  accent,
  label: THEME_ACCENT_LABELS[accent],
}))
function selectAccent(accent: ThemeAccent) {
  prefStore.themeAccent = accent
}
</script>

<template>
  <div class="pref-panel">
    <nav class="pref-tabs" role="tablist" :aria-label="tt.header()">
      <button
        v-for="tab in prefTabs"
        :key="tab.key"
        role="tab"
        class="pref-tab"
        :class="{ active: prefTab === tab.key }"
        :aria-selected="prefTab === tab.key"
        @click="prefTab = tab.key"
      >
        <i :class="tab.icon" />
        {{ tab.label }}
      </button>
    </nav>

    <div v-if="prefTab === 'general'" class="pref-grid">
      <PrefItem :label="tt.items.language()" :desc="tt.items.languageDesc()">
        <Select
          v-model="selectedLanguageItem"
          :options="localeItemList"
          optionLabel="name"
          size="small"
        />
      </PrefItem>
      <PrefSwitchItem pref-key="autoSaveEnabled" :disabled="!compatibilityMap.fileSystem" />
      <PrefNumberItem
        pref-key="autoSaveIntervalMinutes"
        :disabled="!compatibilityMap.fileSystem || !prefStore.autoSaveEnabled"
        :min="1"
        :max="60"
      />
      <PrefNumberItem pref-key="maxUndoSteps" :min="1" :max="5000" placeholder="100" />
      <PrefSwitchItem pref-key="packAudioToProject" />
      <PrefSwitchItem pref-key="ttmlAsDefault" />
      <PrefSwitchItem pref-key="askPermissionOnOpen" />
      <PrefSwitchItem v-if="isDesktopApp" pref-key="highPerformanceMode" />
      <PrefSwitchItem v-if="isDesktopApp" pref-key="discordRichPresenceEnabled" />
      <PrefItem
        v-else
        :label="tt.items.discordRichPresenceEnabled()"
        :desc="tt.items.discordRichPresenceWebHint()"
      >
        <Button
          size="small"
          severity="secondary"
          icon="mdi mdi-download"
          :aria-label="tt.items.discordRichPresenceDownload()"
          v-tooltip.left="tt.items.discordRichPresenceDownload()"
          @click="openReleases"
        />
      </PrefItem>
      <PrefSwitchItem pref-key="notifyCompatIssuesOnStartup" />
      <PrefItem :label="tt.items.compatibilityReport()" :desc="tt.items.compatibilityReportDesc()">
        <Button
          size="small"
          severity="secondary"
          :label="tt.items.compatibilityReportAction()"
          @click="runtimeStore.dialogShown.compatibility = !runtimeStore.dialogShown.compatibility"
        />
      </PrefItem>
      <AnimatedFold :folded="!localeOptNotMatch" class="pref-wide">
        <div class="refresh-tip p-color-warn">
          <i class="mdi mdi-refresh"></i>
          {{ tt.refreshToTakeEffect() }}
        </div>
      </AnimatedFold>
      <PrefItem :label="tt.items.resetAll()" :desc="tt.items.resetAllDesc()" wide>
        <Button
          size="small"
          severity="danger"
          variant="outlined"
          :label="tt.items.resetAllAction()"
          icon="mdi mdi-restore"
          @click="handleReset"
        />
      </PrefItem>
    </div>

    <div v-else-if="prefTab === 'appearance'" class="pref-grid">
      <PrefItem label="Theme" desc="Follow the system, or force light/dark mode">
        <Select
          v-model="selectedThemeModeOptn"
          :options="themeModeOptns"
          optionLabel="label"
          size="small"
        />
      </PrefItem>
      <PrefItem label="Accent color" desc="Pick a basic accent color theme for the app">
        <div class="theme-accent-swatches">
          <button
            v-for="optn in themeAccentOptns"
            :key="optn.accent"
            class="theme-accent-swatch"
            :class="[
              `theme-swatch-${optn.accent}`,
              { selected: prefStore.themeAccent === optn.accent },
            ]"
            :title="optn.label"
            :aria-label="optn.label"
            @click="selectAccent(optn.accent)"
          ></button>
        </div>
      </PrefItem>
      <PrefItem :label="tt.items.spectrogramStyle()" :desc="tt.items.spectrogramStyleDesc()">
        <Select
          v-model="prefStore.spectrogramStyle"
          :options="specStyleOptns"
          optionLabel="label"
          optionValue="value"
          size="small"
        />
      </PrefItem>
      <PrefItem :label="tt.items.spectrogramColor()" :desc="tt.items.spectrogramColorDesc()">
        <Select
          v-model="selectedSpecColorOptn"
          :options="specColorOptns"
          optionLabel="label"
          size="small"
        />
      </PrefItem>
      <PrefItem :label="tt.items.spectrogramScale()" :desc="tt.items.spectrogramScaleDesc()">
        <Select
          v-model="prefStore.spectrogramFrequencyScale"
          :options="specScaleOptns"
          optionLabel="label"
          optionValue="value"
          size="small"
        />
      </PrefItem>
      <PrefItem :label="tt.items.spectrogramTop()" :desc="tt.items.spectrogramTopDesc()">
        <Select
          v-model="prefStore.spectrogramTopFrequency"
          :options="specTopOptns"
          optionLabel="label"
          optionValue="value"
          size="small"
        />
      </PrefItem>
      <PrefSwitchItem pref-key="spectrogramLanes" />
      <PrefItem :label="tt.items.spectrogramFollow()" :desc="tt.items.spectrogramFollowDesc()">
        <Select
          v-model="prefStore.spectrogramFollow"
          :options="specFollowOptns"
          optionLabel="label"
          optionValue="value"
          size="small"
        />
      </PrefItem>
    </div>

    <div v-else-if="prefTab === 'editing'" class="pref-grid">
      <PrefItem :label="tt.items.keyBinding()" :desc="tt.items.keyBindingDesc()">
        <Button
          size="small"
          severity="secondary"
          :label="tt.items.keyBindingAction()"
          icon="mdi mdi-keyboard-outline"
          @click="runtimeStore.dialogShown.keyBinding = !runtimeStore.dialogShown.keyBinding"
        />
      </PrefItem>
      <PrefSwitchItem pref-key="macStyleShortcuts" />
      <PrefNumberItem pref-key="audioSeekingStepMs" :min="100" :max="20000" placeholder="5,000" />
      <PrefNumberItem pref-key="globalLatencyMs" placeholder="0" :min="-5000" :max="5000" />
      <PrefSwitchItem pref-key="swapTranslateRoman" />
      <PrefSwitchItem pref-key="hideTranslateRoman" />
      <PrefSwitchItem pref-key="sylRomanEnabled" />
      <PrefSwitchItem pref-key="allowConsecutiveBackgroundLines" />
      <PrefSwitchItem pref-key="alwaysIgnoreBackground" />
      <PrefSwitchItem pref-key="hideLineTiming" />
      <PrefSwitchItem pref-key="highlightSelectedLineOnProgress" />
    </div>

    <div v-else-if="prefTab === 'preview'" class="pref-grid">
      <div class="pref-item pref-wide pref-preview-options">
        <PreviewOptions />
      </div>
    </div>

    <div v-else-if="prefTab === 'linter'" class="pref-grid">
      <PrefSwitchItem pref-key="lintEnabled" />
      <PrefSwitchItem pref-key="lintInlineHints" :disabled="!prefStore.lintEnabled" />
      <LintRulesPref v-if="prefStore.lintEnabled" class="pref-wide" />
    </div>

    <div v-else-if="prefTab === 'services'" class="pref-grid">
      <PrefItem
        :label="tt.items.spotMatchProxy()"
        :desc="tt.items.spotMatchProxyDesc()"
        for="spotMatchProxy"
        wide
        stacked
      >
        <InputText
          id="spotMatchProxy"
          v-model.trim="prefStore.spotMatchProxy"
          placeholder="https://corsproxy.io/?url="
          size="small"
          fluid
        />
      </PrefItem>
      <TranslateKeysPref />
    </div>

    <div v-else class="pref-grid">
      <PrefItem :label="tt.items.aboutApp(displayName)" :desc="tt.items.aboutAppDesc()" wide>
        <Button
          size="small"
          severity="secondary"
          :label="tt.items.aboutAppAction()"
          icon="mdi mdi-information-outline"
          @click="runtimeStore.dialogShown.about = !runtimeStore.dialogShown.about"
        />
      </PrefItem>
      <PrefItem :label="tt.items.githubRepo()" :desc="tt.items.githubRepoDesc()" wide>
        <Button
          size="small"
          severity="secondary"
          :label="tt.items.githubRepoAction()"
          icon="pi pi-github"
          @click="openGithubRepo()"
        />
      </PrefItem>
    </div>
  </div>
</template>

<style lang="scss">
.pref-panel {
  padding: 0 0.9rem 1.5rem;
}
.pref-tabs {
  position: sticky;
  // The panel has 0.8rem of padding above; stick over it so cards never show above the bar
  top: -0.8rem;
  margin-top: -0.8rem !important;
  padding-top: 0.95rem !important;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  // Same background as the side panel, so the bar blends in and only hides cards scrolled under it
  margin: 0 -0.25rem;
  padding: 0.15rem 0.25rem 0.7rem;
  background: var(--global-background);
  border-bottom: 1px solid var(--p-content-border-color);
  margin-bottom: 0.7rem;
}
.pref-tab {
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.65rem;
  border-radius: 7px;
  font-size: 0.85rem;
  color: var(--p-text-muted-color);
  cursor: pointer;
  transition:
    background-color 0.15s,
    color 0.15s;
  i {
    font-size: 1rem;
  }
  &:hover {
    color: var(--p-text-color);
    background: color-mix(in srgb, var(--p-text-color) 6%, transparent);
  }
  &.active {
    color: var(--p-primary-color);
    background: color-mix(in srgb, var(--p-primary-color) 13%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--p-primary-color) 45%, transparent);
  }
  &:focus-visible {
    outline: 2px solid var(--p-primary-color);
    outline-offset: 1px;
  }
}
.pref-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
  gap: 0.45rem;
  animation: fade 0.2s;
}
.pref-wide {
  grid-column: 1 / -1;
}
.pref-item.pref-preview-options {
  display: block;
}
.refresh-tip {
  font-size: 0.9rem;
}
.theme-accent-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
@each $accent in (emerald, blue, violet, rose, amber, teal) {
  .theme-swatch-#{$accent} {
    background-color: var(--p-#{$accent}-500);
    --swatch-color: var(--p-#{$accent}-500);
  }
}
</style>
