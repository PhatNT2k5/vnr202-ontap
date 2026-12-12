export type Letter = 'A' | 'B' | 'C' | 'D'
export const LETTERS: readonly Letter[] = ['A', 'B', 'C', 'D']

export interface QuestionSource {
  exam: string
  number: number
  image: string
  answer: string
}

export interface Question {
  id: string
  exams: string[]
  question: string
  options: Partial<Record<Letter, string>>
  answer: Letter[]
  uncertain: boolean
  note: string
  image: string
  sources: QuestionSource[]
  chapter: number
}

export interface Exam {
  id: string
  code: string
  title: string
  questionIds: string[]
}

export interface ExtraSet {
  id: string
  title: string
  subtitle: string
  questionIds: string[]
}

export interface Chapter {
  id: number
  roman: string
  title: string
  period: string
  topics: string[]
}

export interface TimelineEvent {
  id: string
  year: number
  date: string
  title: string
  detail: string
  chapter: number
}

export interface Manifest {
  version: number
  examCount: number
  totalSlots: number
  uniqueQuestions: number
  perChapter: Record<string, number>
  extraQuestions: number
  checksums: Record<string, string>
}
