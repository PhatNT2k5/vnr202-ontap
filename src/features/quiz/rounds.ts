import type { Letter, Question } from '../../data/types'
import { shuffle, type Rng } from '../../lib/random'
import { isCorrect } from './grading'

/** Questions that are still blank or wrong after the current round. */
export function pendingIds(questions: readonly Question[], answers: Record<string, Letter[] | undefined>): string[] {
  return questions.filter((q) => !isCorrect(q, answers[q.id])).map((q) => q.id)
}

export function nextRound(questions: readonly Question[], answers: Record<string, Letter[] | undefined>, rng?: Rng): string[] {
  return shuffle(pendingIds(questions, answers), rng)
}
