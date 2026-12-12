import { beforeEach, describe, expect, it } from 'vitest'
import fixture from './__fixtures__/progress-real.json'
import { computeAchievements, studyStreak } from './achievements'
import { averageMastery, masteryLevel, questionMastery } from './mastery'
import { createProgressStore, normalizeProgress, pickState } from './store'
import type { ProgressState, QuestionStat } from './types'

const KEY = 'vnr202:progress:v1'

beforeEach(() => localStorage.clear())

describe('progress storage', () => {
  it('loads a real progress object, writes it back unchanged (unknown fields kept)', () => {
    localStorage.setItem(KEY, JSON.stringify(fixture))
    const store = createProgressStore(normalizeProgress(JSON.parse(localStorage.getItem(KEY) ?? 'null')))
    store.getState().markMilestoneSeen(1) // no-op change forces a write
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Record<string, unknown>
    expect(saved).toEqual(fixture)
    expect(saved.futureFeature).toEqual({ enabled: true, list: [1, 2, 3] })
  })

  it('stores the plain state object, not a wrapper', () => {
    const store = createProgressStore(normalizeProgress(null))
    store.getState().recordAnswer('x', true, 1)
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Record<string, unknown>
    expect(saved).not.toHaveProperty('state')
    expect(saved).not.toHaveProperty('version')
    expect(saved.stats).toEqual({ x: { attempts: 1, correct: 1, lastCorrect: true, lastAt: 1 } })
  })

  it('tracks the wrong list until answered correctly', () => {
    const store = createProgressStore(normalizeProgress(null))
    store.getState().recordAnswer('a', false, 1)
    expect(store.getState().wrong).toEqual(['a'])
    store.getState().recordAnswer('a', false, 2)
    expect(store.getState().wrong).toEqual(['a'])
    store.getState().recordAnswer('a', true, 3)
    expect(store.getState().wrong).toEqual([])
    expect(store.getState().stats.a).toEqual({ attempts: 3, correct: 1, lastCorrect: true, lastAt: 3 })
  })

  it('survives garbage in storage', () => {
    expect(normalizeProgress('nope')).toEqual({ stats: {}, wrong: [], sessions: [], active: {} })
    const n = normalizeProgress({ stats: [], wrong: [1, 'a'], sessions: null })
    expect(n.wrong).toEqual(['a'])
    expect(n.sessions).toEqual([])
  })

  it('pickState drops actions', () => {
    const store = createProgressStore(normalizeProgress(fixture))
    const plain = pickState(store.getState())
    expect(Object.values(plain).some((v) => typeof v === 'function')).toBe(false)
  })
})

describe('mastery', () => {
  const stat = (attempts: number, correct: number, lastCorrect: boolean): QuestionStat => ({ attempts, correct, lastCorrect, lastAt: 1 })

  it('follows m = 0.7·last + 0.3·accuracy', () => {
    expect(questionMastery(undefined)).toBe(0)
    expect(questionMastery(stat(1, 1, true))).toBeCloseTo(1)
    expect(questionMastery(stat(4, 1, false))).toBeCloseTo(0.075)
    expect(questionMastery(stat(2, 1, true))).toBeCloseTo(0.85)
  })

  it('counts unseen questions as zero in the average', () => {
    expect(averageMastery(['a', 'b'], { a: stat(1, 1, true) })).toBeCloseTo(50)
    expect(averageMastery([], {})).toBe(0)
  })

  it('maps score to five levels', () => {
    expect([0, 19.9, 20, 39, 40, 60, 79.9, 80, 100].map(masteryLevel)).toEqual([0, 0, 1, 1, 2, 3, 3, 4, 4])
  })
})

describe('achievements and streak', () => {
  const day = (d: number) => new Date(2026, 11, d, 10).getTime()

  it('counts consecutive study days, tolerating "not yet today"', () => {
    const stats = { a: { attempts: 1, correct: 1, lastCorrect: true, lastAt: day(10) }, b: { attempts: 1, correct: 1, lastCorrect: true, lastAt: day(11) } }
    expect(studyStreak([], stats, day(11))).toBe(2)
    expect(studyStreak([], stats, day(12))).toBe(2)
    expect(studyStreak([], stats, day(13))).toBe(0)
  })

  it('unlocks from real data and reports progress', () => {
    const progress: ProgressState = {
      stats: { a: { attempts: 2, correct: 1, lastCorrect: true, lastAt: day(11) }, b: { attempts: 1, correct: 1, lastCorrect: true, lastAt: day(11) } },
      wrong: [],
      sessions: [{ id: 'm', mode: 'mock', label: '', total: 40, correct: 34, answered: 40, durationSec: 1, finishedAt: day(11) }],
      active: {},
    }
    const list = computeAchievements({ progress, mainIds: ['a', 'b', 'c', 'd'], exams: [{ id: 'e', code: 'E', questionIds: ['a', 'b'] }], now: day(11) })
    const by = Object.fromEntries(list.map((a) => [a.id, a]))
    expect(by.half.unlocked).toBe(true)
    expect(by.all).toMatchObject({ unlocked: false, current: 2, target: 4 })
    expect(by.exam.unlocked).toBe(true)
    expect(by.mock8.unlocked).toBe(true)
    expect(by.clean.unlocked).toBe(true)
    expect(by.streak).toMatchObject({ unlocked: false, current: 1 })
  })
})
