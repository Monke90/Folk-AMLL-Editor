// The TTML checklist: songs you mean to make TTMLs for.
// Adapted from spicylyrics/ttml-tool (AGPL-3.0), src/modules/ttml-checklist/logic.ts.
// Folk adds change times and deletion markers, so a list edited on two devices can be merged.
import { nanoid } from 'nanoid'

export interface ChecklistEntry {
  id: string
  song: string
  artist: string
  notes: string
  /** Album cover, when the song was added from a Spotify link */
  cover?: string
  /** Spotify track ID, when the song was added from a Spotify link */
  spotifyId?: string
  completed: boolean
  createdAt: number
  /** Last change, in ms; the newer copy wins when two devices are merged */
  updatedAt: number
  /** Deleted on this device; kept until the deletion has reached the server */
  deleted?: boolean
}

export type ChecklistInput = Pick<ChecklistEntry, 'song' | 'artist' | 'notes'> &
  Partial<Pick<ChecklistEntry, 'cover' | 'spotifyId'>>

export const CHECKLIST_LIMITS = { entries: 2000, song: 200, artist: 200, notes: 2000 } as const

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
/** Only an https image address, so a synced list cannot point the page anywhere else */
const coverOf = (v: unknown) =>
  typeof v === 'string' && /^https:\/\/[^\s"'<>]{1,300}$/.test(v) ? v : undefined
const spotifyIdOf = (v: unknown) =>
  typeof v === 'string' && /^[A-Za-z0-9]{22}$/.test(v) ? v : undefined
/** The optional Spotify fields, left out of the entry when empty */
const spotifyFields = (input: { cover?: unknown; spotifyId?: unknown }) => {
  const cover = coverOf(input.cover)
  const spotifyId = spotifyIdOf(input.spotifyId)
  return { ...(cover ? { cover } : {}), ...(spotifyId ? { spotifyId } : {}) }
}

/** Reads a stored or downloaded list, dropping anything malformed. Order: open first, then newest. */
export function normalizeChecklist(value: unknown): ChecklistEntry[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: ChecklistEntry[] = []
  value.forEach((item, index) => {
    if (!isRecord(item)) return
    const song = str(item.song, CHECKLIST_LIMITS.song)
    const deleted = item.deleted === true
    if (!song && !deleted) return
    const id = typeof item.id === 'string' && item.id ? item.id.slice(0, 64) : `legacy-${index}`
    if (seen.has(id)) return
    seen.add(id)
    const createdAt = num(item.createdAt)
    out.push({
      id,
      song,
      artist: str(item.artist, CHECKLIST_LIMITS.artist),
      notes: str(item.notes, CHECKLIST_LIMITS.notes),
      ...(deleted ? {} : spotifyFields(item)),
      completed: item.completed === true,
      createdAt,
      updatedAt: num(item.updatedAt) || createdAt,
      ...(deleted ? { deleted: true } : {}),
    })
  })
  return sortChecklist(out).slice(0, CHECKLIST_LIMITS.entries)
}

export function sortChecklist(entries: ChecklistEntry[]) {
  return [...entries].sort((a, b) =>
    a.completed !== b.completed
      ? Number(a.completed) - Number(b.completed)
      : b.createdAt - a.createdAt,
  )
}

/** The entries to show: deletion markers are hidden */
export const visibleEntries = (entries: ChecklistEntry[]) => entries.filter((e) => !e.deleted)

export function addEntry(entries: ChecklistEntry[], input: ChecklistInput, now = Date.now()) {
  const song = input.song.trim()
  if (!song) return entries
  const entry: ChecklistEntry = {
    id: nanoid(12),
    song: song.slice(0, CHECKLIST_LIMITS.song),
    artist: input.artist.trim().slice(0, CHECKLIST_LIMITS.artist),
    notes: input.notes.trim().slice(0, CHECKLIST_LIMITS.notes),
    ...spotifyFields(input),
    completed: false,
    createdAt: now,
    updatedAt: now,
  }
  return sortChecklist([...entries, entry])
}

function change(
  entries: ChecklistEntry[],
  id: string,
  patch: Partial<ChecklistEntry>,
  now = Date.now(),
) {
  return sortChecklist(
    entries.map((e) => {
      if (e.id !== id) return e
      const next = { ...e, ...patch, updatedAt: Math.max(now, e.updatedAt + 1) }
      // A field set to undefined is removed, so it is not stored or synced
      for (const key of Object.keys(next) as (keyof ChecklistEntry)[])
        if (next[key] === undefined) delete next[key]
      return next
    }),
  )
}

export const updateEntry = (
  entries: ChecklistEntry[],
  id: string,
  input: ChecklistInput,
  now?: number,
) =>
  input.song.trim()
    ? change(
        entries,
        id,
        {
          song: input.song.trim().slice(0, CHECKLIST_LIMITS.song),
          artist: input.artist.trim().slice(0, CHECKLIST_LIMITS.artist),
          notes: input.notes.trim().slice(0, CHECKLIST_LIMITS.notes),
          cover: undefined,
          spotifyId: undefined,
          ...spotifyFields(input),
        },
        now,
      )
    : entries

export const setCompleted = (
  entries: ChecklistEntry[],
  id: string,
  completed: boolean,
  now?: number,
) => change(entries, id, { completed }, now)

/** Deletes an entry. While synced, a marker stays so the deletion reaches other devices. */
export const deleteEntry = (
  entries: ChecklistEntry[],
  id: string,
  keepMarker: boolean,
  now?: number,
) =>
  keepMarker
    ? change(
        entries,
        id,
        { deleted: true, song: '', artist: '', notes: '', cover: undefined, spotifyId: undefined },
        now,
      )
    : entries.filter((e) => e.id !== id)

/** Merges two copies of the list: for each entry the newer change wins, deletions included */
export function mergeChecklists(a: ChecklistEntry[], b: ChecklistEntry[]): ChecklistEntry[] {
  const byId = new Map<string, ChecklistEntry>()
  for (const entry of [...a, ...b]) {
    const other = byId.get(entry.id)
    if (!other || entry.updatedAt > other.updatedAt) byId.set(entry.id, entry)
    else if (entry.updatedAt === other.updatedAt && entry.deleted && !other.deleted)
      byId.set(entry.id, entry)
  }
  return sortChecklist([...byId.values()]).slice(0, CHECKLIST_LIMITS.entries)
}

/** Deletion markers older than this are dropped: every device has seen them by then */
const MARKER_LIFETIME_MS = 60 * 24 * 3600 * 1000
export const pruneMarkers = (entries: ChecklistEntry[], now = Date.now()) =>
  entries.filter((e) => !e.deleted || now - e.updatedAt < MARKER_LIFETIME_MS)
