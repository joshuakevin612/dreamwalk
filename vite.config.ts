import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Dev-only: serve /api/<name> from api/<name>.ts using the Web Request/Response handlers. */
function devApi(mode: string): Plugin {
  return {
    name: 'dreamwalk-dev-api',
    apply: 'serve',
    configureServer(server) {
      // Server-side only: copy non-VITE vars into process.env (never sent to the client).
      const env = loadEnv(mode, process.cwd(), '')
      for (const [k, v] of Object.entries(env)) {
        if (!k.startsWith('VITE_') && process.env[k] === undefined) process.env[k] = v
      }

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
        const match = /^\/api\/([A-Za-z0-9_-]+)\/?$/.exec(url.pathname)
        if (!match) return next()
        try {
          const mod = await server.ssrLoadModule(`/api/${match[1]}.ts`)
          const method = (req.method ?? 'GET').toUpperCase()
          const handler = mod[method]
          if (typeof handler !== 'function') {
            res.statusCode = 405
            res.setHeader('content-type', 'application/json')
            res.end(JSON.stringify({ error: 'Wrong rite for this door.', code: 'bad_request' }))
            return
          }
          const chunks: Buffer[] = []
          if (method !== 'GET' && method !== 'HEAD') {
            for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : c)
          }
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) {
            if (Array.isArray(v)) v.forEach((x) => headers.append(k, x))
            else if (v !== undefined) headers.set(k, v)
          }
          const request = new Request(url, {
            method,
            headers,
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          })
          const response: Response = await handler(request)
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (err) {
          server.config.logger.error(`[api] ${(err as Error).message}`)
          res.statusCode = 502
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ error: 'The oracle fell silent. Try the rite again.', code: 'upstream' }))
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => ({ plugins: [react(), devApi(mode)] }))
