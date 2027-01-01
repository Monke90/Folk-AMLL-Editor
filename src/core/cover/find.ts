/**
 * Finds a song's album cover from whatever is known about it, for Discord Rich Presence and
 * its preview. Only public, documented catalog APIs are used, the way they are meant to be:
 *
 * - Spotify's oEmbed endpoint, for a track's picture by its ID
 * - Apple's iTunes Search API (search and lookup)
 * - Deezer's public API (search, and tracks by ISRC)
 * - MusicBrainz with the Cover Art Archive (open data)
 * - Genius's API, only with the user's own access token
 *
 * Each clue is tried in turn until one gives a cover:
 *
 * 1. A Spotify track ID: the lyrics' metadata, or one in the lyrics' or audio file's name
 * 2. The ISRC in the lyrics' metadata
 * 3. The Apple Music ID in the lyrics' metadata
 * 4. A title and artist: the lyrics' metadata, the tags inside the audio file, then songs
 *    guessed from the audio file's and the lyrics file's names
 * 5. With a Genius token: a few lines of the lyrics, which Genius matches to a song
 *
 * A search result counts only when its title closely matches (and its artist, when one is
 * known), so a vague guess never brings the wrong album. Answers, including "nothing found",
 * are kept for the session.
 */
import { geniusAccessToken } from '@core/lyricsImport/storage'
import {
  fetchSafeText,
  isValidSpotifyTrackId,
  normalize,
  scoreArtists,
  similarity,
  stripDashSuffix,
  stripParentheses,
} from '@core/spotmatch/engine'

export interface SongGuess {
  title: string
  artist?: string
}

export interface CoverClues {
  spotifyIds: string[]
  isrc?: string
  appleMusicId?: string
  /** Title and artist guesses, best first */
  songs: SongGuess[]
  /** A few lines of the lyrics, to search on Genius */
  lyricsSample?: string
}

const cache = new Map<string, Promise<string | undefined>>()
function once(key: string, find: () => Promise<string | undefined>) {
  let found = cache.get(key)
  if (!found) {
    found = find().catch(() => undefined)
    cache.set(key, found)
  }
  return found
}

async function getJson<T>(url: string): Promise<T | undefined> {
  const text = await fetchSafeText(url)
  if (!text) return undefined
  try {
    return JSON.parse(text) as T
  } catch {
    return undefined
  }
}

const bare = (title: string) => normalize(stripDashSuffix(stripParentheses(title)))
const titleMatches = (want: string, got = '') => {
  const a = bare(want)
  const b = bare(got)
  return !!a && !!b && (a === b || similarity(a, b) >= 0.8)
}
const artistMatches = (want: string | undefined, got = '') =>
  !want || scoreArtists([want], got) >= 0.5
const matches = (song: SongGuess, title?: string, artist?: string) =>
  titleMatches(song.title, title) && artistMatches(song.artist, artist)

//#region Spotify oEmbed
const bySpotifyId = (id: string) =>
  once(`spotify:${id}`, async () => {
    const track = encodeURIComponent(`https://open.spotify.com/track/${id}`)
    return (
      await getJson<{ thumbnail_url?: string }>(`https://open.spotify.com/oembed?url=${track}`)
    )?.thumbnail_url
  })
//#endregion

//#region iTunes Search API
interface ItunesResult {
  results?: { trackName?: string; artistName?: string; artworkUrl100?: string }[]
}
/** Apple's 100 px artwork address, asked for at 600 px */
const bigArtwork = (url?: string) => url?.replace(/\/\d+x\d+bb\./, '/600x600bb.')

async function itunesSearch(song: SongGuess) {
  const term = encodeURIComponent([song.artist, song.title].filter(Boolean).join(' '))
  const json = await getJson<ItunesResult>(
    `https://itunes.apple.com/search?media=music&entity=song&limit=10&term=${term}`,
  )
  const hit = json?.results?.find(
    (r) => r.artworkUrl100 && matches(song, r.trackName, r.artistName),
  )
  return bigArtwork(hit?.artworkUrl100)
}

const byAppleId = (id: string) =>
  once(`apple:${id}`, async () => {
    const json = await getJson<ItunesResult>(
      `https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}`,
    )
    return bigArtwork(json?.results?.[0]?.artworkUrl100)
  })
//#endregion

//#region Deezer
interface DeezerTrack {
  title?: string
  artist?: { name?: string }
  album?: { cover_xl?: string; cover_big?: string }
}
const deezerCover = (t?: DeezerTrack) => t?.album?.cover_xl || t?.album?.cover_big || undefined

