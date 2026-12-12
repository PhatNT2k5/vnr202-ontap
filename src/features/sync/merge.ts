import { MAX_SESSIONS, type ProgressState, type QuestionStat, type SavedSession } from '../progress/types'
import { normalizeProgress } from '../progress/store'

function pickStat(a: QuestionStat | undefined, b: QuestionStat | undefined): QuestionStat | undefined {
  if (!a) return b
  if (!b) return a
  if (a.lastAt !== b.lastAt) return a.lastAt > b.lastAt ? a : b
  if (a.attempts !== b.attempts) return a.attempts > b.attempts ? a : b
  // Full tie: choose deterministically so merge(a,b) === merge(b,a).
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b
}

function progressScore(s: SavedSession): number[] {
  return [s.finished ? 1 : 0, s.round ?? 1, Object.keys(s.answers ?? {}).length, s.index ?? 0]
}

function compareArrays(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

function pickActive(a: SavedSession | undefined, b: SavedSession | undefined): SavedSession | undefined {
  if (!a) return b
  if (!b) return a
  if (a.startedAt !== b.startedAt) return a.startedAt > b.startedAt ? a : b
  const c = compareArrays(progressScore(a), progressScore(b))
  if (c !== 0) return c > 0 ? a : b
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b
}

/** Merge two progress snapshots without losing data; symmetric and key-order independent. */
export function mergeProgress(left: unknown, right: unknown): ProgressState {
  const a = normalizeProgress(left)
  const b = normalizeProgress(right)

  const stats: Record<string, QuestionStat> = {}
  for (const id of new Set([...Object.keys(a.stats), ...Object.keys(b.stats)])) {
    const s = pickStat(a.stats[id], b.stats[id])
    if (s) stats[id] = s
  }

  const wrong = [...new Set([...a.wrong, ...b.wrong])].filter((id) => !stats[id]?.lastCorrect).sort()

  const byId = new Map<string, ProgressState['sessions'][number]>()
  for (const s of [...a.sessions, ...b.sessions]) if (!byId.has(s.id)) byId.set(s.id, s)
  const sessions = [...byId.values()]
    .sort((x, y) => y.finishedAt - x.finishedAt || (x.id < y.id ? -1 : 1))
    .slice(0, MAX_SESSIONS)

  const active: Record<string, SavedSession> = {}
  for (const key of new Set([...Object.keys(a.active), ...Object.keys(b.active)])) {
    const s = pickActive(a.active[key], b.active[key])
    if (s) active[key] = s
  }

  const seen = [...new Set([...(a.seenMilestones ?? []), ...(b.seenMilestones ?? [])])].sort((x, y) => x - y)
  const retrySource = (a.sessions[0]?.finishedAt ?? 0) >= (b.sessions[0]?.finishedAt ?? 0) ? a.retry : b.retry

  // Unknown future fields: keep both sides (left wins on conflicts it is newer for).
  const extra: Record<string, unknown> = {}
  for (const src of [b, a]) for (const [k, v] of Object.entries(src)) if (!['stats', 'wrong', 'sessions', 'active', 'retry', 'seenMilestones'].includes(k)) extra[k] = v

  return { ...extra, stats, wrong, sessions, active, retry: retrySource ?? [], seenMilestones: seen }
}

/** Canonical JSON (sorted keys) to tell whether anything changed. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)))
    }
    return v
  })
}
