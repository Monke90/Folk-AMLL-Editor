<template>
  <header class="titlebar" :data-tauri-drag-region="isDesktopApp || undefined">
    <div class="tb-side tb-left" :data-tauri-drag-region="isDesktopApp || undefined">
      <div class="tb-open">
        <button
          type="button"
          class="tb-open-main"
          :disabled="openWorking"
          @click="handleOpenClick"
          v-tooltip="tipHotkey(tt.openTip(), 'open')"
        >
          <TitlebarIcon :name="openWorking ? 'refresh' : 'folder'" :class="{ spin: openWorking }" />
          <span>{{ tt.open() }}</span>
        </button>
        <span class="tb-open-divider" aria-hidden="true"></span>
        <button
          type="button"
          class="tb-open-drop"
          :aria-label="tt.openTip()"
          aria-haspopup="true"
          @click="toggleMenu('open', $event)"
        >
          <TitlebarIcon name="chevron" />
        </button>
      </div>

      <div class="tb-tools" role="toolbar">
        <button
          v-for="tool in tools"
          :key="tool.key"
          type="button"
          class="tb-tool"
          :class="{ open: tool.menu ? openedMenu === tool.menu : tool.active?.() }"
          :aria-label="tool.label"
          :aria-haspopup="tool.menu ? 'true' : undefined"
          :aria-pressed="tool.menu ? undefined : tool.active?.()"
          @click="tool.menu ? toggleMenu(tool.menu, $event) : tool.onClick?.()"
        >
          <TitlebarIcon :name="tool.icon" />
          <span class="tb-tool-label">{{ tool.label }}</span>
        </button>
      </div>

      <TieredMenu
        v-for="menu in menus"
        :key="menu.key"
        :ref="(el) => (menuRefs[menu.key] = el as MenuInstance)"
        :model="menu.items"
        popup
        @show="openedMenu = menu.key"
        @hide="openedMenu === menu.key && (openedMenu = null)"
      >
        <template #item="{ item, props }">
          <TieredMenuItem :item="item" :binding="props" />
        </template>
      </TieredMenu>

      <span class="tb-sep" aria-hidden="true"></span>

      <div class="filename-section" :data-tauri-drag-region="isDesktopApp || undefined">
        <input
          v-if="renaming"
          ref="renameInput"
          class="filename-input"
          v-model="renameDraft"
          :aria-label="tt.rename()"
          spellcheck="false"
          @keydown.enter.prevent="commitRename"
          @keydown.esc.prevent="renaming = false"
          @blur="commitRename"
        />
        <div v-else class="filename-text" @dblclick="startRename" v-tooltip="tt.renameTip()">
          <span class="name">{{ filename }}</span
          ><span class="asterisk" v-if="isDirty"></span>
        </div>
      </div>

      <div class="tb-issues">
        <button
          class="tb-issue warning"
          v-tooltip="tt.issues.warnings(runtimeStore.lintCounts.warning)"
          @click="openLint('warning')"
        >
          <TitlebarIcon name="warning" />{{ runtimeStore.lintCounts.warning }}
        </button>
        <span class="tb-issue-dot" aria-hidden="true"></span>
        <button
          class="tb-issue error"
          v-tooltip="tt.issues.errors(runtimeStore.lintCounts.error)"
          @click="openLint('error')"
        >
          <TitlebarIcon name="error" />{{ runtimeStore.lintCounts.error }}
        </button>
        <span class="tb-issue-dot" aria-hidden="true"></span>
        <button
          class="tb-issue info"
          v-tooltip="tt.issues.info(runtimeStore.lintCounts.info)"
          @click="openLint('info')"
        >
          <TitlebarIcon name="info" />{{ runtimeStore.lintCounts.info }}
        </button>
      </div>
    </div>

    <div class="tb-center" :data-tauri-drag-region="isDesktopApp || undefined">
      <ViewSwitcher />
    </div>

    <div class="tb-side tb-right" :data-tauri-drag-region="isDesktopApp || undefined">
      <AccountButton />
      <div class="tb-timer" v-tooltip="tt.timerTip()">
        <TitlebarIcon name="clock" />
        <span>{{ elapsed }}</span>
      </div>
      <WindowControls v-if="isDesktopApp" />
    </div>
  </header>
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { useNow } from '@vueuse/core'
import { computed, nextTick, reactive, ref, useTemplateRef } from 'vue'

