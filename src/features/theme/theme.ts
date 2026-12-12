import { useSyncExternalStore } from 'react'
import { readJson, writeJson } from '../../lib/storage'

export type Theme = 'light' | 'dark'

const listeners = new Set<() => void>()

function systemTheme(): Theme {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function storedTheme(): Theme | null {
  const t = readJson<string | null>('theme', null)
  return t === 'light' || t === 'dark' ? t : null
}

export function currentTheme(): Theme {
  return (document.documentElement.dataset.theme as Theme | undefined) ?? storedTheme() ?? systemTheme()
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', theme === 'dark' ? '#0e140e' : '#f3f6ee')
  listeners.forEach((fn) => fn())
}

export function setTheme(theme: Theme): void {
  writeJson('theme', theme)
  applyTheme(theme)
}

export function initTheme(): void {
  applyTheme(storedTheme() ?? systemTheme())
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!storedTheme()) applyTheme(systemTheme())
  })
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    currentTheme,
    () => 'light',
  )
}

/** Read a CSS custom property (used by the 3D scene so it follows the theme). */
export function cssVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}
