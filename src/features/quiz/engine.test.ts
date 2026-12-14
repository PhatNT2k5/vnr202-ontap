import { describe, expect, it } from 'vitest'
import { MIDTERM_BY_ID, MIDTERM_SETS, QUESTION_BY_ID } from '../../data/catalog'
import type { Letter, Question } from '../../data/types'
import { seededRng } from '../../lib/random'
import { normalizeProgress } from '../progress/store'
import type { SessionRecord } from '../progress/types'
import { normalizeAutoNext, shouldAutoNext } from './autoNext'
import { gradeAll, isCorrect, toggleLetter } from './grading'
import { completedParts, nextPart } from './partProgress'
import { partCount, partOf, splitParts } from './parts'
import { nextRound, pendingIds } from './rounds'
import { buildSession } from './session'
import { isDanger, remainingMs } from './timer'

function q(id: string, answer: Letter[]): Question {
  return { id, exams: [], question: id, options: { A: 'a', B: 'b', C: 'c', D: 'd' }, answer, uncertain: false, note: '', image: '', sources: [], chapter: 1 }
}

describe('grading', () => {
  it('grades single answers', () => {
    expect(isCorrect(q('1', ['B']), ['B'])).toBe(true)
    expect(isCorrect(q('1', ['B']), ['C'])).toBe(false)
    expect(isCorrect(q('1', ['B']), undefined)).toBe(false)
  })

  it('requires the exact set for multi answers, in any order', () => {
    const m = q('m', ['A', 'D'])
    expect(isCorrect(m, ['D', 'A'])).toBe(true)
    expect(isCorrect(m, ['A'])).toBe(false)
    expect(isCorrect(m, ['A', 'C'])).toBe(false)
    expect(isCorrect(m, ['A', 'C', 'D'])).toBe(false)
  })

  it('counts correct, wrong and blank', () => {
    const qs = [q('1', ['A']), q('2', ['B']), q('3', ['C'])]
    const g = gradeAll(qs, { '1': ['A'], '2': ['C'] })
    expect(g).toEqual({ total: 3, answered: 2, correct: 1, wrongIds: ['2'], blankIds: ['3'] })
  })

  it('toggles letters keeping them sorted', () => {
    expect(toggleLetter(['C'], 'A')).toEqual(['A', 'C'])
    expect(toggleLetter(['A', 'C'], 'A')).toEqual(['C'])
  })
})

describe('parts', () => {
  const ids = Array.from({ length: 45 }, (_, i) => `q${i}`)

  it('splits into balanced parts of at most 20', () => {
    const parts = splitParts(ids)
    expect(parts.map((p) => p.length)).toEqual([15, 15, 15])
    expect(parts.flat()).toEqual(ids)
    expect(splitParts(ids.slice(0, 20))).toHaveLength(1)
    expect(splitParts(Array.from({ length: 60 }, (_, i) => i)).map((p) => p.length)).toEqual([20, 20, 20])
  })

  it('counts and picks parts', () => {
    expect(partCount(20)).toBe(1)
    expect(partCount(21)).toBe(2)
    expect(partOf(ids, 2)).toEqual(ids.slice(15, 30))
    expect(partOf(ids, undefined)).toEqual(ids)
    expect(partOf(ids, 9)).toEqual([])
  })

  it('suggests the first part not finished yet', () => {
    const rec = (part: number): SessionRecord => ({
      id: `s${part}`, mode: 'exam', label: '', examId: 'e1', part, total: 15, correct: 15, answered: 15, durationSec: 1, finishedAt: part,
    })
    const src = { mode: 'exam' as const, id: 'e1' }
    expect(nextPart([], src, 45)).toBe(1)
    expect(nextPart([rec(1)], src, 45)).toBe(2)
    expect(nextPart([rec(1), rec(3)], src, 45)).toBe(2)
    expect(nextPart([rec(1), rec(2), rec(3)], src, 45)).toBeNull()
    expect([...completedParts([rec(2)], { mode: 'exam', id: 'other' })]).toEqual([])
  })
})

describe('rounds', () => {
  it('repeats only wrong or blank questions', () => {
    const qs = [q('1', ['A']), q('2', ['B']), q('3', ['C'])]
    const answers = { '1': ['A' as Letter], '2': ['A' as Letter] }
    expect(pendingIds(qs, answers)).toEqual(['2', '3'])
    expect(nextRound(qs, answers, seededRng(1)).sort()).toEqual(['2', '3'])
    expect(nextRound(qs, { '1': ['A'], '2': ['B'], '3': ['C'] })).toEqual([])
  })
})

describe('timer', () => {
  it('never goes below zero and flags the last five minutes', () => {
    expect(remainingMs(1000, 400)).toBe(600)
    expect(remainingMs(1000, 5000)).toBe(0)
    expect(isDanger(4 * 60_000)).toBe(true)
    expect(isDanger(6 * 60_000)).toBe(false)
    expect(isDanger(0)).toBe(false)
  })
})

describe('auto next', () => {
  it('advances only after a correct answer outside mock mode', () => {
    const s = normalizeAutoNext({ enabled: true, delay: 800 })
    expect(shouldAutoNext(s, { correct: true, mock: false, last: false })).toBe(true)
    expect(shouldAutoNext(s, { correct: false, mock: false, last: false })).toBe(false)
    expect(shouldAutoNext(s, { correct: true, mock: true, last: false })).toBe(false)
    expect(shouldAutoNext(s, { correct: true, mock: false, last: true })).toBe(false)
    expect(shouldAutoNext({ ...s, enabled: false }, { correct: true, mock: false, last: false })).toBe(false)
  })

  it('falls back to defaults for bad stored values', () => {
    expect(normalizeAutoNext({ delay: 999 })).toEqual({ enabled: true, delay: 1200 })
    expect(normalizeAutoNext('junk')).toEqual({ enabled: true, delay: 1200 })
  })
})

describe('midterm sessions', () => {
  const empty = normalizeProgress(null)

  it('builds a whole set, a part and the shuffled mix', () => {
    const whole = buildSession({ mode: 'midterm', exam: 'pt1' }, empty, 0, seededRng(1))
    expect(whole.session?.questionIds).toHaveLength(MIDTERM_BY_ID.get('pt1')?.questionIds.length ?? -1)
    expect(whole.session?.key).toBe('midterm:pt1:all')

    const part = buildSession({ mode: 'midterm', exam: 'pt1', part: 1 }, empty, 0, seededRng(1))
    expect(part.session?.label).toContain('Phần 1')

    const all = buildSession({ mode: 'midterm', exam: 'all' }, empty, 0, seededRng(1))
    // Sets may share questions; the mix keeps each question once.
    const unique = new Set(MIDTERM_SETS.flatMap((s) => s.questionIds))
    expect(all.session?.questionIds).toHaveLength(unique.size)
    expect(new Set(all.session?.questionIds).size).toBe(unique.size)
    for (const id of all.session?.questionIds ?? []) expect(QUESTION_BY_ID.has(id)).toBe(true)
  })

  it('rejects an unknown set', () => {
    expect(buildSession({ mode: 'midterm', exam: 'nope' }, empty).error).toBeTruthy()
  })
})
