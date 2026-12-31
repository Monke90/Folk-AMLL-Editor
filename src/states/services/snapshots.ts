import { toRaw, watch } from 'vue'

import type { Persist } from '@core/types'

import { useCoreStore } from '@states/stores'

/**
 * Copies of the lyrics kept in the browser, so work survives a crash, a closed tab or a
 * bad edit. A copy is taken at most every two minutes while the lyrics change, and when
 * the tab is hidden or closed.
 */
export interface Snapshot {
  id: number
  at: number
  name: string
  lines: number
  words: number
  data: Persist
}
export type SnapshotInfo = Omit<Snapshot, 'data'>

const DB_NAME = 'folk-snapshots'
const STORE = 'snapshots'
const KEEP = 30
const INTERVAL_MS = 2 * 60 * 1000

// Loaded when first needed: the history window is registered while the stores are still
// being set up, and these modules need the stores
const deps = () => Promise.all([import('@core/file'), import('./port')])

let dbPromise: Promise<IDBDatabase> | null = null
function db() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () =>
      req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}
function request<T>(r: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}
async function store(mode: IDBTransactionMode) {
  return (await db()).transaction(STORE, mode).objectStore(STORE)
}

async function list(): Promise<SnapshotInfo[]> {
  const all = (await request((await store('readonly')).getAll())) as Snapshot[]
  return all.map(({ data: _, ...info }) => info).sort((a, b) => b.at - a.at)
}
async function get(id: number) {
  return (await request((await store('readonly')).get(id))) as Snapshot | undefined
}
async function remove(id: number) {
  await request((await store('readwrite')).delete(id))
}

let lastSignature = ''
let lastAt = 0
let dirty = false

function signature(data: Persist) {
  return JSON.stringify(data)
}

/** Takes a copy now if anything changed since the last one */
async function take() {
  const coreStore = useCoreStore()
  if (!coreStore.lyricLines.length) return
  const [{ fileState }, { collectPersist }] = await deps()
  const data = collectPersist()
  const sig = signature(data)
  if (sig === lastSignature) return
  lastSignature = sig
  lastAt = Date.now()
  dirty = false
  const snapshot: Omit<Snapshot, 'id'> = {
    at: lastAt,
    name: fileState.suggestName(),
    lines: data.lines.length,
    words: data.lines.reduce((n, l) => n + l.syllables.length, 0),
    data,
  }
  try {
    const s = await store('readwrite')
    await request(s.add(snapshot))
    const keys = (await request(s.getAllKeys())) as number[]
    for (const key of keys.sort((a, b) => a - b).slice(0, Math.max(0, keys.length - KEEP)))
      s.delete(key)
  } catch (e) {
    console.warn('Could not keep a copy of the lyrics', e)
  }
}

function start() {
  const coreStore = useCoreStore()
  watch(
    () => [toRaw(coreStore.lyricLines), coreStore.lyricLines.length, coreStore.metadata],
    () => {
      dirty = true
      if (Date.now() - lastAt >= INTERVAL_MS) void take()
    },
    { deep: true },
  )
  setInterval(() => dirty && void take(), INTERVAL_MS)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && dirty) void take()
  })
}

async function restore(id: number) {
  const snapshot = await get(id)
  if (!snapshot) return false
  const [{ fileState }] = await deps()
  await fileState.importPersist(snapshot.data, snapshot.name)
  return true
}

export const snapshotService = { start, list, restore, remove, take }
