/**
 * Folk's proxy for DeepL, as a Vercel edge function at /api/translate?url=…
 *
 * DeepL's API doesn't answer browsers, so the translate tool sends DeepL requests here. It
 * forwards POST requests to DeepL's two API hosts only, with the user's own key; nothing is
 * stored or logged.
 */
export const config = { runtime: 'edge' }

const ALLOWED_HOSTS = new Set(['api.deepl.com', 'api-free.deepl.com'])
const DESKTOP_ORIGINS = new Set([
  'tauri://localhost',
  'http://tauri.localhost',
  'https://tauri.localhost',
])
const FORWARDED_HEADERS = ['authorization', 'content-type']

export default async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get('origin') ?? ''
  const cors: Record<string, string> = DESKTOP_ORIGINS.has(origin)
    ? {
        'access-control-allow-origin': origin,
        'access-control-allow-headers': FORWARDED_HEADERS.join(', '),
        'access-control-allow-methods': 'POST',
        vary: 'origin',
      }
    : {}
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (req.method !== 'POST') return new Response('Only POST is allowed', { status: 405 })
  let url: URL
  try {
    url = new URL(new URL(req.url).searchParams.get('url') ?? '')
  } catch {
    return new Response('Missing or bad url', { status: 400 })
  }
  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname))
    return new Response('Host not allowed', { status: 403 })

  const headers = new Headers()
  for (const name of FORWARDED_HEADERS) {
    const value = req.headers.get(name)
    if (value) headers.set(name, value)
  }
  try {
    const res = await fetch(url, { method: 'POST', headers, body: await req.text() })
    return new Response(await res.text(), {
      status: res.status,
      headers: {
        'content-type': res.headers.get('content-type') ?? 'application/json',
        'cache-control': 'no-store',
        ...cors,
        'cross-origin-resource-policy': DESKTOP_ORIGINS.has(origin)
          ? 'cross-origin'
          : 'same-origin',
      },
    })
  } catch {
    return new Response('Upstream request failed', { status: 502 })
  }
}
