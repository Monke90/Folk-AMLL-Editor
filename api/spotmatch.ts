/**
 * Folk's own CORS proxy for SpotMatch and the Genius panel, as a Vercel edge function at
 * /api/spotmatch?url=…
 *
 * Spotify's pages and catalog API only answer Spotify's own site, so the browser can't call
 * them directly. This forwards GET requests to the few hosts SpotMatch needs and nothing
 * else, so it can't be used as an open proxy.
 */
export const config = { runtime: 'edge' }

const ALLOWED_HOSTS = new Set([
  'open.spotify.com',
  'api-partner.spotify.com',
  'lyrics.rmmreviv.al',
  // The Genius panel: song search without a token, and the lyrics embed
  'genius.com',
  // Song covers for Discord (core/cover/find.ts): public catalog APIs
  'itunes.apple.com',
  'api.deezer.com',
  'musicbrainz.org',
  'coverartarchive.org',
])
/** The desktop app's page origins, which call the website's proxy */
const DESKTOP_ORIGINS = new Set([
  'tauri://localhost',
  'http://tauri.localhost',
  'https://tauri.localhost',
])
/** Request headers passed on; everything else (cookies included) is dropped */
const FORWARDED_HEADERS = ['authorization', 'accept', 'accept-language', 'app-platform']

export default async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get('origin') ?? ''
  const cors: Record<string, string> = DESKTOP_ORIGINS.has(origin)
    ? {
        'access-control-allow-origin': origin,
        'access-control-allow-headers': FORWARDED_HEADERS.join(', '),
        vary: 'origin',
      }
    : {}
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'GET') return new Response('Only GET is allowed', { status: 405 })
  const target = new URL(req.url).searchParams.get('url')
  let url: URL
  try {
    url = new URL(target ?? '')
  } catch {
    return new Response('Missing or bad url', { status: 400 })
  }
  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname))
    return new Response('Host not allowed', { status: 403 })

  const headers = new Headers({
    // MusicBrainz asks every client to name itself
    'user-agent': url.hostname.endsWith('musicbrainz.org')
      ? 'FolkAMLLEditor/1.1 ( https://github.com/Monke90/Folk-AMLL-Editor )'
      : 'Mozilla/5.0 (compatible; FolkAMLLEditor)',
  })
  for (const name of FORWARDED_HEADERS) {
    const value = req.headers.get(name)
    if (value) headers.set(name, value)
  }
  try {
    const res = await fetch(url, { headers, redirect: 'follow' })
    return new Response(await res.text(), {
      status: res.status,
      headers: {
        'content-type': res.headers.get('content-type') ?? 'text/plain',
        'cache-control': 'no-store',
        ...cors,
        // The site is cross-origin isolated (COEP credentialless, which still checks CORS fetches)
        'cross-origin-resource-policy': DESKTOP_ORIGINS.has(origin)
          ? 'cross-origin'
          : 'same-origin',
      },
    })
  } catch {
    return new Response('Upstream request failed', { status: 502 })
  }
}
