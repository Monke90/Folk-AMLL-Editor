<template>
  <GlassBackground v-if="prefStore.themeStyle === 'glass'" />
  <div
    v-else-if="backdropImage"
    class="app-backdrop"
    aria-hidden="true"
    :style="{
      backgroundImage: `url(${JSON.stringify(backdropImage)})`,
      opacity: prefStore.appBackdropStrength / 100,
      filter: prefStore.appBackdropBlurPct
        ? `blur(${(prefStore.appBackdropBlurPct * BACKDROP_MAX_BLUR) / 100}px)`
        : undefined,
    }"
  ></div>
  <FontLoader />
  <DiscordPresence v-if="isDesktopApp" />
  <UpdatePrompt v-if="isDesktopApp" />
  <Titlebar />
  <ReviewView v-if="reviewService.open.value" />
  <div v-else class="workspace">
    <div class="workspace-main">
      <Ribbon v-if="!runtimeStore.isPreviewView" />
      <main>
        <KeepAlive>
          <Sidebar v-if="!runtimeStore.isPreviewView && runtimeStore.sidebarShown" />
        </KeepAlive>
        <div class="editor-shell">
          <ContentEditor v-if="runtimeStore.isContentView" />
          <TimingEditor v-else-if="runtimeStore.isTimingView" />
          <Preview v-else-if="runtimeStore.isPreviewView" />
        </div>
      </main>
    </div>
    <!-- Right column: runs from under the top bar to the player, beside the ribbon. The Time
         view's Now timing panel is moved in here too. Empty, it takes no room. -->
    <div id="right-rail" class="right-rail">
      <PreviewDock v-if="prefStore.previewDock && !runtimeStore.isPreviewView" />
      <GeniusPanel v-else-if="prefStore.geniusPanel && !runtimeStore.isPreviewView" />
    </div>
  </div>
  <Player />
  <DialogIndex />
  <LintHoverCard />
  <Toast />
  <ConfirmDialog />
  <!-- Keeps PrimeVue's text box styles loaded: editor rows use plain inputs with its classes -->
  <InputText class="style-preload" aria-hidden="true" tabindex="-1" style="display: none" />
</template>

<script setup lang="ts">
import { t } from '@i18n'
import { useMediaQuery } from '@vueuse/core'
import { onMounted, onUnmounted, watch } from 'vue'

import { fileState } from '@core/file'
import { applyAppTheme } from '@core/theme'
import { backdropImage } from '@core/theme/backdrop'
import { View } from '@core/types'
import { startUpdateChecks } from '@core/updater'

import { draftService } from '@states/services/draft'
import { editHistory } from '@states/services/history'
import { lintService } from '@states/services/lint'
import { reviewService } from '@states/services/review'
import { snapshotService } from '@states/services/snapshots'
import { useCoreStore, usePrefStore, useRuntimeStore, useStaticStore } from '@states/stores'

import { hasOverlayScrollbar } from '@utils/checkOverlayScrollbar'
import { isInputEl } from '@utils/isInputEl'

import DiscordPresence from './DiscordPresence.vue'
import GlassBackground from './GlassBackground.vue'
import UpdatePrompt from './UpdatePrompt.vue'
import FontLoader from './components/FontLoader.vue'
import DialogIndex from './dialogs/DialogIndex.vue'
import ContentEditor from './editor/content/Editor.vue'
import LintHoverCard from './editor/lint/LintHoverCard.vue'
import Preview from './editor/preview/Preview.vue'
import PreviewDock from './editor/preview/PreviewDock.vue'
import TimingEditor from './editor/timing/Editor.vue'
import GeniusPanel from './genius/GeniusPanel.vue'
import Player from './player/Player.vue'
import ReviewView from './review/ReviewView.vue'
import Ribbon from './ribbon/Ribbon.vue'
import Sidebar from './sidebar/Sidebar.vue'
import Titlebar from './titlebar/Titlebar.vue'
import {
  ConfirmDialog,
  InputText,
  Toast,
  type ToastMessageOptions,
  useConfirm,
  useToast,
} from 'primevue'

import {
  emitGlobalKeyboard,
  matchHotkeyInMap,
  parseKeyEvent,
  shouldEscapeInInput,
} from '../core/hotkey'
import { startFastTips } from './components/fastTip'

editHistory.init()
lintService.start()
startFastTips()
snapshotService.start()
editHistory.markSaved() // Empty state is considered saved
applyAppTheme()

const isDesktopApp = '__TAURI_INTERNALS__' in window
/** The background image's blur at 100 % */
const BACKDROP_MAX_BLUR = 48

const prefStore = usePrefStore()
const runtimeStore = useRuntimeStore()
const coreStore = useCoreStore()
const staticStore = useStaticStore()

const toast = useToast()
const notifier = (summary: string, detail: string, severity: ToastMessageOptions['severity']) =>
  toast.add({ severity, summary, detail, life: 3000 })

fileState.init(notifier)
// Autosave in the browser, and unsaved work from last time brought back
draftService.start()
void draftService
  .restore()
  .then(
    (name) =>
      name && notifier(t.file.restoredDraft(), t.file.restoredDraftDetail({ name }), 'info'),
  )

// Desktop app only: tell it whether to start with high performance settings (see main.rs)
if (isDesktopApp)
  watch(
    () => prefStore.highPerformanceMode,
    (on) => {
      ;(
        window as unknown as {
          __TAURI_INTERNALS__: { invoke: (cmd: string, args?: object) => Promise<unknown> }
        }
      ).__TAURI_INTERNALS__
        .invoke('set_high_performance', { enabled: on })
        .catch((e) => console.warn('High performance mode:', e))
    },
    { immediate: true },
  )

