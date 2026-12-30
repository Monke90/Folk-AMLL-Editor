import { t } from '@i18n'
import { type Ref, computed } from 'vue'

import { compatibilityMap } from '@core/compat'
import { portFormatRegister } from '@core/convert'
import { parseTTML, stringifyTTML } from '@core/convert/formats/ttml'
import { fileState as FS, simpleSaveTextFile } from '@core/file'
import { getHotkeyStr } from '@core/hotkey'

import { collectPersist } from '@states/services/port'
import { useRuntimeStore } from '@states/stores'

import { SidebarKey } from '@ui/sidebar'

import { useToast } from 'primevue'
import type { MenuItem } from 'primevue/menuitem'

const tm = t.titlebar.menu
const ts = t.titlebar.saveMenu
const tf = t.file

interface TitlebarFileLogicsState {
  openWorking: Ref<boolean>
  saveWorking: Ref<boolean>
}

export function useTitlebarFileLogics({ openWorking, saveWorking }: TitlebarFileLogicsState) {
  const toast = useToast()
  const runtimeStore = useRuntimeStore()
  const successTip = (summary: string, detail?: string) => {
    toast.add({ severity: 'success', summary, detail, life: 3000 })
  }
  const errorTip = (summary: string, detail?: string) => {
    toast.add({ severity: 'error', summary, detail, life: 3000 })
  }

  const isUserAbortError = (e: unknown) => {
    const err = e as Error
    return (
      err.message.includes('The user aborted a request') ||
      err.message.includes('is not allowed by the user agent')
    )
  }

  async function __handleOpen(fsopener: () => Promise<string>) {
    if (openWorking.value) return
    openWorking.value = true
    try {
      successTip(tf.loadFileSuccess(), await fsopener())
    } catch (e) {
      console.error(e)
      const err = e as Error
      if (isUserAbortError(err))
        errorTip(tf.failedToLoadErr.summary(), tf.failedToLoadErr.detailAborted())
      else errorTip(tf.failedToLoadErr.summary(), (e as Error).message)
    }
    openWorking.value = false
  }
  function handleOpenClick() {
    __handleOpen(FS.openFile)
  }
  function handleOpenProjClick() {
    __handleOpen(FS.openProjFile)
  }
  function handleOpenTTMLClick() {
    __handleOpen(FS.openTTMLFile)
  }

  async function handleImportFromClipboard() {
    const text = await navigator.clipboard.readText()
    if (!text) {
      errorTip(tf.clipboardIsEmptyErr())
      return
    }
    try {
      const persist = parseTTML(text)
      await FS.importPersist(persist)
      successTip(tf.pasteTTMLSuccess())
    } catch (err) {
      console.error(err)
      errorTip(tf.failedToPasteTTML(), (err as Error).message)
    }
  }
  async function handleCreateBlankProject() {
    try {
      await FS.createBlankProject()
      successTip(tf.newBlankProjectSuccess())
    } catch (e) {
      console.error(e)
      if (isUserAbortError(e))
        errorTip(tf.failedBlankProject.summary(), tf.failedBlankProject.detailAborted())
      else errorTip(tf.failedBlankProject.summary(), (e as Error).message)
    }
  }
  async function handleExportToClipboard() {
    const ttml = stringifyTTML(collectPersist())
    try {
      await navigator.clipboard.writeText(ttml)
      successTip(tf.copyTTMLSuccess())
    } catch (err) {
      console.error(err)
      errorTip(tf.failedToCopyTTML(), (err as Error).message)
    }
  }

  async function handleSaveClick() {
    if (saveWorking.value) return
    saveWorking.value = true
    try {
      successTip(tf.saveFileSuccess(), await FS.saveFile())
    } catch (e) {
      console.error(e)
      if (isUserAbortError(e))
        errorTip(tf.failedToSaveErr.summary(), tf.failedToSaveErr.detailAborted())
      else errorTip(tf.failedToSaveErr.summary(), (e as Error).message)
    }
    saveWorking.value = false
  }
  async function __handleSaveAs(savePromise: Promise<string>) {
    if (saveWorking.value) return
    saveWorking.value = true
    try {
      successTip(tf.saveAsSuccess(), await savePromise)
    } catch (e) {
      console.error(e)
      if (isUserAbortError(e))
        errorTip(tf.failedToSaveAsErr.summary(), tf.failedToSaveAsErr.detailAborted())
      else errorTip(tf.failedToSaveAsErr.summary(), (e as Error).message)
    }
    saveWorking.value = false
  }
  function handleSaveAsClick() {
    __handleSaveAs(FS.saveAsFile())
  }
  function handleSaveAsTTMLClick() {
    __handleSaveAs(FS.saveAsTTMLFile())
  }
  function handleSaveAsProjectClick() {
    __handleSaveAs(FS.saveAsProjectFile())
  }

  const exportFormatItems = computed<MenuItem[]>(() =>
    portFormatRegister.map((format) => ({
      label: format.name,
      command: () => {
        const string = format.stringifier(collectPersist())
        simpleSaveTextFile(
          string,
          FS.suggestName(),
          format.accept,
          format.name,
          'export-to-other-format',
        )
      },
      tip: format.accept.join(', '),
    })),
  )

  // In the order of the Open menu in the design, with Save As kept beside Save
  const openMenuItems = computed<MenuItem[]>(() => [
    {
      label: tm.newLyrics(),
      icon: 'mdi mdi-file-plus-outline',
      command: handleCreateBlankProject,
      tip: getHotkeyStr('new'),
    },
    {
      label: tm.newWindow(),
      icon: 'mdi mdi-open-in-new',
      command: () => window.open(location.href.split('#')[0], '_blank'),
    },
    {
      label: tm.openLyrics(),
      icon: 'mdi mdi-folder-open-outline',
      command: handleOpenClick,
      tip: getHotkeyStr('open'),
    },
    {
      label: tm.openFromClipboard(),
      icon: 'mdi mdi-clipboard-arrow-down-outline',
      command: handleImportFromClipboard,
      disabled: !compatibilityMap.clipboard,
      tip: getHotkeyStr('importFromClipboard'),
    },
    { separator: true },
    {
      label: tm.saveLyrics(),
      icon: `mdi ${saveWorking.value ? 'mdi-refresh' : 'mdi-content-save-outline'}`,
      command: handleSaveClick,
      disabled: saveWorking.value,
      tip: getHotkeyStr('save'),
    },
    ...(compatibilityMap.fileSystem ? saveMenuNormalSaveAs.value : []),
    {
      label: tm.restoreHistory(),
      icon: 'mdi mdi-history',
      command: () => (runtimeStore.dialogShown.history = true),
    },
    {
      label: tm.copyTTML(),
      icon: 'mdi mdi-clipboard-arrow-up-outline',
      command: handleExportToClipboard,
      disabled: !compatibilityMap.clipboard,
      tip: getHotkeyStr('exportToClipboard'),
    },
    { separator: true },
    {
      label: tm.metadataEditor(),
      icon: 'mdi mdi-tag-multiple-outline',
      command: () => runtimeStore.openSidebar(SidebarKey.Metadata),
      tip: getHotkeyStr('metadata'),
    },
    { separator: true },
    {
      label: tm.importLyrics(),
      icon: 'mdi mdi-import',
      items: [
        {
          label: tm.importSearch(),
          icon: 'mdi mdi-text-search',
          command: () => runtimeStore.openSidebar(SidebarKey.ImportLyrics),
        },
        {
          label: tm.importText(),
          icon: 'mdi mdi-text-long',
          command: () => (runtimeStore.dialogShown.fromText = true),
        },
        {
          label: tm.importOther(),
          icon: 'mdi mdi-file-music-outline',
          command: () => (runtimeStore.dialogShown.fromOtherFormat = true),
        },
      ],
    },
    {
      label: tm.exportLyrics(),
      icon: 'mdi mdi-export',
      items: [
        {
          label: tm.exportTTML(),
          icon: 'mdi mdi-file-document-outline',
          command: handleSaveAsTTMLClick,
        },
        {
          label: tm.exportProject(),
          icon: 'mdi mdi-movie-outline',
          command: handleSaveAsProjectClick,
        },
        { separator: true },
        ...exportFormatItems.value,
      ],
    },
  ])

  const saveMenuNormalSaveAs = computed<MenuItem[]>(() => [
    {
      label: ts.saveAs(),
      icon: 'mdi mdi-content-save-edit-outline',
      command: handleSaveAsClick,
      tip: getHotkeyStr('saveAs'),
    },
  ])
  return {
    handleSaveClick,
    handleOpenClick,
    handleSaveAsClick,
    handleCreateBlankProject,
    handleExportToClipboard,
    handleImportFromClipboard,
    openMenuItems,
  }
}
