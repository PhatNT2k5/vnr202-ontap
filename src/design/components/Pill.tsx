import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

type Tone = 'neutral' | 'good' | 'bad' | 'warn' | 'info' | 'grass'

const tones: Record<Tone, string> = {
  neutral: 'bg-surface-3 text-ink-soft',
  good: 'bg-good-bg text-good',
  bad: 'bg-bad-bg text-bad',
  warn: 'bg-warn-bg text-warn',
  info: 'bg-info-bg text-info',
  grass: 'bg-good-bg text-accent-ink',
}

export function Pill({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}>
      {children}
    </span>
  )
}

export function IsoCube({ top, left, right, className }: { top?: string; left?: string; right?: string; className?: string }) {
  const style = {
    ['--cube-top' as string]: top,
    ['--cube-left' as string]: left,
    ['--cube-right' as string]: right,
  }
  return <span aria-hidden className={cn('iso-cube', className)} style={style} />
}
