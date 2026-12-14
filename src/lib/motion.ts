import { useEffect, useState, useSyncExternalStore } from 'react'
import { clamp } from './numbers'
import { readJson, writeJson } from './storage'

/**
 * Motion follows the system "reduce motion" setting until the user picks On or Off in the app.
 * Windows turns that setting on whenever "Animation effects" is off, which many people never
 * chose for accessibility, so the app offers its own override.
 */
type MotionPref = 'on' | 'off'

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)'
const listeners = new Set<() => void>()

function systemReduces(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(REDUCE_QUERY).matches
}

function storedPref(): MotionPref | null {
  const v = readJson<string | null>('motion', null)
  return v === 'on' || v === 'off' ? v : null
}

/** True when animations should be skipped (user turned them off, or system asks and user did not override). */
export function prefersReducedMotion(): boolean {
  const pref = storedPref()
  return pref ? pref === 'off' : systemReduces()
}

function applyMotion(): void {
  document.documentElement.classList.toggle('reduce-motion', prefersReducedMotion())
  listeners.forEach((fn) => fn())
}

export function setMotionEnabled(on: boolean): void {
  writeJson('motion', on ? 'on' : 'off')
  applyMotion()
}

export function initMotion(): void {
  applyMotion()
  window.matchMedia?.(REDUCE_QUERY).addEventListener?.('change', applyMotion)
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    prefersReducedMotion,
    () => false,
  )
}

function easeOutCubic(p: number): number {
  return 1 - (1 - p) ** 3
}

/** Animates a number from 0 up to `target` (instantly when motion is reduced). */
export function useCountUp(target: number, durationMs = 1100, delayMs = 0): number {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0))

  useEffect(() => {
    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
      setValue(target)
      return
    }
    let raf = 0
    let start: number | undefined
    const step = (now: number) => {
      start ??= now + delayMs
      const p = clamp((now - start) / durationMs, 0, 1)
      setValue(target * easeOutCubic(p))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, durationMs, delayMs])

  return value
}
