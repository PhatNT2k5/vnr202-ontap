import { seededRng, shuffle } from '../lib/random'
import type { Letter, Question, TimelineEvent } from './types'

const LETTERS: Letter[] = ['A', 'B', 'C', 'D']

/**
 * Two deterministic questions per event: "when did X happen?" and "what happened in <date>?".
 * Distractors are picked from neighbouring events so the choice is not trivial.
 */
export function buildTimelineQuestions(events: readonly TimelineEvent[]): Question[] {
  const sorted = events.slice().sort((a, b) => a.year - b.year)
  const out: Question[] = []
  sorted.forEach((ev, i) => {
    const rng = seededRng(i * 7919 + ev.year)
    const near = sorted.filter((o) => o.id !== ev.id && o.date !== ev.date)
    near.sort((a, b) => Math.abs(a.year - ev.year) - Math.abs(b.year - ev.year))
    const pool = shuffle(near.slice(0, 8), rng).slice(0, 3)
    if (pool.length < 3) return

    const dateOpts = shuffle([ev, ...pool], rng)
    const dateOptions: Partial<Record<Letter, string>> = {}
    dateOpts.forEach((o, k) => (dateOptions[LETTERS[k]] = o.date))
    out.push({
      id: `tl-${ev.id}-when`,
      exams: [],
      question: `Sự kiện "${ev.title}" diễn ra vào thời gian nào?`,
      options: dateOptions,
      answer: [LETTERS[dateOpts.indexOf(ev)]],
      uncertain: false,
      note: '',
      image: '',
      sources: [],
      chapter: ev.chapter,
    })

    const titleOpts = shuffle([ev, ...pool], rng)
    const titleOptions: Partial<Record<Letter, string>> = {}
    titleOpts.forEach((o, k) => (titleOptions[LETTERS[k]] = o.title))
    out.push({
      id: `tl-${ev.id}-what`,
      exams: [],
      question: `Sự kiện nào diễn ra vào ${ev.date}?`,
      options: titleOptions,
      answer: [LETTERS[titleOpts.indexOf(ev)]],
      uncertain: false,
      note: '',
      image: '',
      sources: [],
      chapter: ev.chapter,
    })
  })
  return out
}

export function timelineExplanation(id: string, events: readonly TimelineEvent[]): string | undefined {
  const m = /^tl-(.+)-(when|what)$/.exec(id)
  if (!m) return undefined
  const ev = events.find((e) => e.id === m[1])
  return ev ? `${ev.date} — ${ev.title}. ${ev.detail}` : undefined
}
