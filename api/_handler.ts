import type { SyncStore } from './_store.js'

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const MAX_BODY = 2_000_000

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

function validCode(code: unknown): code is string {
  return typeof code === 'string' && code.length === 8 && [...code].every((c) => ALPHABET.includes(c))
}

function newCode(): string {
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  return [...bytes].map((b) => ALPHABET[b % 32]).join('')
}

async function readBody(req: Request): Promise<Record<string, unknown> | null> {
  const text = await req.text()
  if (text.length > MAX_BODY) return null
  try {
    const parsed: unknown = JSON.parse(text)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Framework-free handler shared by the Vercel function and the Vite dev server. */
export async function handleSync(req: Request, store: SyncStore | null, now = Date.now()): Promise<Response> {
  if (!store) return json(503, { error: 'sync-disabled' })
  try {
    if (req.method === 'GET') {
      const code = new URL(req.url).searchParams.get('code')
      if (!validCode(code)) return json(400, { error: 'bad-code' })
      const rec = await store.get(code)
      return rec ? json(200, rec) : json(404, { error: 'not-found' })
    }
    if (req.method === 'POST') {
      const body = await readBody(req)
      if (!body || !('data' in body)) return json(400, { error: 'bad-body' })
      for (let i = 0; i < 5; i++) {
        const code = newCode()
        const rec = await store.create(code, body.data, now)
        if (rec) return json(201, { code, rev: rec.rev, updatedAt: rec.updatedAt })
      }
      return json(500, { error: 'code-collision' })
    }
    if (req.method === 'PUT') {
      const body = await readBody(req)
      if (!body || !validCode(body.code) || typeof body.baseRev !== 'number' || !('data' in body)) return json(400, { error: 'bad-body' })
      const result = await store.update(body.code, body.baseRev, body.data, now)
      if (result.ok) return json(200, { rev: result.record.rev, updatedAt: result.record.updatedAt })
      if (result.reason === 'conflict') return json(409, result.current)
      return json(404, { error: 'not-found' })
    }
    return json(405, { error: 'method-not-allowed' })
  } catch {
    return json(502, { error: 'store-unavailable' })
  }
}
