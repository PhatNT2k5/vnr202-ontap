import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ScoreScale } from '../design/components/ScoreScale'
import { activeNav, KNOWN_PATHS, NAV, resolvePath } from './nav'
import { PageBoundary } from './PageBoundary'

describe('navigation', () => {
  it('every nav entry is a known route', () => {
    for (const item of NAV) expect(KNOWN_PATHS.has(item.path)).toBe(true)
  })

  it('redirects old and unknown URLs', () => {
    expect(resolvePath('/exams')).toEqual({ path: '/exams', redirected: false })
    expect(resolvePath('/exams/')).toEqual({ path: '/exams', redirected: true })
    expect(resolvePath('/de-thi')).toEqual({ path: '/exams', redirected: true })
    expect(resolvePath('/topics')).toEqual({ path: '/chapters', redirected: true })
    expect(resolvePath('/nope')).toEqual({ path: '/', redirected: true })
    expect(resolvePath('/giua-ky')).toEqual({ path: '/midterm', redirected: true })
  })

  it('highlights the origin of a quiz', () => {
    expect(activeNav('/quiz', new URLSearchParams('mode=exam&exam=x'))).toBe('/exams')
    expect(activeNav('/quiz', new URLSearchParams('mode=chapter&chapter=1'))).toBe('/chapters')
    expect(activeNav('/setup', new URLSearchParams('mode=mock'))).toBe('/')
    expect(activeNav('/quiz', new URLSearchParams('mode=midterm&exam=pt1'))).toBe('/midterm')
    expect(activeNav('/stats', new URLSearchParams())).toBe('/stats')
  })
})

function Bomb({ armed }: { armed: boolean }) {
  if (armed) throw new Error('boom')
  return <p>bình thường</p>
}

describe('PageBoundary', () => {
  it('contains a crash and recovers', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    function Harness() {
      const [armed, setArmed] = useState(true)
      return (
        <>
          <button type="button" onClick={() => setArmed(false)}>
            disarm
          </button>
          <PageBoundary>
            <Bomb armed={armed} />
          </PageBoundary>
        </>
      )
    }
    render(<Harness />)
    expect(screen.getByRole('alert')).toHaveTextContent('Trang này gặp sự cố')
    await userEvent.click(screen.getByText('disarm'))
    await userEvent.click(screen.getByText('Thử lại'))
    expect(screen.getByText('bình thường')).toBeInTheDocument()
    spy.mockRestore()
  })
})

describe('ScoreScale', () => {
  it('draws the pass line at 5 and places the score marker', () => {
    render(<ScoreScale score={7.5} />)
    expect(screen.getByTestId('pass-line')).toHaveTextContent('Đạt 50')
    expect(screen.getByTestId('pass-line').parentElement).toHaveStyle({ bottom: 'calc(50% - 7px)' })
    expect(screen.getByTestId('score-marker')).toHaveStyle({ bottom: 'calc(75% - 12px)' })
    expect(screen.getByRole('img')).toHaveAccessibleName('Thang điểm: 7,5 trên 10')
  })

  it('clamps out-of-range scores', () => {
    render(<ScoreScale score={14} />)
    expect(screen.getByTestId('score-marker')).toHaveStyle({ bottom: 'calc(100% - 12px)' })
  })
})
