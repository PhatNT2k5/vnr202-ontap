import type { Letter } from './types'

export interface Explanations {
  why: Record<string, string>
  optionNotes: Record<string, Partial<Record<Letter, string>>>
  tips: Record<string, string>
}

let cache: Promise<Explanations> | null = null

/** Explanations are large, so they ship as a lazy chunk. */
export function loadExplanations(): Promise<Explanations> {
  cache ??= Promise.all([import('./explain/why.json'), import('./explain/option-notes.json'), import('./explain/tips.json')])
    .then(([why, notes, tips]) => ({
      why: why.default as Record<string, string>,
      optionNotes: notes.default as Record<string, Partial<Record<Letter, string>>>,
      tips: tips.default as Record<string, string>,
    }))
    .catch((err: unknown) => {
      cache = null
      throw err
    })
  return cache
}
