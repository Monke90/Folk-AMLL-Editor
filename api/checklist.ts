/**
 * Folk's TTML checklist sync, as a Vercel edge function at /api/checklist.
 *
 * The browser signs in with Discord (scope `identify`) and sends that token here. This
 * function asks Discord whose token it is, then reads or writes that user's checklist.
 *
 * Storage is an Upstash Redis database over its REST API. On Vercel, add one from the
 * Marketplace (Storage → Upstash for Redis); it sets KV_REST_API_URL and KV_REST_API_TOKEN.
 * UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN work too. Kept per user: the Discord ID,
 * the checklist, and for ten minutes which Discord ID a token belongs to (as a hash).
 */
import {
  CHECKLIST_LIMITS,
  type ChecklistEntry,
  mergeChecklists,
  normalizeChecklist,
  pruneMarkers,
} from '../src/core/checklist/logic'

export const config = { runtime: 'edge' }

interface User {
  id: string
  name: string
  username: string
  avatarUrl: string
}
interface Store {
  get(key: string): Promise<string | null>
  set(key: string, value: string, seconds?: number): Promise<void>
  incr(key: string, seconds: number): Promise<number>
}

const MAX_BODY = 1_000_000
const REQUESTS_PER_MINUTE = 60

/**
 * The desktop app's pages: tauri://localhost on macOS and Linux, tauri.localhost on Windows.
 * Sign-in is a bearer token, not a cookie, so letting these read answers gives them nothing
 * they don't already hold.
 */
const DESKTOP_ORIGINS = new Set([
  'tauri://localhost',
  'http://tauri.localhost',
  'https://tauri.localhost',
])
const corsHeaders = (origin: string) => ({
  'access-control-allow-origin': origin,
  'access-control-allow-methods': 'GET, PUT',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-max-age': '86400',
  vary: 'Origin',
})

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })

// ---- Storage ----

function upstash(): Store | null {
  const env =
    (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  const run = async (command: (string | number)[]) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(command),
    })
    if (!res.ok) throw new Error(`storage ${res.status}`)
    return ((await res.json()) as { result: unknown }).result
  }
  return {
    get: async (key) => (await run(['GET', key])) as string | null,
    set: async (key, value, seconds) => {
      await run(seconds ? ['SET', key, value, 'EX', seconds] : ['SET', key, value])
    },
    incr: async (key, seconds) => {
      const n = (await run(['INCR', key])) as number
      if (n === 1) await run(['EXPIRE', key, seconds])
      return n
    },
  }
}

/** Set by Folk's dev server only (pipelines/apiDev): an in-memory store and a fake user */
interface DevHooks {
  store: Store
  user: User
}
const devHooks = () => (globalThis as { __FOLK_API_DEV__?: DevHooks }).__FOLK_API_DEV__

// ---- Discord ----

async function sha256(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

function avatarUrl(id: string, avatar: string | null) {
  if (avatar) return `https://cdn.discordapp.com/avatars/${id}/${avatar}.png?size=96`
  const index = Number((BigInt(id) >> 22n) % 6n)
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`
}

async function whoIs(token: string, store: Store): Promise<User | null | 'unavailable'> {
  const dev = devHooks()
  if (dev) return token === 'folk-dev-token' ? dev.user : null
  const cacheKey = `folk:tok:${await sha256(token)}`
  const cached = await store.get(cacheKey)
  if (cached) return JSON.parse(cached) as User
  let res: Response
  try {
    res = await fetch('https://discord.com/api/v10/users/@me', {
      headers: { authorization: `Bearer ${token}` },
    })
  } catch {
    return 'unavailable'
  }
  if (res.status === 401) return null
  if (!res.ok) return 'unavailable'
  const me = (await res.json()) as {
    id: string
    username: string
    global_name?: string | null
    avatar: string | null
  }
  const user: User = {
    id: me.id,
    name: me.global_name || me.username,
    username: me.username,
    avatarUrl: avatarUrl(me.id, me.avatar),
  }
  await store.set(cacheKey, JSON.stringify(user), 600)
  return user
}

// ---- Handler ----

export default async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get('origin')
  const desktop = !!origin && DESKTOP_ORIGINS.has(origin)
  if (req.method === 'OPTIONS')
    return new Response(
      null,
      desktop ? { status: 204, headers: corsHeaders(origin) } : { status: 403 },
    )
  const res = await handle(req, origin, desktop)
  if (desktop) for (const [k, v] of Object.entries(corsHeaders(origin))) res.headers.set(k, v)
  return res
}

async function handle(req: Request, origin: string | null, desktop: boolean) {
  // Browsers send Origin on PUT; only Folk's own pages (the website and the desktop app) may write
  if (req.method !== 'GET' && req.method !== 'PUT')
    return new Response('Only GET and PUT are allowed', { status: 405 })
  if (origin && !desktop && origin !== new URL(req.url).origin)
    return json({ error: 'origin' }, 403)

  const store = devHooks()?.store ?? upstash()
  if (!store) return json({ error: 'not_configured' }, 503)

  const token = req.headers.get('authorization')?.match(/^Bearer (\S{10,200})$/)?.[1]
  if (!token) return json({ error: 'signed_out' }, 401)
  const user = await whoIs(token, store)
  if (user === 'unavailable') return json({ error: 'discord_unavailable' }, 502)
  if (!user) return json({ error: 'signed_out' }, 401)

  const minute = Math.floor(Date.now() / 60000)
  if ((await store.incr(`folk:rl:${user.id}:${minute}`, 90)) > REQUESTS_PER_MINUTE)
    return json({ error: 'slow_down' }, 429)

  const key = `folk:checklist:${user.id}`
  const saved = normalizeChecklist(JSON.parse((await store.get(key)) ?? '[]'))
  if (req.method === 'GET') return json({ user, entries: saved })

  const text = await req.text()
  if (text.length > MAX_BODY) return json({ error: 'too_large' }, 413)
  let incoming: ChecklistEntry[]
  try {
    incoming = normalizeChecklist((JSON.parse(text) as { entries?: unknown }).entries)
  } catch {
    return json({ error: 'bad_json' }, 400)
  }
  // Merge rather than replace, so two devices saving at once both keep their changes
  const merged = pruneMarkers(mergeChecklists(saved, incoming)).slice(0, CHECKLIST_LIMITS.entries)
  await store.set(key, JSON.stringify(merged))
  return json({ user, entries: merged })
}
