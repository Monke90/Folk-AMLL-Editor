// Genius search and lyrics for the Genius panel. Searching with the user's access token goes
// to Genius's API, which allows browsers; without one, Genius's own site search is used,
// through Folk's proxy. Lyrics come from the song's public embed, as in the lyrics import
// (derived from NaeNae-AMLL-TTML-TOOL, AGPL-3.0).
import { extractLyricsFromEmbed, searchGenius } from '@core/lyricsImport/sources/genius'
import { ImportHttpError, fetchChecked } from '@core/lyricsImport/sources/http'
import { DEFAULT_CORS_PROXY } from '@core/spotmatch/engine'

import { usePrefStore } from '@states/stores'

export interface GeniusSong {
  id: number
  title: string
  artist: string
  cover?: string
  url?: string
}

const proxied = (url: string) =>
  `${usePrefStore().spotMatchProxy.trim() || DEFAULT_CORS_PROXY}${encodeURIComponent(url)}`

/** Tries the address itself, then through the proxy */
async function fetchText(url: string): Promise<string> {
  let lastError: unknown
  for (const target of [url, proxied(url)]) {
    try {
      return await (await fetchChecked(target, 'Genius')).text()
    } catch (e) {
      lastError = e
    }
  }
  throw lastError
}

interface SiteSearch {
  response?: {
    sections?: {
      hits?: {
        result?: {
          id: number
          title: string
          primary_artist?: { name: string }
          artist_names?: string
          song_art_image_thumbnail_url?: string
          url?: string
        }
      }[]
    }[]
  }
}

/** Search Genius for songs, with the access token when there is one */
export async function searchGeniusSongs(query: string, token: string): Promise<GeniusSong[]> {
  if (!query.trim()) return []
  if (token) {
    const tracks = await searchGenius(query, token)
    return tracks.map((t) => ({
      id: Number(t.id),
      title: t.name,
      artist: t.artist,
      cover: t.cover,
    }))
  }
  const text = await fetchText(
    `https://genius.com/api/search/song?per_page=10&q=${encodeURIComponent(query)}`,
  )
  let json: SiteSearch
  try {
    json = JSON.parse(text) as SiteSearch
  } catch {
    throw new ImportHttpError('Genius search sent back something unexpected', 0)
  }
  return (json.response?.sections ?? [])
    .flatMap((s) => s.hits ?? [])
    .flatMap(({ result: r }) =>
      r
        ? [
            {
              id: r.id,
              title: r.title,
              artist: r.primary_artist?.name ?? r.artist_names ?? '',
              cover: r.song_art_image_thumbnail_url,
              url: r.url,
            },
          ]
        : [],
    )
}

/** A Genius song's lyrics as plain text, section headers included */
export async function fetchGeniusLyrics(songId: number): Promise<string> {
  return extractLyricsFromEmbed(await fetchText(`https://genius.com/songs/${songId}/embed.js`))
}
