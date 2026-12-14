import type { SessionRecord } from '../progress/types'
import { partCount } from './parts'

type Source = { mode: 'exam' | 'chapter' | 'extra' | 'midterm'; id: string | number }

function matches(r: SessionRecord, src: Source): boolean {
  if (r.mode !== src.mode) return false
  if (src.mode === 'chapter') return r.chapter === src.id
  return r.examId === src.id
}

/** A part counts as done once a session of it was finished (rounds repeat until all correct). */
export function completedParts(sessions: readonly SessionRecord[], src: Source): Set<number> {
  const done = new Set<number>()
  for (const r of sessions) if (matches(r, src) && r.part) done.add(r.part)
  return done
}

export function nextPart(sessions: readonly SessionRecord[], src: Source, total: number): number | null {
  const parts = partCount(total)
  const done = completedParts(sessions, src)
  for (let p = 1; p <= parts; p++) if (!done.has(p)) return p
  return null
}
