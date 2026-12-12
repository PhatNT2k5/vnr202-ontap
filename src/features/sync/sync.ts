import { createStore, useStore } from 'zustand'
import { debounce } from '../../lib/idle'
import { readJson, removeKey, writeJson } from '../../lib/storage'
import { onProgressChange, pickState, progressStore } from '../progress/store'
import type { ProgressState } from '../progress/types'
import { normalizeCode } from './code'
import { canonical, mergeProgress } from './merge'

interface SyncConfig {
  code: string
  rev: number
  lastSyncedAt: number
  lastHash: string
}

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'ok' | 'error' | 'disabled' | 'offline'

interface SyncUiState {
  config: SyncConfig | null
  status: SyncStatus
  message: string
}

const ENDPOINT = './api/sync'

export const syncStore = createStore<SyncUiState>()(() => {
  const config = readJson<SyncConfig | null>('sync', null)
  return { config, status: config ? 'idle' : 'off', message: '' }
})

export function useSync<T>(sel: (s: SyncUiState) => T): T {
  return useStore(syncStore, sel)
}

function setConfig(config: SyncConfig | null) {
  if (config) writeJson('sync', config)
  else removeKey('sync')
  syncStore.setState({ config })
}

function setStatus(status: SyncStatus, message = '') {
  syncStore.setState({ status, message })
}

class SyncHttpError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(`sync ${status}`)
  }
}

async function request(method: 'GET' | 'POST' | 'PUT', body?: unknown, query = ''): Promise<{ status: number; body: Record<string, unknown> }> {
  const init: RequestInit = { method, headers: { 'Content-Type': 'application/json' } }
  if (body !== undefined) init.body = JSON.stringify(body)
  const res = await fetch(ENDPOINT + query, init)
  const parsed = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (res.status >= 400 && res.status !== 409 && res.status !== 404) throw new SyncHttpError(res.status, parsed)
  return { status: res.status, body: parsed }
}

function describe(err: unknown): { status: SyncStatus; message: string } {
  if (err instanceof SyncHttpError && err.status === 503) return { status: 'disabled', message: 'Máy chủ đồng bộ chưa được bật.' }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { status: 'offline', message: 'Đang offline — sẽ đồng bộ khi có mạng.' }
  return { status: 'error', message: 'Không kết nối được máy chủ đồng bộ.' }
}

function local(): ProgressState {
  return pickState(progressStore.getState())
}

export async function createSyncCode(): Promise<string | null> {
  setStatus('syncing')
  try {
    const data = local()
    const { body } = await request('POST', { data })
    const code = String(body.code)
    setConfig({ code, rev: Number(body.rev), lastSyncedAt: Date.now(), lastHash: canonical(data) })
    setStatus('ok', 'Đã tạo mã đồng bộ.')
    return code
  } catch (err) {
    const d = describe(err)
    setStatus(d.status, d.message)
    return null
  }
}

export async function joinSyncCode(input: string): Promise<boolean> {
  const code = normalizeCode(input)
  setStatus('syncing')
  try {
    const { status, body } = await request('GET', undefined, `?code=${encodeURIComponent(code)}`)
    if (status === 404) {
      setStatus('error', 'Mã không tồn tại hoặc đã hết hạn.')
      return false
    }
    const merged = mergeProgress(local(), body.data)
    progressStore.getState().replaceAll(merged)
    setConfig({ code, rev: Number(body.rev), lastSyncedAt: Date.now(), lastHash: canonical(body.data) })
    await syncNow()
    return true
  } catch (err) {
    const d = describe(err)
    setStatus(d.status, d.message)
    return false
  }
}

export function leaveSync(): void {
  setConfig(null)
  setStatus('off')
}

let inFlight: Promise<void> | null = null

/** Pull → merge → push with optimistic concurrency on `rev`; retries on 409. */
export function syncNow(): Promise<void> {
  inFlight ??= (async () => {
    const config = syncStore.getState().config
    if (!config) return
    setStatus('syncing')
    try {
      let { rev } = config
      let data = local()
      for (let attempt = 0; attempt < 4; attempt++) {
        const hash = canonical(data)
        if (hash === config.lastHash && attempt === 0) {
          // Nothing local changed: just pull to pick up other devices.
          const { status, body } = await request('GET', undefined, `?code=${config.code}`)
          if (status === 404) throw new SyncHttpError(404, body)
          if (Number(body.rev) !== rev) {
            const merged = mergeProgress(data, body.data)
            progressStore.getState().replaceAll(merged)
            data = merged
            rev = Number(body.rev)
            if (canonical(merged) !== canonical(body.data)) continue
          }
          setConfig({ ...config, rev, lastSyncedAt: Date.now(), lastHash: canonical(data) })
          setStatus('ok')
          return
        }
        const { status, body } = await request('PUT', { code: config.code, baseRev: rev, data })
        if (status === 200) {
          setConfig({ ...config, rev: Number(body.rev), lastSyncedAt: Date.now(), lastHash: hash })
          setStatus('ok')
          return
        }
        if (status === 404) {
          setStatus('error', 'Mã đồng bộ đã hết hạn. Hãy tạo mã mới.')
          return
        }
        // 409: someone else wrote first — merge their copy and try again.
        const merged = mergeProgress(data, body.data)
        progressStore.getState().replaceAll(merged)
        data = merged
        rev = Number(body.rev)
      }
      setStatus('error', 'Đồng bộ bị xung đột liên tục, thử lại sau.')
    } catch (err) {
      const d = describe(err)
      setStatus(d.status, d.message)
    }
  })().finally(() => {
    inFlight = null
  })
  return inFlight
}

let started = false

export function startAutoSync(): void {
  if (started || typeof window === 'undefined') return
  started = true
  const soon = debounce(() => void syncNow(), 4000)
  onProgressChange(() => {
    if (syncStore.getState().config) soon()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && syncStore.getState().config) void syncNow()
  })
  window.addEventListener('online', () => syncStore.getState().config && void syncNow())
  window.setInterval(() => {
    if (syncStore.getState().config && document.visibilityState === 'visible') void syncNow()
  }, 60_000)
  if (syncStore.getState().config) void syncNow()
}