import { compatibilityMap } from '@core/compat'
import { fileState as FS } from '@core/file'
import { emitGlobalKeyboard, getHotkeyStr, useGlobalKeyboard } from '@core/hotkey'

import { editActions } from '@states/services/editActions'
import { editHistory } from '@states/services/history'
import { lintService } from '@states/services/lint'
import { reviewService } from '@states/services/review'
import { usePrefStore, useRuntimeStore } from '@states/stores'

import { tipHotkey } from '@utils/generateTooltip'

import { SidebarKey } from '@ui/sidebar'

import AccountButton from './AccountButton.vue'
import TitlebarIcon, { type TitlebarIconName } from './TitlebarIcon.vue'
import ViewSwitcher from './ViewSwitcher.vue'
import WindowControls from './WindowControls.vue'
import TieredMenuItem from '@ui/components/TieredMenuItem.vue'
import { TieredMenu, useToast } from 'primevue'
import type { MenuItem } from 'primevue/menuitem'

import { useTitlebarFileLogics } from './fileLogics'

const tt = t.titlebar

// True inside the Tauri desktop app, which has no native title bar and needs its own window buttons
const isDesktopApp = '__TAURI_INTERNALS__' in window

const { displayFilenameComputed: filename, openedAtComputed: openedAt } = FS
const { isDirty } = editHistory

const runtimeStore = useRuntimeStore()

// Double-click the file name to rename the project
const renaming = ref(false)
const renameDraft = ref('')
const renameInput = useTemplateRef('renameInput')
function startRename() {
  renameDraft.value = filename.value.replace(/\.(ttml|alp)$/i, '')
  renaming.value = true
  nextTick(() => {
    renameInput.value?.focus()
    renameInput.value?.select()
  })
}
function commitRename() {
  if (!renaming.value) return
  renaming.value = false
  if (renameDraft.value.trim()) FS.renameFile(renameDraft.value)
}

const openWorking = ref(false)
const saveWorking = ref(false)

const {
  handleSaveClick,
  handleOpenClick,
  handleSaveAsClick,
  handleCreateBlankProject,
  handleExportToClipboard,
  handleImportFromClipboard,
  openMenuItems,
} = useTitlebarFileLogics({
  openWorking,
  saveWorking,
})

// ---- Menus: the Open arrow and the Edit, Tools and Help buttons each open one ----
type MenuKey = 'open' | 'edit' | 'tools' | 'help'
type MenuInstance = InstanceType<typeof TieredMenu> | null
const menuRefs = reactive<Partial<Record<MenuKey, MenuInstance>>>({})
const openedMenu = ref<MenuKey | null>(null)
function toggleMenu(key: MenuKey, event: Event) {
  menuRefs[key]?.toggle(event)
}

const toggleDialog = (key: keyof typeof runtimeStore.dialogShown) => () =>
  (runtimeStore.dialogShown[key] = !runtimeStore.dialogShown[key])
const openLint = (kind: 'error' | 'warning' | 'info') => {
  lintService.filter.value = kind
  runtimeStore.dialogShown.lint = true
}

const tm = tt.menu
const prefStore = usePrefStore()
const toast = useToast()
const hasSelectedWords = computed(() => runtimeStore.selectedSyllables.size > 0)

function syncLineTimes() {
  const changed = editActions.syncLineTimestamps()
  toast.add({
    severity: 'success',
    summary: tm.syncLineTimesDone(),
    detail: tm.syncLineTimesDetail(changed),
    life: 3000,
  })
}
function autoDuet() {
  const plan = editActions.planAutoDuet()
  if (plan.singers.length < 2) {
    toast.add({
      severity: 'info',
      summary: tm.autoDuetNone(),
      detail: tm.autoDuetNoneDetail(),
      life: 6000,
    })
    return
  }
  editActions.applyAutoDuet(plan, true)
  toast.add({
    severity: 'success',
    summary: tm.autoDuetDone(),
    detail: tm.autoDuetDetail(
      plan.singers[0]!,
      plan.duetLines.length,
      plan.singers.slice(1).join(', '),
      plan.headers.length,
    ),
    life: 6000,
  })
}
const openUrl = (url: string) => () => window.open(url, '_blank', 'noopener')

