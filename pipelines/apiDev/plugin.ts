import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin, ViteDevServer } from 'vite'

/**
 * Serves the functions in /api from the dev server, the way Vercel serves them on the
 * website, so features that use them (SpotMatch, the checklist sync) work while developing.
 */
export function apiDevPlugin(): Plugin {
  return {
    name: 'folk-api-dev',
    apply: 'serve',
    configureServer(server) {
      installDevHooks()
      for (const name of ['spotmatch', 'checklist', 'song'])
        server.middlewares.use(`/api/${name}`, (req, res) => serve(server, name, req, res))
    },
  }
}

async function serve(
  server: ViteDevServer,
  name: string,
  req: IncomingMessage,
  res: ServerResponse,
) {
  const { default: handler } = await server.ssrLoadModule(`/api/${name}.ts`)
  const url = `http://${req.headers.host}${(req as { originalUrl?: string }).originalUrl ?? req.url}`
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
  const method = req.method ?? 'GET'
  let body: string | undefined
  if (method !== 'GET' && method !== 'HEAD') {
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    body = Buffer.concat(chunks).toString('utf8')
  }
  const response: Response = await handler(new Request(url, { method, headers, body }))
  res.statusCode = response.status
  response.headers.forEach((v, k) => res.setHeader(k, v))
  // As bytes: /api/song passes audio through
  res.end(Buffer.from(await response.arrayBuffer()))
}

/**
 * For /api/checklist while developing: an in-memory store instead of Upstash, and the token
 * "dev-token" signs in as a made-up user instead of asking Discord. Only this dev server sets
 * them; the deployed function never sees them.
 */
function installDevHooks() {
  const data = new Map<string, string>()
  ;(globalThis as Record<string, unknown>).__FOLK_API_DEV__ = {
    store: {
      get: async (key: string) => data.get(key) ?? null,
      set: async (key: string, value: string) => void data.set(key, value),
      incr: async (key: string) => {
        const n = Number(data.get(key) ?? 0) + 1
        data.set(key, String(n))
        return n
      },
    },
    user: {
      id: '80351110224678912',
      name: 'Dev Tester',
      username: 'devtester',
      avatarUrl: 'https://cdn.discordapp.com/embed/avatars/1.png',
    },
  }
}
