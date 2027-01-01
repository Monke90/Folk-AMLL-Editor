import { watch } from 'vue'

import type { Persist } from '@core/types'

import { editHistory } from '@states/services/history'
import { lyricsVersion, startLyricsVersion } from '@states/services/lyricsVersion'
import { useCoreStore, usePrefStore } from '@states/stores'

/**
 * Autosave in the browser: every few seconds while the lyrics change, the current lyrics are
 * kept in the browser's storage. If the tab closes or the app crashes with unsaved work,
 * the work comes back the next time the editor opens. This needs no file permission, so it
 * works on every browser and file.
 */
interface Draft {
  at: number
  name: string
  data: Persist
}

const KEY = 'draft'
const DB_NAME = 'folk-draft'

let dbPromise: Promise<IDBDatabase> | null = null
function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('kv')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) {
  const store = (await db()).transaction('kv', mode).objectStore('kv')
  return await new Promise<T>((resolve, reject) => {
    const r = fn(store)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

const deps = () => Promise.all([import('@core/file'), import('./port')])

let timer: ReturnType<typeof setTimeout> | undefined
let lastSig = ''

async function keep() {
  timer = undefined
  try {
    // Saved to a file and nothing changed since: there is nothing to bring back
    if (!editHistory.isDirty.value) {
      // The stored draft is gone, so the same lyrics must be stored again if they come back
      lastSig = ''
      return void (await run('readwrite', (s) => s.delete(KEY)))
    }
    const [{ fileState }, { collectPersist }] = await deps()
    const data = collectPersist()
    const sig = JSON.stringify(data)
    if (sig === lastSig) return
    const draft: Draft = { at: Date.now(), name: fileState.suggestName(), data }
    await run('readwrite', (s) => s.put(draft, KEY))
    // Only once it is stored: a failed write is tried again next time
    lastSig = sig
  } catch (e) {
    console.warn('Could not keep the lyrics in the browser', e)
  }
}

function schedule() {
  if (timer) return
  const secs = Math.max(2, usePrefStore().autoSaveIntervalSeconds || 5)
  timer = setTimeout(() => void keep(), secs * 1000)
}

/**
 * Brings back unsaved work from last time, if the editor opened empty.
 * @returns The restored work's name, or null
 */
async function restore(): Promise<string | null> {
  try {
    const draft = (await run('readonly', (s) => s.get(KEY))) as Draft | undefined
    if (!draft?.data?.lines?.length) return null
    if (useCoreStore().lyricLines.length) return null
    const [{ fileState }] = await deps()
    await fileState.importPersist(draft.data, draft.name)
    lastSig = JSON.stringify(draft.data)
    return draft.name
  } catch (e) {
    console.warn('Could not bring back last time’s work', e)
    return null
  }
}

function start() {
  startLyricsVersion()
  watch(lyricsVersion, () => usePrefStore().autoSaveEnabled && schedule())
  // A file save clears the copy, since the file now holds the work
  watch(editHistory.isDirty, (dirty) => !dirty && schedule())
  const flush = () => {
    if (!timer) return
    clearTimeout(timer)
    void keep()
  }
  document.addEventListener(
    'visibilitychange',
    () => document.visibilityState === 'hidden' && flush(),
  )
  window.addEventListener('pagehide', flush)
}

export const draftService = { start, restore, keep }