const editMenuItems = computed<MenuItem[]>(() => [
  {
    label: tt.undo(),
    icon: 'mdi mdi-undo',
    command: () => editHistory.undo(),
    disabled: !editHistory.undoable.value,
    tip: getHotkeyStr('undo'),
  },
  {
    label: tt.redo(),
    icon: 'mdi mdi-redo',
    command: () => editHistory.redo(),
    disabled: !editHistory.redoable.value,
    tip: getHotkeyStr('redo'),
  },
  { separator: true },
  {
    label: tm.find(),
    icon: 'mdi mdi-magnify',
    command: () => emitGlobalKeyboard('find'),
    tip: getHotkeyStr('find'),
  },
  {
    label: tm.replace(),
    icon: 'mdi mdi-find-replace',
    command: () => emitGlobalKeyboard('replace'),
    tip: getHotkeyStr('replace'),
  },
  { separator: true },
  {
    label: tm.selectAllLines(),
    icon: 'mdi mdi-select-all',
    command: editActions.selectAllLines,
    tip: getHotkeyStr('selectAllLines'),
  },
  {
    label: tm.deselectAll(),
    icon: 'mdi mdi-select-off',
    command: editActions.deselectAll,
    disabled: !runtimeStore.selectedLines.size && !hasSelectedWords.value,
  },
  {
    label: tm.invertSelection(),
    icon: 'mdi mdi-select-inverse',
    command: editActions.invertLineSelection,
  },
  {
    label: tm.selectMatching(),
    icon: 'mdi mdi-select-search',
    command: editActions.selectMatchingWords,
    disabled: !hasSelectedWords.value,
  },
  {
    label: tm.deleteWords(),
    icon: 'mdi mdi-delete-outline',
    command: editActions.deleteSelectedWords,
    disabled: !hasSelectedWords.value,
    tip: getHotkeyStr('delete'),
  },
  { separator: true },
  {
    label: tm.timeShift(),
    icon: 'mdi mdi-timeline-clock-outline',
    command: toggleDialog('batchTimeShift'),
    tip: getHotkeyStr('batchTimeShift'),
  },
  {
    label: tm.timeStretch(),
    icon: 'mdi mdi-arrow-expand-horizontal',
    command: toggleDialog('timeStretch'),
  },
  { separator: true },
  {
    label: tm.editMetadata(),
    icon: 'mdi mdi-tag-multiple-outline',
    command: () => runtimeStore.toogleSidebar(SidebarKey.Metadata),
    tip: getHotkeyStr('metadata'),
  },
])

const toolsMenuItems = computed<MenuItem[]>(() => [
  {
    label: tm.autoSegment(),
    icon: 'mdi mdi-format-letter-spacing',
    command: () => runtimeStore.toogleSidebar(SidebarKey.SplitText),
    tip: getHotkeyStr('batchSplitText'),
  },
  {
    label: tm.syncLineTimes(),
    icon: 'mdi mdi-format-align-justify',
    command: syncLineTimes,
  },
  {
    label: tm.autoDuet(),
    icon: 'mdi mdi-account-multiple-outline',
    command: autoDuet,
  },
  { separator: true },
  {
    label: tm.timeShift(),
    icon: 'mdi mdi-timeline-clock-outline',
    command: toggleDialog('batchTimeShift'),
    tip: getHotkeyStr('batchTimeShift'),
  },
  {
    label: tm.timeStretch(),
    icon: 'mdi mdi-arrow-expand-horizontal',
    command: toggleDialog('timeStretch'),
  },
  { separator: true },
  {
    label: tm.reviewTTML(),
    icon: 'mdi mdi-clipboard-check-outline',
    command: () => reviewService.enter(),
  },
  {
    label: tm.spellCheck(),
    icon: `mdi ${prefStore.spellCheckEnabled ? 'mdi-checkbox-marked-outline' : 'mdi-checkbox-blank-outline'}`,
    command: () => (prefStore.spellCheckEnabled = !prefStore.spellCheckEnabled),
  },
  { separator: true },
  {
    label: tm.translate(),
    icon: 'mdi mdi-translate',
    command: toggleDialog('translate'),
  },
  {
    label: t.genius.toggle(),
    icon: 'mdi mdi-text-box-search-outline',
    command: () => {
      prefStore.previewDock = false
      prefStore.geniusPanel = !prefStore.geniusPanel
    },
  },
  {
    label: tm.spotMatch(),
    icon: 'mdi mdi-spotify',
    command: toggleDialog('spotMatch'),
  },
  {
    label: tm.getSong(),
    icon: 'mdi mdi-music-box-outline',
    command: toggleDialog('getSong'),
  },
  {
    label: tm.checklist(),
    icon: 'mdi mdi-playlist-check',
    command: toggleDialog('checklist'),
  },
  {
    label: tm.latencyTest(),
    icon: 'mdi mdi-timer-music-outline',
    command: toggleDialog('latencyTest'),
  },
])

