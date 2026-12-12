/** Shape of .cache/bank.json written by scripts/build_bank.py. */
export interface RawSource {
  exam: string
  number: number
  image: string | null
  kind: 'text' | 'ocr' | 'funnycode'
  optionMap: Record<string, string>
}

export interface RawQuestion {
  id: string
  question: string
  options: string[]
  answer: string[]
  choose: number
  votes: Record<string, number>
  voters: number
  uncertain: boolean
  reasons: string[]
  chapter: number
  explanation: string
  sources: RawSource[]
}

export interface RawExam {
  id: string
  code: string
  title: string
  source: string
  count: number
  questionIds: string[]
}

export interface RawBank {
  questions: RawQuestion[]
  exams: RawExam[]
}

export interface AnswerOverride {
  answer: string[]
  source: string
  note?: string
  uncertain?: boolean
}

export interface Overrides {
  answers: Record<string, AnswerOverride>
  chapters: Record<string, number>
  text: Record<string, { question?: string; options?: Record<string, string> }>
  exclude: string[]
  /** Duplicate id -> canonical id, for pairs dedup missed (e.g. an OCR-truncated option). */
  merge?: Record<string, string>
}
