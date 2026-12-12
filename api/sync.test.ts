import { describe, expect, it } from 'vitest'
import { handleSync } from './_handler'
import { memoryStore, upstashStore } from './_store'

const URL_BASE = 'http://localhost/api/sync'

function req(method: string, body?: unknown, query = ''): Request {
  return new Request(URL_BASE + query, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: { 'Content-Type': 'application/json' } })
}

describe('/api/sync', () => {
  it('creates, reads and updates a record', async () => {
    const store = memoryStore()
    const created = await handleSync(req('POST', { data: { stats: {} } }), store, 1000)
    expect(created.status).toBe(201)
    const { code, rev } = (await created.json()) as { code: string; rev: number }
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/)
    expect(rev).toBe(1)

    const got = await handleSync(req('GET', undefined, `?code=${code}`), store)
    expect(got.status).toBe(200)
    expect(await got.json()).toEqual({ rev: 1, updatedAt: 1000, data: { stats: {} } })

    const put = await handleSync(req('PUT', { code, baseRev: 1, data: { stats: { a: 1 } } }), store, 2000)
    expect(put.status).toBe(200)
    expect(await put.json()).toEqual({ rev: 2, updatedAt: 2000 })
  })

  it('answers 409 with the current record on a stale write', async () => {
    const store = memoryStore()
    const { code } = (await (await handleSync(req('POST', { data: 1 }), store, 1)).json()) as { code: string }
    await handleSync(req('PUT', { code, baseRev: 1, data: 2 }), store, 2)
    const stale = await handleSync(req('PUT', { code, baseRev: 1, data: 3 }), store, 3)
    expect(stale.status).toBe(409)
    expect(await stale.json()).toEqual({ rev: 2, updatedAt: 2, data: 2 })
  })

  it('validates input and reports missing codes', async () => {
    const store = memoryStore()
    expect((await handleSync(req('GET', undefined, '?code=bad'), store)).status).toBe(400)
    expect((await handleSync(req('GET', undefined, '?code=ABCDEFGH'), store)).status).toBe(404)
    expect((await handleSync(req('PUT', { code: 'ABCDEFGH', baseRev: 1, data: 1 }), store)).status).toBe(404)
    expect((await handleSync(req('POST', { nothing: true }), store)).status).toBe(400)
    expect((await handleSync(new Request(URL_BASE, { method: 'POST', body: '{oops' }), store)).status).toBe(400)
    expect((await handleSync(req('DELETE'), store)).status).toBe(405)
  })

  it('is disabled without a store and survives store failures', async () => {
    expect((await handleSync(req('GET', undefined, '?code=ABCDEFGH'), null)).status).toBe(503)
    const broken = upstashStore('http://upstash.invalid', 'token', async () => new Response('down', { status: 500 }))
    expect((await handleSync(req('GET', undefined, '?code=ABCDEFGH'), broken)).status).toBe(502)
  })
})