const helpMenuItems = computed<MenuItem[]>(() => [
  {
    label: tm.startGuide(),
    icon: 'mdi mdi-map-marker-path',
    command: toggleDialog('startGuide'),
  },
  {
    label: tm.shortcuts(),
    icon: 'mdi mdi-keyboard-outline',
    command: toggleDialog('keyBinding'),
  },
  { separator: true },
  {
    label: tm.github(),
    icon: 'mdi mdi-github',
    command: openUrl(__REPO_URL__),
  },
  {
    label: tm.spicyGuides(),
    icon: 'mdi mdi-book-open-variant-outline',
    command: openUrl('https://guides.spicylyrics.org/s/guides'),
  },
  ...(isDesktopApp
    ? []
    : [
        {
          label: tm.downloadApp(),
          icon: 'mdi mdi-download-outline',
          command: openUrl(`${__REPO_URL__}/releases/latest`),
        },
      ]),
  {
    label: tm.changelog(),
    icon: 'mdi mdi-update',
    command: () => runtimeStore.openSidebar(SidebarKey.Changelog),
  },
])

const menus = computed(() => [
  { key: 'open' as const, items: openMenuItems.value },
  { key: 'edit' as const, items: editMenuItems.value },
  { key: 'tools' as const, items: toolsMenuItems.value },
  { key: 'help' as const, items: helpMenuItems.value },
])

// Edit, Tools and Help open a menu; Settings opens the preferences panel directly and stays
// highlighted while it is open
interface ToolButton {
  key: string
  label: string
  icon: TitlebarIconName
  menu?: MenuKey
  onClick?: () => void
  active?: () => boolean
}
const tools: ToolButton[] = [
  { key: 'edit', label: tt.editMenu(), icon: 'edit', menu: 'edit' },
  { key: 'tools', label: tt.toolsMenu(), icon: 'tools', menu: 'tools' },
  { key: 'help', label: tt.helpMenu(), icon: 'help', menu: 'help' },
  {
    key: 'settings',
    label: tt.settings(),
    icon: 'settings',
    onClick: () => runtimeStore.toogleSidebar(SidebarKey.Preference),
    active: () => runtimeStore.openedSidebars.includes(SidebarKey.Preference),
  },
]

