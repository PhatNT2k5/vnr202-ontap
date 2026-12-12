type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
}

export function onIdle(cb: () => void, timeout = 2000): void {
  const w = window as IdleWindow
  if (w.requestIdleCallback) w.requestIdleCallback(cb, { timeout })
  else setTimeout(cb, 200)
}

export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | undefined
  const run = (...args: A) => {
    if (t) clearTimeout(t)
    t = setTimeout(() => fn(...args), ms)
  }
  run.cancel = () => t && clearTimeout(t)
  return run
}
