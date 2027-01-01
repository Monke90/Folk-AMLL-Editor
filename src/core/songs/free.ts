/**
 * "Get a song" (Tools menu): finds songs their owners share for free and loads one into the
 * player, so lyrics can be timed without hunting for a file.
 *
 * Only legal sources are searched:
 * - the Internet Archive, keeping only items marked public domain or Creative Commons
 * - Jamendo, whose catalogue is all Creative Commons (needs a free client ID from
 *   devportal.jamendo.com, kept in this browser like the Genius token)
 * - a direct link to an audio file the user has the right to use
 *
 * Downloads go straight from the host when it allows it, else through Folk's small proxy for
 * these two hosts (api/song.ts).
 */
import { useStorage } from '@vueuse/core'

import { ImportHttpError, fetchChecked } from '@core/lyricsImport/sources/http'
import { DEFAULT_CORS_PROXY } from '@core/spotmatch/engine'

export const jamendoClientId = useStorage<string>('amll_editor:jamendoClientId', '')
export const JAMENDO_DEVPORTAL_URL = 'https://devportal.jamendo.com/'

export type SongSource = 'archive' | 'jamendo'

export interface FreeSong {
  source: SongSource
  id: string
  title: string
  artist: string
  /** Seconds, when known */
  duration?: number
  /** e.g. "CC BY-SA 4.0" or "Public domain" */
  license: string
  licenseUrl: string
  /** The song's page on the host, to credit it */
  pageUrl: string
  cover?: string
  /** Known at once for Jamendo; an Internet Archive item lists its files first (archiveTracks) */
  audioUrl?: string
  /** File name extension, for the loaded file's name */
  ext?: string
}

/** A readable name for a Creative Commons or public-domain licence link */
export function licenseName(url: string): string | null {
  const u = url.toLowerCase()
  if (/publicdomain\/zero/.test(u)) return 'CC0 (public domain)'
  if (/publicdomain\/mark|publicdomain\/?$/.test(u)) return 'Public domain'
  const m = /creativecommons\.org\/licenses\/([a-z-]+)\/(\d(?:\.\d)?)/.exec(u)
  if (m) return `CC ${m[1]!.toUpperCase()} ${m[2]}`
  return null
}

const SONG_PROXY = DEFAULT_CORS_PROXY.replace('/api/spotmatch?url=', '/api/song?url=')

/** JSON from a host, straight or through the proxy when the host won't answer the page */
async function getJson<T>(url: string, service: string): Promise<T> {
  try {
    return (await (await fetchChecked(url, service)).json()) as T
  } catch (e) {
    if (e instanceof ImportHttpError && e.status !== 0) throw e
    return (await (await fetchChecked(SONG_PROXY + encodeURIComponent(url), service)).json()) as T
  }
}

//#region Internet Archive
interface ArchiveDoc {
  identifier: string
  title?: string | string[]
  creator?: string | string[]
  licenseurl?: string | string[]
}
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''

export async function searchArchive(query: string): Promise<FreeSong[]> {
  const q = `(${query}) AND mediatype:(audio) AND licenseurl:(*creativecommons* OR *publicdomain*)`
  const params = new URLSearchParams({ q, rows: '30', output: 'json' })
  for (const f of ['identifier', 'title', 'creator', 'licenseurl']) params.append('fl[]', f)
  const data = await getJson<{ response?: { docs?: ArchiveDoc[] } }>(
    `https://archive.org/advancedsearch.php?${params}`,
    'Internet Archive',
  )
  const out: FreeSong[] = []
  for (const d of data.response?.docs ?? []) {
    const licenseUrl = first(d.licenseurl)
    const license = licenseName(licenseUrl)
    if (!license) continue // not marked free: left out
    out.push({
      source: 'archive',
      id: d.identifier,
      title: first(d.title) || d.identifier,
      artist: first(d.creator),
      license,
      licenseUrl,
      pageUrl: `https://archive.org/details/${encodeURIComponent(d.identifier)}`,
      cover: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}`,
    })
  }
  return out
}

interface ArchiveFile {
  name: string
  format?: string
  source?: string
  title?: string
  length?: string
  original?: string
}
/** Formats worth loading, best first */
const FORMAT_RANK = [
  'Flac',
  '24bit Flac',
  'VBR MP3',
  '320Kbps MP3',
  '256Kbps MP3',
  '128Kbps MP3',
  'MP3',
  'Ogg Vorbis',
  'WAVE',
]

function seconds(length: string | undefined) {
  if (!length) return undefined
  if (length.includes(':'))
    return length.split(':').reduce((acc, part) => acc * 60 + Number(part), 0) || undefined
  return Number(length) || undefined
}

/** The songs in an Internet Archive item (an album has several), each in its best format */
export async function archiveTracks(item: FreeSong): Promise<FreeSong[]> {
  const data = await getJson<{ files?: ArchiveFile[] }>(
    `https://archive.org/metadata/${encodeURIComponent(item.id)}`,
    'Internet Archive',
  )
  const best = new Map<string, ArchiveFile>()
  for (const f of data.files ?? []) {
    const rank = FORMAT_RANK.indexOf(f.format ?? '')
    if (rank < 0) continue
    // Copies made from one recording share the name of the original file
    const key = (f.source === 'derivative' && f.original ? f.original : f.name).replace(
      /\.[^.]+$/,
      '',
    )
    const had = best.get(key)
    if (!had || rank < FORMAT_RANK.indexOf(had.format ?? '')) best.set(key, f)
  }
  return [...best.values()]
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map((f) => ({
      ...item,
      id: `${item.id}/${f.name}`,
      title: f.title || f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' '),
      duration: seconds(f.length),
      audioUrl: `https://archive.org/download/${encodeURIComponent(item.id)}/${f.name
        .split('/')
        .map(encodeURIComponent)
        .join('/')}`,
      ext: /\.([a-z0-9]+)$/i.exec(f.name)?.[1]?.toLowerCase(),
    }))
}
//#endregion

