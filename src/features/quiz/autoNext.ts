import { readJson, writeJson } from '../../lib/storage'

export const AUTONEXT_DELAYS = [500, 800, 1200, 2000, 3000, 5000] as const
export type AutoNextDelay = (typeof AUTONEXT_DELAYS)[number]

export interface AutoNextSettings {
  enabled: boolean
  delay: AutoNextDelay
}

export const DEFAULT_AUTONEXT: AutoNextSettings = { enabled: true, delay: 1200 }

export function normalizeAutoNext(raw: unknown): AutoNextSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_AUTONEXT
  const r = raw as Partial<AutoNextSettings>
  const delay = AUTONEXT_DELAYS.includes(r.delay as AutoNextDelay) ? (r.delay as AutoNextDelay) : DEFAULT_AUTONEXT.delay
  return { enabled: typeof r.enabled === 'boolean' ? r.enabled : DEFAULT_AUTONEXT.enabled, delay }
}

export function loadAutoNext(): AutoNextSettings {
  return normalizeAutoNext(readJson<unknown>('autonext', null))
}

export function saveAutoNext(s: AutoNextSettings): void {
  writeJson('autonext', s)
}

/** Auto-advance only after a correct answer, never in mock mode, never on the last question. */
export function shouldAutoNext(s: AutoNextSettings, ctx: { correct: boolean; mock: boolean; last: boolean }): boolean {
  return s.enabled && ctx.correct && !ctx.mock && !ctx.last
}
