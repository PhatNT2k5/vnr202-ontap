import type { Letter } from '../../data/types'

export type QuizMode = 'exam' | 'chapter' | 'extra' | 'random' | 'mock' | 'wrong' | 'retry' | 'timeline' | 'midterm'

export interface QuestionStat {
  attempts: number
  correct: number
  lastCorrect: boolean
  lastAt: number
}

export interface SessionRecord {
  id: string
  mode: QuizMode
  label: string
  examId?: string
  chapter?: number
  part?: number
  total: number
  correct: number
  answered: number
  durationSec: number
  finishedAt: number
}

export interface SavedSession {
  key: string
  mode: QuizMode
  label: string
  examId?: string
  chapter?: number
  part?: number
  questionIds: string[]
  answers: Record<string, Letter[]>
  index: number
  startedAt: number
  deadline?: number
  finished: boolean
  flagged?: string[]
  round?: number
  partIds?: string[]
  firstAnswers?: Record<string, Letter[]>
}

export interface ProgressState {
  stats: Record<string, QuestionStat>
  wrong: string[]
  sessions: SessionRecord[]
  active: Record<string, SavedSession>
  retry?: string[]
  seenMilestones?: number[]
  [unknown: string]: unknown
}

export const MAX_SESSIONS = 200

export function emptyProgress(): ProgressState {
  return { stats: {}, wrong: [], sessions: [], active: {} }
}