// ---- Timer: time spent on the current file, from when it was opened or created ----
const now = useNow({ interval: 1000 })
const elapsed = computed(() => {
  const total = Math.max(0, Math.floor((now.value.getTime() - openedAt.value) / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = String(total % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
})

useGlobalKeyboard('preferences', () => runtimeStore.toogleSidebar(SidebarKey.Preference))
useGlobalKeyboard('batchSplitText', () => runtimeStore.toogleSidebar(SidebarKey.SplitText))
useGlobalKeyboard('metadata', () => runtimeStore.toogleSidebar(SidebarKey.Metadata))
useGlobalKeyboard('save', handleSaveClick)
if (compatibilityMap.fileSystem) useGlobalKeyboard('saveAs', handleSaveAsClick)
useGlobalKeyboard('open', handleOpenClick)
useGlobalKeyboard('new', handleCreateBlankProject)
useGlobalKeyboard('exportToClipboard', handleExportToClipboard)
useGlobalKeyboard('importFromClipboard', handleImportFromClipboard)
</script>

<style lang="scss">
// Every color here comes from the theme (accent, surfaces, text, borders), so the bar follows
// the accent color picked in Preferences and the light or dark mode.
.titlebar {
  // Height of the icon group, the view switcher and the timer (Open is a little taller), and
  // one inset for the highlights inside them
  --tb-h: 2.5rem;
  --tb-open-h: 2.85rem;
  --tb-inset: 3px;
  --tb-accent: var(--p-primary-color);
  --tb-pill: var(--p-content-background);
  --tb-border: var(--p-content-border-color);
  --tb-sep: color-mix(in srgb, var(--p-text-color) 14%, transparent);
  // Opaque accent tints, so the tools icon's gap can be painted in exactly this color
  --tb-accent-bg: color-mix(in srgb, var(--tb-accent) 14%, var(--tb-pill));
  --tb-accent-border: color-mix(in srgb, var(--tb-accent) 45%, var(--tb-border));

  // The switcher sits in the exact middle while both sides fit; when the left side needs
  // more room it moves right instead of covering the file name or the counts
  display: grid;
  grid-template-columns: minmax(min-content, 1fr) auto minmax(min-content, 1fr);
  align-items: center;
  gap: 1rem;
  // #app pads its top edge too; cancel that here so the space above the controls matches the
  // space below them
  margin: -0.5rem 0 0;
  padding: 0.3rem 1rem;
  border-bottom: 1px solid var(--p-content-border-color);
  white-space: pre;
  color: var(--p-text-color);

  // Only this bar's own buttons; the view switcher and window controls style theirs
  .tb-open button,
  .tb-tool {
    all: unset;
    box-sizing: border-box;
    cursor: pointer;
    &:focus-visible {
      outline: 2px solid var(--tb-accent);
      outline-offset: 1px;
    }
    &:disabled {
      cursor: default;
      opacity: 0.6;
    }
  }

  .tb-side {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
  }
  .tb-right {
    justify-content: flex-end;
  }
  .tb-center {
    display: flex;
    justify-content: center;
  }

  // ---- Open, with its menu arrow behind a divider ----
  .tb-open {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    height: var(--tb-open-h);
    border: 1px solid var(--tb-accent-border);
    border-radius: 11px;
    background: var(--tb-accent-bg);
    overflow: hidden;
    .tb-open-main {
      display: flex;
      align-items: center;
      gap: 0.8rem;
      height: 100%;
      padding: 0 1.1rem 0 0.95rem;
      font-size: 1.05rem;
      font-weight: 600;
      .tb-icon {
        width: 1.35rem;
        height: 1.35rem;
        color: var(--tb-accent);
      }
    }
    .tb-open-divider {
      width: 1px;
      height: 1.4rem;
      background: var(--tb-accent-border);
    }
    .tb-open-drop {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 2.35rem;
      height: 100%;
      color: var(--tb-accent);
      .tb-icon {
        width: 1rem;
        height: 1rem;
      }
    }
    .tb-open-main:hover:not(:disabled),
    .tb-open-drop:hover {
      background: color-mix(in srgb, var(--tb-accent) 10%, transparent);
    }
  }

  // ---- Edit, Tools and Help: icons whose label slides out on hover ----
  .tb-tools {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    height: var(--tb-h);
    padding: var(--tb-inset);
    border: 1px solid var(--tb-border);
    border-radius: 11px;
    background: var(--tb-pill);
  }
  .tb-tool {
    --tb-knock: var(--tb-pill);
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    min-width: 2.6rem;
    padding: 0 0.7rem;
    border-radius: 8px;
    color: var(--tb-accent);
    transition: background-color 0.18s;
    .tb-tool-label {
      display: inline-block;
      max-width: 0;
      overflow: hidden;
      opacity: 0;
      transform: translateX(-0.5rem);
      color: var(--p-text-color);
      font-size: 0.92rem;
      font-weight: 500;
      transition:
        max-width 0.22s ease,
        opacity 0.18s ease,
        transform 0.22s ease,
        margin-left 0.22s ease;
    }
    & + .tb-tool::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0.45rem;
      bottom: 0.45rem;
      width: 1px;
      background: var(--tb-sep);
    }
    &:hover,
    &:focus-visible,
    &.open {
      --tb-knock: var(--tb-accent-bg);
      background: var(--tb-accent-bg);
      .tb-tool-label {
        max-width: 6rem;
        opacity: 1;
        transform: none;
        margin-left: 0.5rem;
      }
    }
    // The divider next to a highlighted button would cut into its background
    &:hover::before,
    &.open::before,
    &:hover + .tb-tool::before,
    &.open + .tb-tool::before {
      opacity: 0;
    }
  }

  .tb-sep {
    flex-shrink: 0;
    width: 1px;
    height: 1.75rem;
    background: var(--tb-sep);
  }

  // ---- File name (double-click to rename) ----
  .filename-section {
    display: flex;
    align-items: center;
    min-width: 0;
    flex: 0 1 auto;
    .filename-input {
      all: unset;
      box-sizing: border-box;
      width: 14rem;
      max-width: 100%;
      padding: 0.2rem 0.5rem;
      border: 1px solid var(--tb-accent);
      border-radius: 8px;
      background: var(--tb-pill);
      color: var(--p-text-color);
      font-size: 0.95rem;
    }
    .filename-text {
      display: flex;
      align-items: center;
      min-width: 0;
      cursor: text;
      line-height: 1.2;
      user-select: none;
      .name {
        max-width: 16rem;
        overflow: hidden;
        text-overflow: ellipsis;
        font-size: 0.98rem;
        font-weight: 600;
      }
      // Unsaved changes
      .asterisk {
        flex-shrink: 0;
        width: 0.45rem;
        height: 0.45rem;
        margin-left: 0.45rem;
        border-radius: 50%;
        background: var(--tb-accent);
      }
    }
    @media (display-mode: standalone) {
      display: none;
    }
  }

  // ---- Lint counts ----
  .tb-issues {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    gap: 0.4rem;
    font-size: 0.9rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    .tb-issue {
      all: unset;
      display: flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.15rem 0.2rem;
      border-radius: 5px;
      cursor: pointer;
      &:hover {
        background: color-mix(in srgb, currentColor 12%, transparent);
      }
      &:focus-visible {
        outline: 2px solid currentColor;
      }
      .tb-icon {
        width: 1.05rem;
        height: 1.05rem;
      }
    }
    .warning {
      color: light-dark(var(--p-amber-600), var(--p-amber-400));
    }
    .error {
      color: light-dark(var(--p-red-600), var(--p-red-400));
    }
    .info {
      color: light-dark(var(--p-blue-600), var(--p-blue-400));
    }
    .tb-issue-dot {
      width: 3px;
      height: 3px;
      border-radius: 50%;
      background: var(--p-text-muted-color);
      opacity: 0.6;
    }
  }

  // ---- Timer ----
  .tb-timer {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    height: var(--tb-h);
    padding: 0 0.9rem;
    border: 1px solid var(--tb-border);
    border-radius: 11px;
    background: var(--tb-pill);
    font-family: 'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace;
    font-size: 0.95rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    .tb-icon {
      color: var(--tb-accent);
    }
  }

  .spin {
    animation: tb-spin 1s linear infinite;
  }

  // Narrow windows: the file name shortens to make room, then the switcher drops its labels,
  // then the file name and issue counts go (the account button drops its badge at 1000px)
  @media screen and (max-width: 1000px) {
    grid-template-columns: minmax(0, 1fr) auto auto;
  }
  @media screen and (max-width: 900px) {
    .view-switcher .p-togglebutton-content > span {
      display: none;
    }
    // Beats the switcher's own padding rule
    .view-switcher.view-switcher.p-selectbutton {
      --p-togglebutton-content-padding: 0 0.75rem;
    }
  }
  @media screen and (max-width: 800px) {
    .filename-section,
    .tb-issues,
    .tb-sep {
      display: none;
    }
  }
  @media screen and (max-width: 720px) {
    gap: 0.6rem;
    padding-inline: 0.6rem;
    @media (max-width: 600px) {
      .tb-open-main > span {
        display: none;
      }
      .tb-open .tb-open-main {
        padding: 0 0.7rem;
      }
    }
  }
}
@keyframes tb-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
