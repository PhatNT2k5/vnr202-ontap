import { describe, expect, it } from 'vitest'
import type { ProgressState } from '../progress/types'
import { ALPHABET, formatCode, generateCode, isValidCode, normalizeCode } from './code'
import { canonical, mergeProgress } from './merge'

describe('sync code', () => {
  it('generates 8 Crockford characters', () => {
    for (let i = 0; i < 50; i++) {
      const c = generateCode()
      expect(c).toHaveLength(8)
      expect([...c].every((ch) => ALPHABET.includes(ch))).toBe(true)
      expect(isValidCode(c)).toBe(true)
    }
  })

  it('accepts look-alikes, separators and lower case', () => {
    expect(normalizeCode('abcd-efgo')).toBe('ABCDEFG0')
    expect(normalizeCode(' il10 ')).toBe('1110')
    expect(isValidCode('7k3m-9x2q')).toBe(true)
    expect(isValidCode('7K3M9X2')).toBe(false)
    expect(isValidCode('7K3M9X2U')).toBe(false)
    expect(formatCode('7k3m9x2q')).toBe('7K3M-9X2Q')
  })
})

const A: ProgressState = {
  stats: {
    q1: { attempts: 2, correct: 1, lastCorrect: true, lastAt: 200 },
    q2: { attempts: 1, correct: 0, lastCorrect: false, lastAt: 100 },
  },
  wrong: ['q2'],
  sessions: [{ id: 's1', mode: 'exam', label: 'A', total: 10, correct: 7, answered: 10, durationSec: 60, finishedAt: 300 }],
  active: { mock: { key: 'mock', mode: 'mock', label: 'Thi thử', questionIds: ['q1'], answers: {}, index: 0, startedAt: 50, finished: false } },
  seenMilestones: [1],
  laptopOnly: 'kept',
}
const B: ProgressState = {
  stats: {
    q2: { attempts: 2, correct: 1, lastCorrect: true, lastAt: 400 },
    q3: { attempts: 1, correct: 1, lastCorrect: true, lastAt: 380 },
  },
  wrong: [],
  sessions: [{ id: 's2', mode: 'mock', label: 'B', total: 60, correct: 40, answered: 60, durationSec: 900, finishedAt: 500 }],
  active: { mock: { key: 'mock', mode: 'mock', label: 'Thi thử', questionIds: ['q3'], answers: { q3: ['A'] }, index: 0, startedAt: 90, finished: false } },
  seenMilestones: [2],
}

describe('mergeProgress', () => {
  it('is symmetric', () => {
    expect(canonical(mergeProgress(A, B))).toBe(canonical(mergeProgress(B, A)))
  })

  it('loses nothing and keeps the newest per question', () => {
    const m = mergeProgress(A, B)
    expect(Object.keys(m.stats).sort()).toEqual(['q1', 'q2', 'q3'])
    expect(m.stats.q2.lastAt).toBe(400)
    expect(m.wrong).toEqual([]) // q2 answered correctly on the other device
    expect(m.sessions.map((s) => s.id)).toEqual(['s2', 's1'])
    expect(m.active.mock.startedAt).toBe(90)
    expect(m.seenMilestones).toEqual([1, 2])
    expect(m.laptopOnly).toBe('kept')
  })

  it('is idempotent', () => {
    const m = mergeProgress(A, B)
    expect(canonical(mergeProgress(m, m))).toBe(canonical(m))
    expect(canonical(mergeProgress(m, A))).toBe(canonical(m))
  })
})
