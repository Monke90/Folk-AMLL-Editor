// In-app updates for the desktop app. Tauri's updater reads latest.json from the newest
// GitHub release, checks the download's signature against the key in tauri.conf.json, and
// installs it: on Windows the installer runs on its own in passive mode and reopens the app.
// The website updates by reloading, so none of this runs there.
import type { Update } from '@tauri-apps/plugin-updater'
import { reactive } from 'vue'

export const isDesktopApp = '__TAURI_INTERNALS__' in window

export type AppUpdateState =
  | 'idle'
  | 'checking'
  | 'none'
  | 'available'
  | 'downloading'
  | 'installing'
  | 'error'

export const appUpdate = reactive({
  state: 'idle' as AppUpdateState,
  /** The new version, e.g. 1.2.0 */
  version: '',
  /** Release notes from latest.json */
  notes: '',
  /** Bytes downloaded so far, and the total when the server sends it */
  downloaded: 0,
  total: 0,
  /** The prompt was closed with Later; it stays closed until the next version */
  dismissedVersion: '',
  /**
   * A silent update (release notes starting with [silent]): no prompt or banner; it installs
   * when the app closes. Settings → About still offers it to anyone who checks.
   */
  silent: false,
})

const SILENT_MARK = '[silent]'

let pending: Update | null = null
const busy = () => ['checking', 'downloading', 'installing'].includes(appUpdate.state)

/** Asks for a newer version. Returns true when one is available. */
export async function checkAppUpdate(): Promise<boolean> {
  if (!isDesktopApp || busy()) return appUpdate.state === 'available'
  appUpdate.state = 'checking'
  try {
    const { check } = await import('@tauri-apps/plugin-updater')
    const found = await check({ timeout: 30_000 })
    await pending?.close().catch(() => {})
    pending = found
    if (!found) {
      appUpdate.state = 'none'
      return false
    }
    appUpdate.version = found.version
    const notes = found.body?.trim() ?? ''
    appUpdate.silent = notes.startsWith(SILENT_MARK)
    appUpdate.notes = appUpdate.silent ? '' : notes
    appUpdate.state = 'available'
    // Installed by the desktop app when its window closes (src-tauri/src/updates.rs)
    if (appUpdate.silent) {
      const { invoke } = await import('@tauri-apps/api/core')
      await invoke('queue_quiet_update').catch((e) => console.warn('Could not queue update', e))
    }
    return true
  } catch (e) {
    console.warn('Update check failed', e)
    appUpdate.state = 'error'
    return false
  }
}

/** Downloads and installs the version found by checkAppUpdate, then restarts the app. */
export async function installAppUpdate() {
  if (!pending || busy()) return
  appUpdate.state = 'downloading'
  appUpdate.downloaded = 0
  appUpdate.total = 0
  try {
    await pending.downloadAndInstall((event) => {
      if (event.event === 'Started') appUpdate.total = event.data.contentLength ?? 0
      else if (event.event === 'Progress') appUpdate.downloaded += event.data.chunkLength
      else appUpdate.state = 'installing'
    })
    // Windows closes the app for the installer before this point; macOS and Linux restart here
    const { relaunch } = await import('@tauri-apps/plugin-process')
    await relaunch()
  } catch (e) {
    console.warn('Update failed', e)
    appUpdate.state = 'error'
  }
}

export function dismissAppUpdate() {
  appUpdate.dismissedVersion = appUpdate.version
}

/** Checks a few seconds after start, then every six hours while the app stays open */
export function startUpdateChecks() {
  if (!isDesktopApp) return
  setTimeout(checkAppUpdate, 5_000)
  setInterval(
    () => {
      if (appUpdate.state !== 'available') checkAppUpdate()
    },
    6 * 60 * 60 * 1000,
  )
}
