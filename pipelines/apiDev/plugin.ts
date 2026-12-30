import type { Plugin } from 'vite'

/**
 * Serves the functions in /api from the dev server, the way Vercel serves them on the
 * website, so features that use them (SpotMatch) work while developing.
 */
export function apiDevPlugin(): Plugin {
  return {
    name: 'folk-api-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/spotmatch', async (req, res) => {
        const { default: handler } = await server.ssrLoadModule('/api/spotmatch.ts')
        const url = `http://${req.headers.host}${req.originalUrl ?? req.url}`
        const headers = new Headers()
        for (const [k, v] of Object.entries(req.headers))
          if (typeof v === 'string') headers.set(k, v)
        const response: Response = await handler(new Request(url, { method: req.method, headers }))
        res.statusCode = response.status
        response.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(await response.text())
      })
    },
  }
}
