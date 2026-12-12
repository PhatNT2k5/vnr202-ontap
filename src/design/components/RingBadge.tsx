import type { ReactNode } from 'react'
import { clamp } from '../../lib/numbers'

interface RingBadgeProps {
  value: number
  size?: number
  stroke?: number
  children?: ReactNode
  label: string
}

export function RingBadge({ value, size = 64, stroke = 7, children, label }: RingBadgeProps) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = clamp(value, 0, 100)
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--accent-to)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / 100)}
          style={{ transition: 'stroke-dashoffset 600ms ease' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-sm font-bold text-ink">{children ?? Math.round(v)}</div>
    </div>
  )
}
