import { Flame } from 'lucide-react'
import { cn } from '../../lib/cn'

/** Correct answers in a row needed before the streak badge shows up. */
export const COMBO_MIN = 2
/** Every n-th correct answer in a row is a milestone (bigger sound and label). */
export const COMBO_MILESTONE = 5
/** A streak at least this long is worth a "streak lost" notice when it breaks. */
export const COMBO_LOST_MIN = 3

export interface ComboState {
  streak: number
  /** Increments on every correct answer; keys the "+1" float so it replays. */
  hits: number
  /** Length of the streak that just broke (0 when none). */
  lost: number
  /** Increments when a streak breaks; keys the "streak lost" notice. */
  breaks: number
}

export const COMBO_START: ComboState = { streak: 0, hits: 0, lost: 0, breaks: 0 }

export function isMilestone(streak: number): boolean {
  return streak >= COMBO_MILESTONE && streak % COMBO_MILESTONE === 0
}

export function nextCombo(c: ComboState, correct: boolean): ComboState {
  if (correct) return { ...c, streak: c.streak + 1, hits: c.hits + 1 }
  if (c.streak >= COMBO_LOST_MIN) return { ...c, streak: 0, lost: c.streak, breaks: c.breaks + 1 }
  return { ...c, streak: 0 }
}

/** Flame badge with the current streak; flashes a "streak lost" note when it breaks. */
export function ComboBadge({ combo }: { combo: ComboState }) {
  if (combo.streak >= COMBO_MIN) {
    const hot = combo.streak >= COMBO_MILESTONE
    return (
      <span
        key={combo.streak}
        role="status"
        aria-label={`Chuỗi ${combo.streak} câu đúng liên tiếp`}
        className={cn(
          'anim-badge inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-sm font-extrabold tabular-nums',
          hot ? 'bg-sign text-[#2b2000]' : 'bg-good-bg text-good',
          combo.streak >= COMBO_MILESTONE * 2 && 'anim-pulse-ring',
        )}
      >
        <Flame size={hot ? 18 : 16} aria-hidden className={cn('anim-flicker', hot && 'fill-current')} />x{combo.streak}
      </span>
    )
  }
  if (combo.lost > 0) {
    return (
      <span key={`lost-${combo.breaks}`} role="status" className="anim-combo-break inline-flex items-center gap-1 rounded-xl bg-bad-bg px-2.5 py-1 text-sm font-bold text-bad">
        <Flame size={16} aria-hidden /> Mất chuỗi x{combo.lost}
      </span>
    )
  }
  return null
}

/** "+1" that floats up from the card corner after each correct answer. */
export function ComboFloat({ combo }: { combo: ComboState }) {
  if (combo.hits === 0) return null
  const milestone = isMilestone(combo.streak)
  return (
    <span
      key={combo.hits}
      aria-hidden
      className={cn(
        'anim-float-up pointer-events-none absolute right-5 top-4 z-10 rounded-lg px-2 py-0.5 font-extrabold',
        milestone ? 'bg-sign text-base text-[#2b2000]' : 'text-lg text-good',
      )}
    >
      {milestone ? `+1 · Chuỗi ${combo.streak}!` : '+1'}
    </span>
  )
}
