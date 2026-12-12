import { useSyncExternalStore } from 'react'

export interface Route {
  path: string
  params: URLSearchParams
}

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/'
  const [path, query = ''] = raw.split('?')
  return { path: path.startsWith('/') ? path : '/' + path, params: new URLSearchParams(query) }
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '')
  return parseHash(hash)
}

export function href(path: string, params?: Record<string, string | number | boolean | undefined>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params ?? {})) {
    if (v === undefined || v === false || v === '') continue
    q.set(k, v === true ? '1' : String(v))
  }
  const qs = q.toString()
  return '#' + path + (qs ? '?' + qs : '')
}

export function navigate(path: string, params?: Record<string, string | number | boolean | undefined>, replace = false): void {
  const target = href(path, params)
  if (replace) window.location.replace(target)
  else window.location.hash = target.slice(1)
}
