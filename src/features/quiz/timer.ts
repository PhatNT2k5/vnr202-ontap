import { useEffect, useState } from 'react'

export function remainingMs(deadline: number, now = Date.now()): number {
  return Math.max(0, deadline - now)
}

export function isDanger(ms: number): boolean {
  return ms > 0 && ms < 5 * 60_000
}

/** Ticks once a second; driven by the wall clock so reloads keep counting. */
export function useCountdown(deadline: number | undefined, onExpire: () => void): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!deadline) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [deadline])
  const left = deadline ? remainingMs(deadline, now) : 0
  useEffect(() => {
    if (deadline && left === 0) onExpire()
    // onExpire is intentionally not a dependency: it is recreated each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline, left === 0])
  return left
}