async function deezerSearch(song: SongGuess) {
  const q = song.artist ? `artist:"${song.artist}" track:"${song.title}"` : song.title
  const json = await getJson<{ data?: DeezerTrack[] }>(
    `https://api.deezer.com/search?limit=10&q=${encodeURIComponent(q)}`,
  )
  return deezerCover(json?.data?.find((t) => matches(song, t.title, t.artist?.name)))
}

const deezerByIsrc = async (isrc: string) =>
  deezerCover(
    await getJson<DeezerTrack>(`https://api.deezer.com/track/isrc:${encodeURIComponent(isrc)}`),
  )
//#endregion

//#region MusicBrainz + Cover Art Archive
interface MbRecording {
  title?: string
  'artist-credit'?: { name?: string }[]
  releases?: { id: string; 'release-group'?: { id: string } }[]
}

/** The front cover of the first release group (or release) that has one */
async function coverArt(recordings: MbRecording[]) {
  for (const rec of recordings.slice(0, 3)) {
    for (const rel of (rec.releases ?? []).slice(0, 3)) {
      const target = rel['release-group']
        ? `release-group/${rel['release-group'].id}`
        : `release/${rel.id}`
      const art = await getJson<{
        images?: { front?: boolean; image?: string; thumbnails?: Record<string, string> }[]
      }>(`https://coverartarchive.org/${target}`)
      const front = art?.images?.find((i) => i.front) ?? art?.images?.[0]
      const url = front?.thumbnails?.['500'] ?? front?.thumbnails?.large ?? front?.image
      if (url) return url.replace(/^http:/, 'https:')
    }
  }
  return undefined
}

async function musicBrainzSearch(song: SongGuess) {
  const esc = (s: string) => s.replace(/["\\]/g, '')
  const query = [`recording:"${esc(song.title)}"`, song.artist && `artist:"${esc(song.artist)}"`]
    .filter(Boolean)
    .join(' AND ')
  const json = await getJson<{ recordings?: MbRecording[] }>(
    `https://musicbrainz.org/ws/2/recording?fmt=json&limit=5&query=${encodeURIComponent(query)}`,
  )
  const hits = (json?.recordings ?? []).filter((r) =>
    matches(song, r.title, (r['artist-credit'] ?? []).map((a) => a.name).join(', ')),
  )
  return coverArt(hits)
}

async function musicBrainzByIsrc(isrc: string) {
  const json = await getJson<{ recordings?: MbRecording[] }>(
    `https://musicbrainz.org/ws/2/isrc/${encodeURIComponent(isrc)}?fmt=json&inc=releases+release-groups`,
  )
  return coverArt(json?.recordings ?? [])
}
//#endregion

const byIsrc = (isrc: string) =>
  once(`isrc:${isrc}`, async () => (await deezerByIsrc(isrc)) ?? (await musicBrainzByIsrc(isrc)))

const bySong = (song: SongGuess) =>
  once(`song:${normalize(song.artist ?? '')}|${normalize(song.title)}`, async () => {
    for (const source of [itunesSearch, deezerSearch, musicBrainzSearch]) {
      const cover = await source(song).catch(() => undefined)
      if (cover) return cover
    }
    return undefined
  })

/** With the user's own Genius token: the song these lyrics belong to */
const byLyrics = (sample: string, token: string) =>
  once(`lyrics:${normalize(sample)}`, async () => {
    const { searchGenius } = await import('@core/lyricsImport/sources/genius')
    const hit = (await searchGenius(sample, token))[0]
    if (!hit?.name) return undefined
    return (await bySong({ title: hit.name, artist: hit.artist || undefined })) ?? hit.cover
  })

/** The first cover any clue gives; `stale` stops the search once the clues have changed */
export async function findCover(clues: CoverClues, stale: () => boolean) {
  const token = geniusAccessToken.value
  const steps: (() => Promise<string | undefined>)[] = [
    ...clues.spotifyIds.filter(isValidSpotifyTrackId).map((id) => () => bySpotifyId(id)),
    ...(clues.isrc ? [() => byIsrc(clues.isrc!)] : []),
    ...(clues.appleMusicId ? [() => byAppleId(clues.appleMusicId!)] : []),
    ...clues.songs.map((s) => () => bySong(s)),
    ...(clues.lyricsSample && token ? [() => byLyrics(clues.lyricsSample!, token)] : []),
  ]
  for (const step of steps) {
    if (stale()) return undefined
    const cover = await step()
    if (cover) return cover
  }
  return undefined
}