//#region Jamendo
interface JamendoTrack {
  id: string
  name: string
  artist_name: string
  duration: number
  image?: string
  audio?: string
  audiodownload?: string
  audiodownload_allowed?: boolean
  license_ccurl?: string
  shareurl?: string
}

export async function searchJamendo(query: string): Promise<FreeSong[]> {
  const clientId = jamendoClientId.value.trim()
  if (!clientId) throw new ImportHttpError('Jamendo needs a client ID', 401)
  const params = new URLSearchParams({
    client_id: clientId,
    format: 'json',
    limit: '30',
    search: query,
    audioformat: 'mp32',
    audiodlformat: 'flac',
  })
  const data = await getJson<{
    headers?: { status?: string; error_message?: string }
    results?: JamendoTrack[]
  }>(`https://api.jamendo.com/v3.0/tracks/?${params}`, 'Jamendo')
  if (data.headers?.status && data.headers.status !== 'success')
    throw new ImportHttpError(data.headers.error_message || 'Jamendo refused the request', 401)
  return (data.results ?? []).map((t) => {
    const download = t.audiodownload_allowed && t.audiodownload
    return {
      source: 'jamendo' as const,
      id: t.id,
      title: t.name,
      artist: t.artist_name,
      duration: t.duration,
      license: licenseName(t.license_ccurl ?? '') ?? 'Creative Commons',
      licenseUrl: t.license_ccurl ?? 'https://creativecommons.org/licenses/',
      pageUrl: t.shareurl ?? `https://www.jamendo.com/track/${t.id}`,
      cover: t.image,
      audioUrl: download || t.audio,
      ext: download ? 'flac' : 'mp3',
    }
  })
}
//#endregion

//#region Download
const AUDIO_EXT: Record<string, string> = {
  'audio/flac': 'flac',
  'audio/x-flac': 'flac',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/webm': 'webm',
}

/** Reads a response into a File, reporting progress from 0 to 1 */
async function readAll(res: Response, name: string, onProgress?: (p: number) => void) {
  const total = Number(res.headers.get('content-length') ?? 0)
  const type = res.headers.get('content-type')?.split(';')[0]?.trim() ?? ''
  if (
    type &&
    !type.startsWith('audio/') &&
    type !== 'application/octet-stream' &&
    !type.includes('ogg')
  )
    throw new Error('That link is not an audio file')
  const reader = res.body?.getReader()
  const chunks: BlobPart[] = []
  let got = 0
  if (reader)
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      got += value.length
      if (total) onProgress?.(Math.min(1, got / total))
    }
  else chunks.push(await res.arrayBuffer())
  const ext = AUDIO_EXT[type]
  // The type the host sent wins over the extension guessed from the link
  const fileName = ext
    ? `${name.replace(/\.(flac|mp3|ogg|oga|opus|wav|m4a|aac|webm)$/i, '')}.${ext}`
    : name
  return new File(chunks, fileName, { type: type || 'application/octet-stream' })
}

const safeName = (s: string) =>
  s
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Downloads a song to a File the player can open. Straight from the host when it allows it;
 * Internet Archive and Jamendo files otherwise come through Folk's proxy.
 */
export async function downloadSong(
  song: Pick<FreeSong, 'audioUrl' | 'title' | 'artist' | 'ext'>,
  onProgress?: (p: number) => void,
  timeoutMs = 10 * 60_000,
): Promise<File> {
  if (!song.audioUrl) throw new Error('No file to download')
  const name =
    safeName([song.artist, song.title].filter(Boolean).join(' - ') || 'song') +
    (song.ext ? `.${song.ext}` : '')
  const viaProxy = (() => {
    try {
      const host = new URL(song.audioUrl).hostname
      return host === 'archive.org' || host.endsWith('.archive.org') || host.endsWith('jamendo.com')
    } catch {
      return false
    }
  })()
  try {
    const res = await fetchChecked(song.audioUrl, 'The music host', timeoutMs)
    return await readAll(res, name, onProgress)
  } catch (e) {
    // Blocked by the host (no CORS): try the proxy, which only serves the two music hosts
    if (!viaProxy || !(e instanceof ImportHttpError) || e.status !== 0) throw e
    const res = await fetchChecked(
      SONG_PROXY + encodeURIComponent(song.audioUrl),
      'Folk’s download helper',
      timeoutMs,
    )
    return await readAll(res, name, onProgress)
  }
}

/** The file name a direct link points at, for the loaded file's name */
export function nameFromUrl(url: string) {
  try {
    const last = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '')
    return last.replace(/\.[^.]+$/, '') || 'song'
  } catch {
    return 'song'
  }
}
//#endregion
