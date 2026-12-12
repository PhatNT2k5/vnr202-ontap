import type { Plugin } from 'vite'
import { handleSync } from '../api/_handler.js'
import { memoryStore, storeFromEnv } from '../api/_store.js'

/** `npm run dev` serves /api/sync from an in-memory store (or Upstash if env vars exist). */
export function devSyncPlugin(): Plugin {
  const store = storeFromEnv(process.env) ?? memoryStore()
  return {
    name: 'dev-sync-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/sync', async (req, res) => {
        const chunks: Buffer[] = []
        for await (const c of req) chunks.push(c as Buffer)
        const body = chunks.length ? Buffer.concat(chunks).toString('utf8') : undefined
        const request = new Request(`http://localhost${req.originalUrl ?? req.url ?? '/api/sync'}`, {
          method: req.method,
          headers: { 'Content-Type': 'application/json' },
          body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
        })
        const response = await handleSync(request, store)
        res.statusCode = response.status
        response.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(await response.text())
      })
    },
  }
}
