import { readJson, writeJson } from '../../lib/storage'

export type Cue = 'correct' | 'wrong' | 'great' | 'ok' | 'sad' | 'unlock'

interface SoundSettings {
  sfx: boolean
}

let settings: SoundSettings = readJson<SoundSettings>('sound', { sfx: true })
let ctx: AudioContext | null = null
const listeners = new Set<() => void>()

export function soundEnabled(): boolean {
  return settings.sfx
}

export function setSoundEnabled(on: boolean): void {
  settings = { sfx: on }
  writeJson('sound', settings)
  listeners.forEach((fn) => fn())
}

export function subscribeSound(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

type Note = [freq: number, start: number, dur: number, type?: OscillatorType, gain?: number]

// Square/triangle chiptune phrases, synthesised on the fly (no audio files).
const PHRASES: Record<Cue, Note[]> = {
  correct: [
    [659.25, 0, 0.08, 'square', 0.08],
    [987.77, 0.08, 0.14, 'square', 0.08],
  ],
  wrong: [
    [220, 0, 0.12, 'square', 0.07],
    [164.81, 0.12, 0.2, 'square', 0.07],
  ],
  great: [
    [523.25, 0, 0.1, 'square'],
    [659.25, 0.1, 0.1, 'square'],
    [783.99, 0.2, 0.1, 'square'],
    [1046.5, 0.3, 0.32, 'square'],
    [523.25, 0.3, 0.32, 'triangle', 0.1],
  ],
  ok: [
    [523.25, 0, 0.12, 'triangle', 0.12],
    [659.25, 0.12, 0.12, 'triangle', 0.12],
    [783.99, 0.24, 0.24, 'triangle', 0.12],
  ],
  sad: [
    [392, 0, 0.18, 'triangle', 0.12],
    [349.23, 0.18, 0.18, 'triangle', 0.12],
    [293.66, 0.36, 0.4, 'triangle', 0.12],
  ],
  unlock: [
    [783.99, 0, 0.07, 'square', 0.06],
    [1046.5, 0.07, 0.07, 'square', 0.06],
    [1318.5, 0.14, 0.07, 'square', 0.06],
    [1567.98, 0.21, 0.25, 'square', 0.06],
  ],
}

export function play(cue: Cue): void {
  if (!settings.sfx || typeof window === 'undefined') return
  const AC = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  try {
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    const t0 = ctx.currentTime + 0.01
    for (const [freq, start, dur, type = 'square', gain = 0.09] of PHRASES[cue]) {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = type
      osc.frequency.value = freq
      g.gain.setValueAtTime(gain, t0 + start)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur)
      osc.connect(g).connect(ctx.destination)
      osc.start(t0 + start)
      osc.stop(t0 + start + dur + 0.02)
    }
  } catch {
    /* audio is decorative; ignore failures */
  }
}
