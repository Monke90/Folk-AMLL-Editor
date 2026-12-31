// lrc.red: about 30 million recordings, each stored as TTML at its ISRC.
// API: https://lrc.red/api and https://lrc.red/llms.txt
//
// lrc.red's two conditions (https://lrc.red/api#rules):
// 1. Say who you are: browsers can't set User-Agent, so the same text goes in X-Client-ID,
//    naming the app with a link and a contact email address.
// 2. Credit lrc.red, with a link, wherever its lyrics are shown (done in the import panel).
import type { ImportTrack } from '../types'
import { ImportHttpError } from './http'

export const LRCRED_URL = 'https://lrc.red'

/**
 * The contact email lrc.red asks for. Set VITE_LRCRED_CONTACT when building (for example in
 * the Vercel project's environment variables) so lrc.red can reach whoever runs this copy.
 */
const CONTACT: string = import.meta.env.VITE_LRCRED_CONTACT ?? ''
const CLIENT_ID = `Folk-AMLL-Editor (+https://folk-amll-tool.xyz${CONTACT ? `; ${CONTACT}` : ''})`

interface SearchHit {
  isrc: string
  title: string
  artist: string
  album?: string
  year?: number
  /** Seconds */
  duration?: number
  cover?: string
}
interface SongMeta {
  isrc: string
  title?: string
  artist?: string
  featured?: string[]
  album?: string
  language?: string
  songwriters?: string[]
  sync?: string
  page?: string
  // Not part of lrc.red's documented API today; read in case it starts marking AI syncs
  ai?: boolean
  aiSynced?: boolean
  syncedBy?: string
}

async function lrcGet(path: string) {
  const url = `${LRCRED_URL}${path}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch(url, {
      headers: { 'X-Client-ID': CLIENT_ID },
      signal: controller.signal,
    })
    if (!response.ok)
      throw new ImportHttpError(
        `lrc.red request failed: ${response.status} ${response.statusText}`.trim(),
        response.status,
      )
    return response
  } catch (e) {
    if (e instanceof ImportHttpError) throw e
    throw new ImportHttpError(
      controller.signal.aborted ? 'lrc.red did not respond in time' : 'Could not reach lrc.red',
      0,
    )
  } finally {
    clearTimeout(timer)
  }
}

const SYNCS = new Set(['word', 'line', 'none'])
const syncOf = (value: string | undefined) =>
  value && SYNCS.has(value.toLowerCase())
    ? (value.toLowerCase() as 'word' | 'line' | 'none')
    : undefined

/**
 * Whether lrc.red says these timings were made by AI. Its API has no such field as of
 * December 2026, so this only reads the names it would most likely use.
 */
export function isAiSynced(meta: SongMeta, ttml?: string): boolean {
  if (meta.ai === true || meta.aiSynced === true) return true
  if (meta.syncedBy && /\bai\b|machine|auto/i.test(meta.syncedBy)) return true
  if (meta.sync && /\bai\b/i.test(meta.sync)) return true
  if (ttml && /\blrc:(?:ai|aiSynced|syncedBy)="(?:true|ai|machine)"/i.test(ttml)) return true
  return false
}

/** Plain text of a TTML file: one line per line, background vocals in brackets */
async function ttmlToText(ttml: string): Promise<string> {
  // Loaded when needed: a static import puts the parser (and the stores it uses) into the
  // app's startup import chain before the stores are ready
  const { parseTTML } = await import('@core/convert/formats/ttml')
  const persist = parseTTML(ttml)
  return persist.lines
    .map((line) => {
      const text = line.syllables
        .map((s) => s.text)
        .join('')
        .trim()
      return line.background ? `(${text.replace(/^\((.*)\)$/s, '$1')})` : text
    })
    .filter(Boolean)
    .join('\n')
}

const ttmlCache = new Map<string, Promise<string>>()
function getTtml(isrc: string) {
  let pending = ttmlCache.get(isrc)
  if (!pending) {
    pending = lrcGet(`/s/${encodeURIComponent(isrc)}.ttml`).then((r) => r.text())
    pending.catch(() => ttmlCache.delete(isrc))
    ttmlCache.set(isrc, pending)
  }
  return pending
}

function toTrack(hit: SearchHit, meta?: SongMeta): ImportTrack {
  const sync = syncOf(meta?.sync)
  const extra: Record<string, string[]> = { isrc: [hit.isrc] }
  if (meta?.songwriters?.length) extra.songwriters = meta.songwriters
  const artists = [hit.artist, ...(meta?.featured ?? [])].filter(Boolean)
  if (artists.length > 1) extra.artists = artists
  return {
    id: hit.isrc,
    name: hit.title,
    artist: hit.artist,
    album: hit.album,
    duration: hit.duration,
    cover: hit.cover,
    sync,
    aiSynced: meta ? isAiSynced(meta) : undefined,
    pageUrl: meta?.page ?? `${LRCRED_URL}/s/${hit.isrc}`,
    extraMetadata: extra,
    fetchLyrics: async () => await ttmlToText(await getTtml(hit.isrc)),
    fetchTtml: sync === 'word' || sync === 'line' ? () => getTtml(hit.isrc) : undefined,
  }
}

/** How many results get their timing looked up straight away */
const DETAILED_RESULTS = 8

export async function searchLrcRed(query: string): Promise<ImportTrack[]> {
  const response = await lrcGet(`/search.json?q=${encodeURIComponent(query)}`)
  const json = (await response.json()) as { hits?: SearchHit[] }
  const hits = json.hits ?? []
  // Search results don't say how the lyrics are timed, so ask for the top few, four at a time
  const metas: (SongMeta | undefined)[] = []
  const top = hits.slice(0, DETAILED_RESULTS)
  for (let i = 0; i < top.length; i += 4) {
    const batch = await Promise.all(
      top.slice(i, i + 4).map((hit) =>
        lrcGet(`/s/${encodeURIComponent(hit.isrc)}.json`)
          .then((r) => r.json() as Promise<SongMeta>)
          .catch(() => undefined),
      ),
    )
    metas.push(...batch)
  }
  return hits.map((hit, i) => toTrack(hit, metas[i]))
}

/** Loads a song's metadata later, for results that weren't looked up during the search */
export async function lrcRedDetails(track: ImportTrack): Promise<ImportTrack> {
  if (track.sync) return track
  const meta = (await (
    await lrcGet(`/s/${encodeURIComponent(String(track.id))}.json`)
  ).json()) as SongMeta
  return toTrack(
    {
      isrc: String(track.id),
      title: track.name,
      artist: track.artist,
      album: track.album,
      duration: track.duration,
      cover: track.cover,
    },
    meta,
  )
}
