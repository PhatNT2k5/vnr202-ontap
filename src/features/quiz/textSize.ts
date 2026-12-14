import { readJson, writeJson } from '../../lib/storage'

/** Reading size for the question card; everything inside scales from this base (em units). */
export const TEXT_SIZES = ['md', 'lg', 'xl'] as const
export type TextSize = (typeof TEXT_SIZES)[number]

export const TEXT_SIZE_LABEL: Record<TextSize, string> = { md: 'Vừa', lg: 'Lớn', xl: 'Rất lớn' }
export const TEXT_SIZE_REM: Record<TextSize, string> = { md: '1rem', lg: '1.1875rem', xl: '1.375rem' }
export const DEFAULT_TEXT_SIZE: TextSize = 'lg'

export function loadTextSize(): TextSize {
  const v = readJson<unknown>('textsize', null)
  return TEXT_SIZES.includes(v as TextSize) ? (v as TextSize) : DEFAULT_TEXT_SIZE
}

export function saveTextSize(s: TextSize): void {
  writeJson('textsize', s)
}

/** One step bigger (+1) or smaller (-1), clamped to the available sizes. */
export function stepTextSize(s: TextSize, dir: 1 | -1): TextSize {
  const i = TEXT_SIZES.indexOf(s) + dir
  return TEXT_SIZES[Math.min(TEXT_SIZES.length - 1, Math.max(0, i))]
}
