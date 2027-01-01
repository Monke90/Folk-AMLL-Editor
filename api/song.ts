/**
 * Downloads of free songs for "Get a song" (src/core/songs), as a Vercel edge function at
 * /api/song?url=…, for when the music host's own server doesn't let the page download
 * directly. Only the Internet Archive and Jamendo, which share public-domain and Creative
 * Commons music, are allowed, so this can't be used as an open proxy. The audio streams
 * through as it arrives (the other proxy, spotmatch.ts, reads text).
 */
export const config = { runtime: 'edge' }

/** The hosts, and the servers they hand files out from */
function allowed(host: string) {
  return (
    host === 'archive.org' ||
    host.endsWith('.archive.org') ||
    host === 'api.jamendo.com' ||
    host.endsWith('.jamendo.com')
  )
}
const DESKTOP_ORIGINS = new Set([
  'tauri://localhost',
  'http://tauri.localhost',
  'https://tauri.localhost',
])
/** Bigger files are refused: a song, even in FLAC, is well under this */
const MAX_BYTES = 300 * 1024 * 1024

export default async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get('origin') ?? ''
  const cors: Record<string, string> = DESKTOP_ORIGINS.has(origin)
    ? { 'access-control-allow-origin': origin, vary: 'origin' }
    : {}
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'GET') return new Response('Only GET is allowed', { status: 405 })
  let url: URL
  try {
    url = new URL(new URL(req.url).searchParams.get('url') ?? '')
  } catch {
    return new Response('Missing or bad url', { status: 400 })
  }
  if (url.protocol !== 'https:' || !allowed(url.hostname))
    return new Response('Host not allowed', { status: 403 })

  // Redirects are followed one at a time, so each hop is checked against the list too
  let res: Response | undefined
  for (let hop = 0; hop < 5; hop++) {
    try {
      res = await fetch(url, {
        redirect: 'manual',
        headers: {
          'user-agent': 'FolkAMLLEditor/1.1 (+https://github.com/Monke90/Folk-AMLL-Editor)',
        },
      })
    } catch {
      return new Response('Upstream request failed', { status: 502, headers: cors })
    }
    const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null
    if (!next) break
    url = new URL(next, url)
    if (url.protocol !== 'https:' || !allowed(url.hostname))
      return new Response('Redirect to a host that is not allowed', { status: 403, headers: cors })
  }
  if (!res || (res.status >= 300 && res.status < 400))
    return new Response('Too many redirects', { status: 502, headers: cors })
  const size = Number(res.headers.get('content-length') ?? 0)
  if (size > MAX_BYTES) return new Response('File too large', { status: 413, headers: cors })

  const headers: Record<string, string> = {
    'content-type': res.headers.get('content-type') ?? 'application/octet-stream',
    'cache-control': 'no-store',
    ...cors,
    'cross-origin-resource-policy': DESKTOP_ORIGINS.has(origin) ? 'cross-origin' : 'same-origin',
  }
  if (size) headers['content-length'] = String(size)
  return new Response(res.body, { status: res.status, headers })
}