const isStandalone = useMediaQuery('(display-mode: standalone)')
watch(
  [isStandalone, fileState.displayFilenameComputed, editHistory.isDirty],
  ([standalone, filename, isDirty]) => {
    if (standalone && filename) {
      if (isDirty) filename += '*'
      document.title = filename
      // App name pre/suffix will be added by the browser
    } else document.title = __APP_DISPLAY_NAME__
  },
  { immediate: true },
)

const modalDialogActivated = () => document.querySelector('.p-dialog-mask.p-overlay-mask') !== null
const handleRootKeydown = (e: KeyboardEvent) => {
  const hotkey = parseKeyEvent(e)
  if (!hotkey) return
  if (e.target instanceof HTMLElement && e.target.closest('[disable-global-hotkeys]')) return
  if (shouldEscapeInInput(hotkey)) {
    if (e.target !== document.body && e.target instanceof HTMLInputElement) {
      if (isInputEl(e.target)) return
      // Special handling for checkbox: Enter to toggle,
      // since space is taken by audio play/pause
      if (e.code === 'Enter' && e.target.closest('input[type="checkbox"]')) {
        const checkbox = e.target as HTMLInputElement
        checkbox.click()
        e.preventDefault()
        return
      }
    }
  }
  if (modalDialogActivated()) return
  const command = matchHotkeyInMap(hotkey, prefStore.hotkeyMap)
  if (!command) return
  e.preventDefault()
  switch (command) {
    case 'undo': {
      editHistory.undo()
      break
    }
    case 'redo': {
      editHistory.redo()
      break
    }
    case 'switchToContent': {
      runtimeStore.currentView = View.Content
      break
    }
    case 'switchToTiming': {
      runtimeStore.currentView = View.Timing
      break
    }
    case 'switchToPreview': {
      runtimeStore.currentView = View.Preview
      break
    }
    case 'selectAllLines': {
      if (!runtimeStore.isContentView) break
      if (runtimeStore.selectedLines.size === coreStore.lyricLines.length) {
        runtimeStore.clearSelection()
      } else {
        runtimeStore.clearSelection()
        runtimeStore.addLineToSelection(...coreStore.lyricLines)
      }
      break
    }
    case 'selectAllSyls': {
      if (!runtimeStore.isContentView) break
      const lines = [...runtimeStore.selectedLines]
      for (const line of lines) {
        runtimeStore.addSylToSelection(...line.syllables)
      }
      break
    }
    default: {
      emitGlobalKeyboard(command)
      break
    }
  }
}

onMounted(startUpdateChecks)
onMounted(() => {
  window.addEventListener('keydown', handleRootKeydown)
})
onUnmounted(() => {
  window.removeEventListener('keydown', handleRootKeydown)
})

const confirm = useConfirm()
onMounted(() => {
  staticStore.waitForConfirmHook = (optn) =>
    new Promise((resolve) =>
      confirm.require({
        header: optn.header,
        message: optn.message,
        icon: `${optn.icon || 'pi pi-exclamation-triangle'} p-color-${optn.severity || 'danger'}`,
        rejectProps: {
          label: optn.rejectLabel || t.components.confirmDialog.cancel(),
          severity: 'secondary',
          icon: optn.rejectIcon || 'mdi mdi-close',
        },
        acceptProps: {
          label: optn.acceptLabel || t.components.confirmDialog.continue(),
          severity: optn.severity || 'danger',
          icon: optn.acceptIcon || 'mdi mdi-arrow-right',
          autofocus: true,
        },
        accept: () => resolve(true),
        reject: () => resolve(false),
        onHide: () => resolve(false),
      }),
    )
})

onMounted(() => {
  const hasOverlay = hasOverlayScrollbar()
  document.documentElement.dataset.scrollbar = hasOverlay ? 'overlay' : 'normal'
})

window.addEventListener('load', () => {
  const appEl = document.getElementById('app')
  if (!appEl) return
  appEl.style.removeProperty('opacity')

  const loadingEl = document.getElementById('loading')
  if (!loadingEl) return
  loadingEl.remove()
})
</script>

<style lang="scss">
:root {
  font-size: 14px;
}
// Behind everything; panels keep their own backgrounds, so the picture shows around them
.app-backdrop {
  position: fixed;
  inset: -40px;
  z-index: -1;
  pointer-events: none;
  background-position: center;
  background-size: cover;
  transition: opacity 0.2s;
}
body {
  position: fixed;
  top: 0;
  bottom: 0;
  left: 0;
  right: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
}
#app {
  flex: 1;
  height: 0;
  margin: 0;
  padding: 0.5rem 0;
  display: flex;
  flex-direction: column;
}
.workspace {
  height: 0;
  flex: 1;
  display: flex;
}
.workspace-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
main {
  height: 0;
  flex: 1;
  display: flex;
  animation: main-in 0.5s;
}
.right-rail {
  display: flex;
  flex-shrink: 0;
  animation: main-in 0.5s;
  > * {
    // The same gap below the top bar as the ribbon has
    margin: 0.65rem 1rem 0.5rem 0 !important;
  }
  .timing-helper {
    order: -1;
  }
}
@keyframes main-in {
  0%,
  60% {
    opacity: 0;
  }
  100% {
    opacity: 1;
  }
}
.editor-shell {
  flex: 1;
  overflow-x: hidden;
  position: relative;
  display: flex;
  .editor {
    flex: 1;
  }
}

[data-scrollbar='normal'] .editor-scroller {
  &::-webkit-scrollbar {
    width: 16px;
  }
  &::-webkit-scrollbar-thumb {
    border-width: 5px;
  }
}
</style>
