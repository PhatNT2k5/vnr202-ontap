import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../lib/motion'

const COLORS = ['#5fb82f', '#ffd23f', '#ff8a3d', '#4aa3ff', '#ef5a6f', '#b07cff']
const GRAVITY = 0.32
const DRAG = 0.985
const DURATION_MS = 3200

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  angle: number
  spin: number
  /** Phase of the flutter that makes pieces flip like paper. */
  flip: number
}

function burst(width: number, height: number, count: number): Piece[] {
  const pieces: Piece[] = []
  for (let i = 0; i < count; i++) {
    const fromLeft = i % 2 === 0
    // Two cannons in the lower corners, aimed up and inwards.
    const aim = (fromLeft ? -60 : -120) + (Math.random() - 0.5) * 40
    const speed = 13 + Math.random() * 11
    const rad = (aim * Math.PI) / 180
    pieces.push({
      x: fromLeft ? width * 0.05 : width * 0.95,
      y: height * 0.85,
      vx: Math.cos(rad) * speed,
      vy: Math.sin(rad) * speed,
      size: 6 + Math.random() * 6,
      color: COLORS[i % COLORS.length],
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.3,
      flip: Math.random() * Math.PI * 2,
    })
  }
  return pieces
}

/** One-shot confetti burst drawn on a full-screen canvas; renders nothing for reduced motion. */
export function Confetti({ count = 140 }: { count?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext('2d')
    if (!el || !g || prefersReducedMotion()) {
      setDone(true)
      return
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = window.innerWidth
    const h = window.innerHeight
    el.width = w * dpr
    el.height = h * dpr
    g.scale(dpr, dpr)
    const pieces = burst(w, h, count)
    const started = performance.now()
    let raf = 0

    const frame = (now: number) => {
      const t = now - started
      g.clearRect(0, 0, w, h)
      g.globalAlpha = t > DURATION_MS - 600 ? Math.max(0, (DURATION_MS - t) / 600) : 1
      for (const p of pieces) {
        p.vx *= DRAG
        p.vy = p.vy * DRAG + GRAVITY
        p.x += p.vx
        p.y += p.vy
        p.angle += p.spin
        p.flip += 0.18
        g.save()
        g.translate(p.x, p.y)
        g.rotate(p.angle)
        g.scale(1, Math.cos(p.flip))
        g.fillStyle = p.color
        g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66)
        g.restore()
      }
      if (t < DURATION_MS) raf = requestAnimationFrame(frame)
      else setDone(true)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [count])

  if (done) return null
  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-50 h-full w-full" />
}
