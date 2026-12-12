/** Storage behind /api/sync: Upstash Redis REST in production, a Map in dev/tests. */
export interface SyncRecord {
  rev: number
  updatedAt: number
  data: unknown
}

export type WriteResult = { ok: true; record: SyncRecord } | { ok: false; reason: 'conflict'; current: SyncRecord } | { ok: false; reason: 'missing' }

export interface SyncStore {
  get(code: string): Promise<SyncRecord | null>
  create(code: string, data: unknown, now: number): Promise<SyncRecord | null>
  update(code: string, baseRev: number, data: unknown, now: number): Promise<WriteResult>
}

export const TTL_SECONDS = 365 * 24 * 60 * 60
const key = (code: string) => `vnr202:sync:${code}`

export function memoryStore(): SyncStore {
  const map = new Map<string, SyncRecord>()
  return {
    async get(code) {
      return map.get(code) ?? null
    },
    async create(code, data, now) {
      if (map.has(code)) return null
      const record = { rev: 1, updatedAt: now, data }
      map.set(code, record)
      return record
    },
    async update(code, baseRev, data, now) {
      const current = map.get(code)
      if (!current) return { ok: false, reason: 'missing' }
      if (current.rev !== baseRev) return { ok: false, reason: 'conflict', current }
      const record = { rev: current.rev + 1, updatedAt: now, data }
      map.set(code, record)
      return { ok: true, record }
    },
  }
}

// KEYS[1]=key ARGV[1]=mode(create|update) ARGV[2]=baseRev ARGV[3]=json ARGV[4]=ttl ARGV[5]=now
// The payload is spliced in as raw text: a cjson round-trip would turn empty objects into arrays.
const WRITE_SCRIPT = `
local cur = redis.call('GET', KEYS[1])
local function record(rev)
  return '{"rev":' .. rev .. ',"updatedAt":' .. tonumber(ARGV[5]) .. ',"data":' .. ARGV[3] .. '}'
end
if ARGV[1] == 'create' then
  if cur then return {'exists'} end
  local rec = record(1)
  redis.call('SET', KEYS[1], rec, 'EX', tonumber(ARGV[4]))
  return {'ok', rec}
end
if not cur then return {'missing'} end
local rev = tonumber(cjson.decode(cur).rev)
if rev ~= tonumber(ARGV[2]) then return {'conflict', cur} end
local rec = record(rev + 1)
redis.call('SET', KEYS[1], rec, 'EX', tonumber(ARGV[4]))
return {'ok', rec}
`

type Fetch = typeof fetch

export function upstashStore(url: string, token: string, fetchImpl: Fetch = fetch): SyncStore {
  async function command(args: (string | number)[]): Promise<unknown> {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    })
    if (!res.ok) throw new Error(`Upstash ${res.status}`)
    const body = (await res.json()) as { result?: unknown; error?: string }
    if (body.error) throw new Error(body.error)
    return body.result
  }
  const write = async (mode: 'create' | 'update', code: string, baseRev: number, data: unknown, now: number) =>
    (await command(['EVAL', WRITE_SCRIPT, 1, key(code), mode, baseRev, JSON.stringify(data), TTL_SECONDS, now])) as string[]

  return {
    async get(code) {
      const raw = (await command(['GET', key(code)])) as string | null
      return raw ? (JSON.parse(raw) as SyncRecord) : null
    },
    async create(code, data, now) {
      const [status, rec] = await write('create', code, 0, data, now)
      return status === 'ok' ? (JSON.parse(rec) as SyncRecord) : null
    },
    async update(code, baseRev, data, now) {
      const [status, rec] = await write('update', code, baseRev, data, now)
      if (status === 'ok') return { ok: true, record: JSON.parse(rec) as SyncRecord }
      if (status === 'conflict') return { ok: false, reason: 'conflict', current: JSON.parse(rec) as SyncRecord }
      return { ok: false, reason: 'missing' }
    },
  }
}

export function storeFromEnv(env: Record<string, string | undefined>): SyncStore | null {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN
  return url && token ? upstashStore(url, token) : null
}
