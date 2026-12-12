import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { progressStore, useProgress } from '../progress/store'
import { play } from '../sound/sound'
import { IslandFallback } from './IslandFallback'
import { LANDMARKS } from './islandModel'

const IslandScene = lazy(() => import('./IslandScene'))
const NO_MILESTONES: number[] = []

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

function usePrefersReducedMotion(): boolean {
  const [r, setR] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const fn = () => setR(mq.matches)
    mq.addEventListener?.('change', fn)
    return () => mq.removeEventListener?.('change', fn)
  }, [])
  return r
}

/** Pause rendering when the tab is hidden or the island scrolls off-screen. */
function useVisible(ref: React.RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(true)
  const [tabVisible, setTabVisible] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible')
  useEffect(() => {
    const fn = () => setTabVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', fn)
    return () => document.removeEventListener('visibilitychange', fn)
  }, [])
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.05 })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return inView && tabVisible
}

export function ProgressIsland({ level, doneChapters }: { level: number; doneChapters: number[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = usePrefersReducedMotion()
  const visible = useVisible(ref)
  const seen = useProgress((s) => s.seenMilestones ?? NO_MILESTONES)
  const [gl] = useState(webglAvailable)
  const fresh = useMemo(() => doneChapters.filter((c) => !seen.includes(c)), [doneChapters, seen])

  // Without animation there is nothing to watch: mark new milestones as seen right away.
  useEffect(() => {
    if ((reduced || !gl) && fresh.length) fresh.forEach((c) => progressStore.getState().markMilestoneSeen(c))
  }, [fresh, gl, reduced])

  const onGrown = (chapter: number) => {
    play('unlock')
    progressStore.getState().markMilestoneSeen(chapter)
  }

  const labels = LANDMARKS.filter((l) => doneChapters.includes(l.chapter)).map((l) => l.label)

  return (
    <div ref={ref} className="relative h-64 w-full sm:h-80" aria-label={`Hòn đảo tiến độ: cấp ${level + 1}${labels.length ? ', đã mở ' + labels.join(', ') : ''}`} role="img">
      {gl ? (
        <Suspense fallback={<IslandFallback level={level} done={doneChapters.length} />}>
          <IslandScene level={level} done={doneChapters} fresh={fresh} animate={!reduced} running={visible && !reduced ? true : false} onGrown={onGrown} />
        </Suspense>
      ) : (
        <IslandFallback level={level} done={doneChapters.length} />
      )}
    </div>
  )
}
