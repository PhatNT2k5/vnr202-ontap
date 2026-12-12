import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'


const css = readFileSync(join(process.cwd(), 'src', 'design', 'tokens.css'), 'utf8')

function block(selector: RegExp): Record<string, string> {
  const m = selector.exec(css)
  if (!m) throw new Error(`no block for ${selector}`)
  const body = css.slice(m.index + m[0].length, css.indexOf('}', m.index))
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((x) => [x[1], x[2]]))
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

const PAIRS: [string, string][] = [
  ['ink', 'surface'],
  ['ink', 'canvas'],
  ['ink-soft', 'surface'],
  ['ink-faint', 'surface'],
  ['ink-soft', 'surface-2'],
  ['accent-ink', 'surface'],
  ['on-accent', 'accent-to'],
  ['on-accent', 'accent-from'],
  ['good', 'good-bg'],
  ['bad', 'bad-bg'],
  ['warn', 'warn-bg'],
  ['info', 'info-bg'],
  ['info', 'surface'],
]

describe.each([
  ['light', /:root\s*\{/],
  ['dark', /:root\[data-theme='dark'\]\s*\{/],
])('%s theme text contrast', (_name, selector) => {
  const t = block(selector)
  it.each(PAIRS)('%s on %s ≥ 4.5:1', (fg, bg) => {
    expect(t[fg], `missing --${fg}`).toBeDefined()
    expect(t[bg], `missing --${bg}`).toBeDefined()
    expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5)
  })
})
