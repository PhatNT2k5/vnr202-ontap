import mainBank from './bank/main.json'
import extraBank from './bank/extra.json'
import midtermBank from './bank/midterm.json'
import examsData from './exams.json'
import timelineData from './timeline.json'
import { CHAPTERS } from './chapters'
import { buildTimelineQuestions } from './timelineQuiz'
import type { Exam, ExtraSet, Question, TimelineEvent } from './types'

export const MAIN_QUESTIONS = mainBank as Question[]
export const EXTRA_QUESTIONS = (extraBank as { questions: Question[]; sets: ExtraSet[] }).questions
export const EXTRA_SETS = (extraBank as { questions: Question[]; sets: ExtraSet[] }).sets
export const MIDTERM_QUESTIONS = (midtermBank as { questions: Question[]; sets: ExtraSet[] }).questions
export const MIDTERM_SETS = (midtermBank as { questions: Question[]; sets: ExtraSet[] }).sets
export const EXAMS = examsData as Exam[]
export const TIMELINE = (timelineData as TimelineEvent[]).slice().sort((a, b) => a.year - b.year)

export const TIMELINE_QUESTIONS: Question[] = buildTimelineQuestions(TIMELINE)
export const ALL_QUESTIONS: Question[] = [...MAIN_QUESTIONS, ...EXTRA_QUESTIONS, ...MIDTERM_QUESTIONS, ...TIMELINE_QUESTIONS]
export const QUESTION_BY_ID = new Map(ALL_QUESTIONS.map((q) => [q.id, q]))
export const EXAM_BY_ID = new Map(EXAMS.map((e) => [e.id, e]))
export const EXTRA_BY_ID = new Map(EXTRA_SETS.map((s) => [s.id, s]))
export const MIDTERM_BY_ID = new Map(MIDTERM_SETS.map((s) => [s.id, s]))
export const MAIN_IDS: string[] = MAIN_QUESTIONS.map((q) => q.id)
const MAIN_ID_SET = new Set(MAIN_IDS)

export function isMainQuestion(id: string): boolean {
  return MAIN_ID_SET.has(id)
}

const byChapter = new Map<number, string[]>()
for (const c of CHAPTERS) byChapter.set(c.id, [])
for (const q of MAIN_QUESTIONS) {
  const list = byChapter.get(q.chapter)
  if (list) list.push(q.id)
  else byChapter.set(q.chapter, [q.id])
}

export function questionsOfChapter(chapter: number): string[] {
  return byChapter.get(chapter) ?? []
}

export function questionsOf(ids: readonly string[]): Question[] {
  const out: Question[] = []
  for (const id of ids) {
    const q = QUESTION_BY_ID.get(id)
    if (q) out.push(q)
  }
  return out
}

export function filterMain(opts: { chapters?: number[]; skipUncertain?: boolean }): string[] {
  const set = opts.chapters && opts.chapters.length ? new Set(opts.chapters) : null
  return MAIN_QUESTIONS.filter((q) => (!set || set.has(q.chapter)) && !(opts.skipUncertain && q.uncertain)).map((q) => q.id)
}
