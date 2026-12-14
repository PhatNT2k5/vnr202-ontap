import { describe, expect, it } from 'vitest'
import { streakTranspose } from '../sound/sound'
import { COMBO_START, isMilestone, nextCombo } from './Combo'

describe('combo streak', () => {
  it('counts correct answers in a row and resets on a miss', () => {
    let c = COMBO_START
    for (let i = 0; i < 4; i++) c = nextCombo(c, true)
    expect(c).toMatchObject({ streak: 4, hits: 4, lost: 0 })
    c = nextCombo(c, false)
    expect(c).toMatchObject({ streak: 0, hits: 4, lost: 4, breaks: 1 })
  })

  it('does not announce a lost streak that was too short', () => {
    const c = nextCombo(nextCombo(COMBO_START, true), false)
    expect(c).toMatchObject({ streak: 0, lost: 0, breaks: 0 })
  })

  it('marks every fifth answer in a row as a milestone', () => {
    expect([4, 5, 9, 10].map(isMilestone)).toEqual([false, true, false, true])
  })

  it('raises the correct-answer tone along a major scale, capped at an octave', () => {
    expect([1, 2, 3, 8, 20].map(streakTranspose)).toEqual([0, 2, 4, 12, 12])
  })
})
