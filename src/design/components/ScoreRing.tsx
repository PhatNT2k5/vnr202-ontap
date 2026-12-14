import { clamp } from '../../lib/numbers'

/** Small progress ring; `value` is a percentage (0–100). */
export function ScoreRing({ value, size = 44 }: { value: number; size?: number }) {
  const v = clamp(value, 0, 100)
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden className="-rotate-90">
      <circle cx="22" cy="22" r="18" fill="none" strokeWidth="5" className="stroke-surface-3" />
      <circle
        cx="22"
        cy="22"
        r="18"
        fill="none"
        strokeWidth="5"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray="100"
        strokeDashoffset={100 - v}
        className={v >= 50 ? 'stroke-good-line' : 'stroke-bad-line'}
      />
    </svg>
  )
}
