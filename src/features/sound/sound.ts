import { readJson, writeJson } from '../../lib/storage'

export type Cue = 'correct' | 'wrong' | 'great' | 'ok' | 'sad' | 'unlock' | 'combo' | 'complete' | 'fanfare'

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
  if (on) play('correct') // audible confirmation that sound works
}

export function subscribeSound(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

type Note = [freq: number, start: number, dur: number, gain?: number]

// Soft mallet tones (sine + a quiet octave partial), synthesised on the fly (no audio files).
const PHRASES: Record<Cue, Note[]> = {
  correct: [
    [659.25, 0, 0.35],
    [880, 0.1, 0.5],
  ],
  wrong: [
    [329.63, 0, 0.3, 0.25],
    [261.63, 0.13, 0.45, 0.25],
  ],
  great: [
    [523.25, 0, 0.3],
    [659.25, 0.11, 0.3],
    [783.99, 0.22, 0.3],
    [1046.5, 0.33, 0.8, 0.2],
  ],
  ok: [
    [523.25, 0, 0.35],
    [659.25, 0.13, 0.35],
    [783.99, 0.26, 0.6],
  ],
  sad: [
    [392, 0, 0.4, 0.24],
    [349.23, 0.2, 0.4, 0.24],
    [293.66, 0.4, 0.8, 0.24],
  ],
  unlock: [
    [523.25, 0, 0.25, 0.2],
    [659.25, 0.08, 0.25, 0.2],
    [783.99, 0.16, 0.25, 0.2],
    [1046.5, 0.24, 0.6, 0.18],
  ],
  // Streak milestone: a quick bright run.
  combo: [
    [1046.5, 0, 0.18, 0.13],
    [1318.51, 0.06, 0.18, 0.13],
    [1567.98, 0.12, 0.18, 0.13],
    [2093, 0.18, 0.45, 0.11],
  ],
  // Finished a round or a modest result: rising arpeggio that settles on a chord.
  complete: [
    [392, 0, 0.3, 0.18],
    [523.25, 0.11, 0.3, 0.18],
    [659.25, 0.22, 0.3, 0.18],
    [783.99, 0.34, 0.9, 0.17],
    [523.25, 0.34, 0.9, 0.1],
    [659.25, 0.34, 0.9, 0.1],
  ],
  // Strong result: arpeggio, held top note, full chord and a sparkle on top.
  fanfare: [
    [523.25, 0, 0.22, 0.17],
    [659.25, 0.09, 0.22, 0.17],
    [783.99, 0.18, 0.22, 0.17],
    [1046.5, 0.28, 0.5, 0.17],
    [659.25, 0.56, 1.4, 0.11],
    [783.99, 0.56, 1.4, 0.11],
    [1046.5, 0.56, 1.4, 0.12],
    [1318.51, 0.56, 1.4, 0.1],
    [1567.98, 0.66, 0.35, 0.08],
    [2093, 0.76, 0.6, 0.07],
  ],
}

/** Major-scale steps (semitones) used to raise a cue as a streak grows. */
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11, 12]

/** Semitone offset for the n-th consecutive correct answer (1-based), capped at an octave. */
export function streakTranspose(streak: number): number {
  return MAJOR_STEPS[Math.min(Math.max(streak, 1), MAJOR_STEPS.length) - 1]
}

const DEFAULT_GAIN = 0.2
const OVERTONE = 0.18 // octave partial level relative to the fundamental; adds body without edge
const ATTACK = 0.012
const LOWPASS_HZ = 2600

let bus: AudioNode | null = null

/** Shared output: low-pass to take the edge off, then a gentle limiter so chords never clip. */
function output(audio: AudioContext): AudioNode {
  if (bus) return bus
  const lowpass = audio.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = LOWPASS_HZ
  lowpass.Q.value = 0.5
  const limiter = audio.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.knee.value = 10
  limiter.ratio.value = 6
  limiter.attack.value = 0.003
  limiter.release.value = 0.15
  lowpass.connect(limiter).connect(audio.destination)
  bus = lowpass
  return bus
}

function tone(audio: AudioContext, out: AudioNode, freq: number, start: number, dur: number, peak: number): void {
  const g = audio.createGain()
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(peak, start + ATTACK)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur) // plucked decay, like a mallet
  g.connect(out)
  const osc = audio.createOscillator()
  osc.type = 'sine'
  osc.frequency.value = freq
  osc.connect(g)
  osc.start(start)
  osc.stop(start + dur + 0.02)
}

/** Plays a cue, optionally shifted by `transpose` semitones. */
export function play(cue: Cue, transpose = 0): void {
  if (!settings.sfx || typeof window === 'undefined') return
  const AC = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  try {
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    const out = output(ctx)
    const t0 = ctx.currentTime + 0.02
    const shift = 2 ** (transpose / 12)
    for (const [base, start, dur, gain = DEFAULT_GAIN] of PHRASES[cue]) {
      const freq = base * shift
      tone(ctx, out, freq, t0 + start, dur, gain)
      tone(ctx, out, freq * 2, t0 + start, dur * 0.5, gain * OVERTONE)
    }
  } catch {
    /* audio is decorative; ignore failures */
  }
}
