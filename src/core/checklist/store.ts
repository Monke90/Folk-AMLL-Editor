// The checklist as the app uses it: always kept in this browser, and while signed in with
// Discord also synced through /api/checklist (see api/checklist.ts).
import { useStorage } from '@vueuse/core'
import { computed, reactive, watch } from 'vue'

import {
  type DiscordUser,
  isDesktopApp,
  session,
  setUser,
  signOut,
  signedIn,
} from '@core/account/discord'

import {
  type ChecklistEntry,
  type ChecklistInput,
  addEntry,
  deleteEntry,
  mergeChecklists,
  normalizeChecklist,
  pruneMarkers,
  setCompleted,
  updateEntry,
  visibleEntries,
} from './logic'

// Same key as ttml-tool, so a list made there in this browser shows up here
const local = useStorage<ChecklistEntry[]>('ttmlChecklist', [], localStorage, {
  serializer: {
    read: (v) => {
      try {
        return normalizeChecklist(JSON.parse(v))
      } catch {
        return []
      }
    },
    write: (v) => JSON.stringify(v),
  },
})

export const checklist = computed(() => visibleEntries(local.value))
export const openCount = computed(() => checklist.value.filter((e) => !e.completed).length)

export const sync = reactive({
  state: 'off' as 'off' | 'syncing' | 'synced' | 'error' | 'notConfigured',
  lastSyncedAt: 0,
})

/** The website's API; the desktop app has no server of its own */
const API = isDesktopApp ? 'https://folk-amll-tool.xyz/api/checklist' : '/api/checklist'

let pushTimer: ReturnType<typeof setTimeout> | undefined
let applyingServer = false

async function request(method: 'GET' | 'PUT', entries?: ChecklistEntry[]) {
  const token = session.value?.token
  if (!token) return null
  sync.state = 'syncing'
  try {
    const res = await fetch(API, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: entries ? JSON.stringify({ entries }) : undefined,
    })
    if (res.status === 401) {
      signOut('expired')
      sync.state = 'off'
      return null
    }
    if (res.status === 503) {
      sync.state = 'notConfigured'
      return null
    }
    if (!res.ok) throw new Error(`${res.status}`)
    const body = (await res.json()) as { user: DiscordUser; entries: unknown }
    setUser(body.user)
    applyingServer = true
    local.value = pruneMarkers(mergeChecklists(local.value, normalizeChecklist(body.entries)))
    queueMicrotask(() => (applyingServer = false))
    sync.state = 'synced'
    sync.lastSyncedAt = Date.now()
    return body
  } catch (e) {
    console.warn('Checklist sync failed', e)
    sync.state = 'error'
    return null
  }
}

/** Fetches the server's copy and sends back anything only this browser has */
export async function syncNow() {
  if (!signedIn.value) return
  const got = await request('GET')
  if (!got) return
  // The merge kept something the server doesn't have yet
  if (JSON.stringify(local.value) !== JSON.stringify(normalizeChecklist(got.entries)))
    await request('PUT', local.value)
}

function schedulePush() {
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => request('PUT', local.value), 1200)
}

watch(
  local,
  () => {
    if (!applyingServer && signedIn.value) schedulePush()
  },
  { deep: true },
)
watch(
  signedIn,
  (on) => {
    if (on) syncNow()
    else {
      clearTimeout(pushTimer)
      sync.state = 'off'
      // Deletion markers are only needed while synced
      local.value = visibleEntries(local.value)
    }
  },
  { immediate: true },
)
// Another device may have changed the list while this tab was in the background
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && signedIn.value) syncNow()
  })

export const checklistActions = {
  add: (input: ChecklistInput) => (local.value = addEntry(local.value, input)),
  update: (id: string, input: ChecklistInput) =>
    (local.value = updateEntry(local.value, id, input)),
  setCompleted: (id: string, done: boolean) => (local.value = setCompleted(local.value, id, done)),
  remove: (id: string) => (local.value = deleteEntry(local.value, id, signedIn.value)),
  /** Puts back an entry removed a moment ago */
  restore: (entry: ChecklistEntry) =>
    (local.value = mergeChecklists(local.value, [{ ...entry, updatedAt: Date.now() }])),
}
