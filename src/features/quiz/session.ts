import { CHAPTER_BY_ID, chapterLabel } from '../../data/chapters'
import {
  EXAM_BY_ID,
  EXTRA_BY_ID,
  filterMain,
  MIDTERM_BY_ID,
  QUESTION_BY_ID,
  questionsOfChapter,
  TIMELINE_QUESTIONS,
} from '../../data/catalog'
import { sample, shuffle, type Rng } from '../../lib/random'
import type { ProgressState, QuizMode, SavedSession } from '../progress/types'
import { partCount, partOf } from './parts'

export const MOCK_DEFAULT_COUNT = 60
export const MOCK_DEFAULT_MINUTES = 60
export const RANDOM_COUNTS = [10, 20, 30, 50, 100] as const

const MODES: QuizMode[] = ['exam', 'chapter', 'extra', 'random', 'mock', 'wrong', 'retry', 'timeline', 'midterm']

export interface QuizRequest {
  mode: QuizMode
  exam?: string
  chapter?: number
  part?: number
  n?: number
  ch?: number[]
  skip?: boolean
  min?: number
  shuffle?: boolean
  resume?: boolean
}

function int(v: string | null): number | undefined {
  if (v === null || v === '') return undefined
  const n = Number.parseInt(v, 10)
  return Number.isFinite(n) ? n : undefined
}

export function parseQuizParams(p: URLSearchParams): QuizRequest | null {
  const mode = p.get('mode') as QuizMode | null
  if (!mode || !MODES.includes(mode)) return null
  const ch = (p.get('ch') ?? '')
    .split(',')
    .map((x) => Number.parseInt(x, 10))
    .filter((x) => Number.isFinite(x))
  return {
    mode,
    exam: p.get('exam') ?? undefined,
    chapter: int(p.get('chapter')),
    part: int(p.get('part')),
    n: int(p.get('n')),
    ch: ch.length ? ch : undefined,
    skip: p.get('skip') === '1',
    min: int(p.get('min')),
    shuffle: p.get('shuffle') === '1',
    resume: p.get('resume') === '1',
  }
}

/** Stable key per mode + source + part, used to resume unfinished sessions. */
export function sessionKey(r: QuizRequest): string {
  switch (r.mode) {
    case 'exam':
    case 'extra':
    case 'midterm':
      return `${r.mode}:${r.exam ?? ''}:${r.part ?? 'all'}`
    case 'chapter':
      return `chapter:${r.chapter ?? ''}:${r.part ?? 'all'}`
    case 'mock':
      return 'mock'
    default:
      return r.mode
  }
}

export function resumable(mode: QuizMode): boolean {
  return mode !== 'random'
}

function withPart(label: string, ids: string[], part: number | undefined): string {
  return part && partCount(ids.length) > 1 ? `${label} · Phần ${part}` : label
}

export interface BuiltSession {
  session: SavedSession
  error?: undefined
}

export interface BuildError {
  session?: undefined
  error: string
}

export function buildSession(r: QuizRequest, progress: ProgressState, now = Date.now(), rng: Rng = Math.random): BuiltSession | BuildError {
  const key = sessionKey(r)
  let ids: string[] = []
  let label = ''
  let deadline: number | undefined
  const base = { examId: undefined as string | undefined, chapter: undefined as number | undefined, part: r.part }

  switch (r.mode) {
    case 'exam': {
      const exam = r.exam ? EXAM_BY_ID.get(r.exam) : undefined
      if (!exam) return { error: 'Không tìm thấy đề này.' }
      ids = partOf(exam.questionIds, r.part)
      label = withPart(exam.code, exam.questionIds, r.part)
      base.examId = exam.id
      break
    }
    case 'extra':
    case 'midterm': {
      const sets = r.mode === 'extra' ? EXTRA_BY_ID : MIDTERM_BY_ID
      const set = r.exam ? sets.get(r.exam) : undefined
      if (set) {
        ids = partOf(set.questionIds, r.part)
        label = withPart(set.title, set.questionIds, r.part)
        base.examId = set.id
      } else if (r.exam === 'all') {
        const all = [...sets.values()].flatMap((s) => s.questionIds)
        ids = shuffle([...new Set(all)], rng)
        label = `${r.mode === 'extra' ? 'Bộ bổ sung' : 'Giữa kỳ'} · Trộn tất cả`
        base.examId = 'all'
      } else return { error: 'Không tìm thấy bộ câu này.' }
      break
    }
    case 'chapter': {
      const c = r.chapter !== undefined ? CHAPTER_BY_ID.get(r.chapter) : undefined
      if (!c) return { error: 'Không tìm thấy chặng này.' }
      const all = questionsOfChapter(c.id)
      ids = partOf(all, r.part)
      label = withPart(chapterLabel(c.id), all, r.part)
      base.chapter = c.id
      break
    }
    case 'random': {
      const pool = filterMain({ chapters: r.ch, skipUncertain: r.skip })
      ids = sample(pool, Math.min(r.n ?? 20, pool.length), rng)
      label = `Trộn ngẫu nhiên ${ids.length} câu`
      break
    }
    case 'mock': {
      const n = r.n ?? MOCK_DEFAULT_COUNT
      const exam = r.exam ? EXAM_BY_ID.get(r.exam) : undefined
      if (exam) {
        ids = shuffle(exam.questionIds, rng)
        label = `Thi thử · ${exam.code}`
        base.examId = exam.id
      } else {
        const pool = filterMain({ skipUncertain: r.skip })
        ids = sample(pool, Math.min(n, pool.length), rng)
        label = `Thi thử · ${ids.length} câu`
      }
      deadline = now + (r.min ?? MOCK_DEFAULT_MINUTES) * 60_000
      break
    }
    case 'wrong':
      ids = shuffle(progress.wrong.filter((id) => QUESTION_BY_ID.has(id)), rng)
      label = 'Ôn câu sai'
      break
    case 'retry':
      ids = shuffle((progress.retry ?? []).filter((id) => QUESTION_BY_ID.has(id)), rng)
      label = 'Làm lại câu sai'
      break
    case 'timeline': {
      const all = TIMELINE_QUESTIONS.map((q) => q.id)
      ids = r.n ? sample(all, r.n, rng) : shuffle(all, rng)
      label = 'Trắc nghiệm mốc thời gian'
      break
    }
  }

  if (ids.length === 0) return { error: 'Không có câu hỏi nào phù hợp.' }
  if (r.mode === 'exam' || r.mode === 'chapter' || r.mode === 'extra' || r.mode === 'midterm') {
    // Parts keep the original order; later rounds are shuffled.
  }
  return {
    session: {
      key,
      mode: r.mode,
      label,
      ...base,
      questionIds: ids,
      answers: {},
      index: 0,
      startedAt: now,
      deadline,
      finished: false,
      flagged: [],
      round: 1,
      partIds: ids,
      firstAnswers: {},
    },
  }
}
