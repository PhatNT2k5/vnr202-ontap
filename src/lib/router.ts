import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { prefersReducedMotion } from './motion'

export interface Route {
  path: string
  params: URLSearchParams
}

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/'
  const [path, query = ''] = raw.split('?')
  return { path: path.startsWith('/') ? path : '/' + path, params: new URLSearchParams(query) }
}

const listeners = new Set<() => void>()

function canTransition(): boolean {
  return typeof document !== 'undefined' && typeof document.startViewTransition === 'function' && !prefersReducedMotion()
}

/**
 * One hashchange handler for every subscriber, so a route change can run inside a single
 * view transition: the browser snapshots the old page, React renders the new one synchronously.
 */
function onHashChange() {
  const notify = () => listeners.forEach((fn) => fn())
  if (!canTransition()) {
    notify()
    return
  }
  document.documentElement.classList.add('has-vt')
  document.startViewTransition(() => flushSync(notify))
}

function subscribe(cb: () => void) {
  if (listeners.size === 0) window.addEventListener('hashchange', onHashChange)
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
    if (listeners.size === 0) window.removeEventListener('hashchange', onHashChange)
  }
}

/** CSS `view-transition-name` shared by a set's card title and the quiz heading for that set. */
export function vtName(kind: string, id: string | number | undefined): string | undefined {
  if (id === undefined || id === 'all') return undefined
  return `vt-${kind}-${String(id).replace(/[^a-zA-Z0-9_-]/g, '_')}`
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
