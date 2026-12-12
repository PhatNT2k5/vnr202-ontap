import { createStore, useStore } from 'zustand'
import type { Letter } from '../../data/types'
import { readJson, writeJson } from '../../lib/storage'
import { emptyProgress, MAX_SESSIONS, type ProgressState, type SavedSession, type SessionRecord } from './types'

export const PROGRESS_KEY = 'progress:v1'

/** Accept anything that looks like a progress object; keep unknown fields untouched. */
export function normalizeProgress(raw: unknown): ProgressState {
  const base = emptyProgress()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base
  const r = raw as Record<string, unknown>
  return {
    ...r,
    stats: r.stats && typeof r.stats === 'object' && !Array.isArray(r.stats) ? (r.stats as ProgressState['stats']) : base.stats,
    wrong: Array.isArray(r.wrong) ? (r.wrong.filter((x) => typeof x === 'string') as string[]) : base.wrong,
    sessions: Array.isArray(r.sessions) ? (r.sessions as SessionRecord[]) : base.sessions,
    active: r.active && typeof r.active === 'object' && !Array.isArray(r.active) ? (r.active as ProgressState['active']) : base.active,
  }
}

export function loadProgress(): ProgressState {
  return normalizeProgress(readJson<unknown>(PROGRESS_KEY, null))
}

export interface ProgressActions {
  recordAnswer: (questionId: string, correct: boolean, at?: number) => void
  saveSession: (session: SavedSession) => void
  dropSession: (key: string) => void
  finishSession: (record: SessionRecord, wrongIds: string[], activeKey?: string) => void
  markMilestoneSeen: (chapter: number) => void
  replaceAll: (next: ProgressState) => void
  reset: () => void
}

export type ProgressStore = ProgressState & ProgressActions

function persist(state: ProgressState) {
  // Store exactly the plain state object (no {state, version} wrapper).
  const plain: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(state)) if (typeof v !== 'function') plain[k] = v
  writeJson(PROGRESS_KEY, plain)
}

type Listener = (state: ProgressState) => void
const changeListeners = new Set<Listener>()
export function onProgressChange(fn: Listener): () => void {
  changeListeners.add(fn)
  return () => changeListeners.delete(fn)
}

export function pickState(s: ProgressStore): ProgressState {
  const plain: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(s)) if (typeof v !== 'function') plain[k] = v
  return plain as ProgressState
}

export function createProgressStore(initial: ProgressState = loadProgress()) {
  const store = createStore<ProgressStore>()((set, get) => {
    const commit = (patch: Partial<ProgressState>) => {
      set(patch as Partial<ProgressStore>)
      const state = pickState(get())
      persist(state)
      changeListeners.forEach((fn) => fn(state))
    }
    return {
      ...initial,
      recordAnswer: (id, correct, at = Date.now()) => {
        const s = get()
        const prev = s.stats[id] ?? { attempts: 0, correct: 0, lastCorrect: false, lastAt: 0 }
        const stat = { attempts: prev.attempts + 1, correct: prev.correct + (correct ? 1 : 0), lastCorrect: correct, lastAt: at }
        const inWrong = s.wrong.includes(id)
        const wrong = correct ? s.wrong.filter((w) => w !== id) : inWrong ? s.wrong : [...s.wrong, id]
        commit({ stats: { ...s.stats, [id]: stat }, wrong })
      },
      saveSession: (session) => commit({ active: { ...get().active, [session.key]: session } }),
      dropSession: (key) => {
        const active = { ...get().active }
        delete active[key]
        commit({ active })
      },
      finishSession: (record, wrongIds, activeKey) => {
        const s = get()
        const active = { ...s.active }
        if (activeKey) delete active[activeKey]
        const sessions = [record, ...s.sessions.filter((x) => x.id !== record.id)].slice(0, MAX_SESSIONS)
        commit({ sessions, active, retry: wrongIds })
      },
      markMilestoneSeen: (chapter) => {
        const seen = new Set(get().seenMilestones ?? [])
        seen.add(chapter)
        commit({ seenMilestones: [...seen].sort((a, b) => a - b) })
      },
      replaceAll: (next) => {
        const n = normalizeProgress(next)
        const current = get()
        const cleared: Record<string, undefined> = {}
        for (const k of Object.keys(pickState(current))) if (!(k in n)) cleared[k] = undefined
        commit({ ...cleared, ...n })
      },
      reset: () => commit({ ...emptyProgress(), retry: [], seenMilestones: [] }),
    }
  })
  return store
}

export const progressStore = createProgressStore()

export function useProgress<T>(selector: (s: ProgressStore) => T): T {
  return useStore(progressStore, selector)
}

export function answersEqual(a: Letter[] | undefined, b: Letter[]): boolean {
  if (!a || a.length !== b.length) return false
  const sa = [...a].sort().join('')
  return sa === [...b].sort().join('')
}
