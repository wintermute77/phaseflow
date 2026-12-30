import { BAR, checkPosition } from './musicalTime'
import type { Pattern } from './pattern'

// Fixed context shared by the accepted chord stabs and bass-v1.
export const harmony = {
  name: 'A minor', tonic: 33, pitches: [31, 33, 36, 38, 40, 43, 45],
  voicings: [[60, 64, 71], [59, 62, 67], [60, 64, 69], [60, 67, 71]],
} as const

export const harmonyVersion = 'harmony-v1'
export type ChordSpan = Readonly<{
  name: string
  tones: readonly [number, number, number, number] // root, third, fifth, seventh (pitch classes)
  bass: number
  fallback: readonly number[]
}>
type HarmonicContext = Readonly<{
  scale: readonly number[]
  duration: number
  progression: readonly ChordSpan[]
}>

export const context: HarmonicContext = {
  scale: [0, 2, 4, 5, 7, 9, 11],
  duration: 2 * BAR,
  progression: [
    { name: 'Am7', tones: [9, 0, 4, 7], bass: 33, fallback: [60, 64, 67] },
    { name: 'Dm7', tones: [2, 5, 9, 0], bass: 38, fallback: [60, 65, 69] },
    { name: 'Fmaj7', tones: [5, 9, 0, 4], bass: 33, fallback: [65, 69, 76] },
    { name: 'Em7', tones: [4, 7, 11, 2], bass: 40, fallback: [62, 67, 71] },
  ],
}

export function harmonyAt(tick: number) {
  checkPosition(tick)
  const index = Math.floor(tick / context.duration) % context.progression.length
  return context.progression[index]!
}

// Realise the current local cycle from its original pitches. Keeping secondary
// notes within G1–G2 guarantees an octave or less even across cycle seams.
export function adaptBass(pattern: Pattern, start: number): Pattern {
  const origin = start - start % pattern.length
  let last: number = harmony.tonic
  let previous = last
  const events = pattern.events.map(event => {
    if (event.kind !== 'note') throw Error('Expected pitched bass')
    const chord = harmonyAt(origin + event.tick)
    const source = event.midi
    let midi = chord.bass
    if (source !== harmony.tonic) {
      let best = Infinity
      for (let pitch = 31; pitch <= 43; pitch++) {
        if (!chord.tones.includes(pitch % 12)) continue
        const reversal = (source - previous) * (pitch - last) < 0
        const cost = 4 * Math.abs(pitch - source) + Number(reversal) + Math.abs(pitch - last) / 8
        if (cost < best) {
          best = cost
          midi = pitch
        }
      }
    }
    previous = source
    last = midi
    return { ...event, midi }
  })
  return { ...pattern, events }
}
