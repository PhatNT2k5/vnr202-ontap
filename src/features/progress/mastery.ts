import type { QuestionStat } from './types'

export const CHAPTER_DONE = 70
export const MASTERY_GOAL = 80

/** m(q) ∈ [0,1]: 0.7 × [last attempt correct] + 0.3 × accuracy; unseen = 0. */
export function questionMastery(stat: QuestionStat | undefined): number {
  if (!stat || stat.attempts === 0) return 0
  return 0.7 * (stat.lastCorrect ? 1 : 0) + 0.3 * (stat.correct / stat.attempts)
}

export function averageMastery(ids: readonly string[], stats: Record<string, QuestionStat>): number {
  if (ids.length === 0) return 0
  let sum = 0
  for (const id of ids) sum += questionMastery(stats[id])
  return (sum / ids.length) * 100
}

export function masteryLevel(score: number): 0 | 1 | 2 | 3 | 4 {
  if (score >= 80) return 4
  if (score >= 60) return 3
  if (score >= 40) return 2
  if (score >= 20) return 1
  return 0
}

export const LEVEL_NAMES = ['Đảo hoang', 'Làng nhỏ', 'Thị trấn', 'Thành phố', 'Đô thị xanh'] as const

export function coverage(ids: readonly string[], stats: Record<string, QuestionStat>): { seen: number; total: number } {
  let seen = 0
  for (const id of ids) if ((stats[id]?.attempts ?? 0) > 0) seen++
  return { seen, total: ids.length }
}

/** Points still missing for a chapter to reach the "done" threshold. */
export function pointsToDone(score: number): number {
  return Math.max(0, Math.ceil(CHAPTER_DONE - score))
}
