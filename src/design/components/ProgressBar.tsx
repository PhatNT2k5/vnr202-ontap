import { cn } from '../../lib/cn'
import { clamp } from '../../lib/numbers'

interface ProgressBarProps {
  value: number
  max?: number
  label?: string
  tone?: 'grass' | 'sign' | 'bad'
  size?: 'sm' | 'md'
  segments?: { value: number; tone: 'good' | 'bad' }[]
}

const tones = {
  grass: 'bg-gradient-to-r from-[var(--accent-from)] to-[var(--accent-to)]',
  sign: 'bg-sign',
  bad: 'bg-bad',
}

/** A track drawn like a strip of dirt with grass growing over it. */
export function ProgressBar({ value, max = 100, label, tone = 'grass', size = 'md', segments }: ProgressBarProps) {
  const pct = max > 0 ? clamp((value / max) * 100, 0, 100) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      className={cn('relative w-full overflow-hidden rounded-full bg-surface-3', size === 'sm' ? 'h-2' : 'h-3')}
    >
      {segments ? (
        <div className="anim-bar flex h-full">
          {segments.map((s, i) => (
            <div
              key={i}
              className={s.tone === 'good' ? 'bg-good-line' : 'bg-bad-line'}
              style={{ width: `${max > 0 ? clamp((s.value / max) * 100, 0, 100) : 0}%` }}
            />
          ))}
        </div>
      ) : (
        <div className={cn('anim-bar h-full rounded-full transition-[width] duration-500', tones[tone])} style={{ width: `${pct}%` }} />
      )}
    </div>
  )
}
