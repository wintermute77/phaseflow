import { initialIndependent } from '../engine/patterns/independentArpeggio'
import { initialArpeggio } from '../engine/patterns/arpeggio'
import { chordPattern, initialChords } from '../engine/patterns/chords'
import { bassPattern, defaults, initialDrum, type GrooveOptions } from '../engine/patterns/percussion'
import { harmony } from '../engine/core/harmony'
import { initialBass } from '../engine/patterns/bass'
import { BAR, STEP } from '../engine/core/musicalTime'
import { definePreset, type Event, type Pattern } from '../engine/core/pattern'
import { reference } from './percussionGroove'

const hit = (step: number, velocity: number): Event => ({ kind: 'hit', tick: step * STEP, velocity })
const note = (step: number, midi: number, steps: number, velocity: number): Event =>
  ({ kind: 'note', tick: step * STEP, midi, duration: steps * STEP, velocity })
const chord = (step: number, pitches: readonly number[], velocity: number) =>
  pitches.map(midi => note(step, midi, 2, velocity))

// Lay out short patterns once. A variation replaces just its own cycle.
function cycles(bars: number, base: Event[], changes: Record<number, Event[]>): Pattern {
  const events: Event[] = []
  for (let bar = 1; bar <= 16; bar += bars) {
    for (const event of changes[bar] ?? base) events.push({ ...event, tick: event.tick + (bar - 1) * BAR })
  }
  return { length: 16 * BAR, events }
}

const hats = [hit(2, .63), hit(6, .81), hit(10, .66), hit(14, .85),
  hit(18, .6), hit(22, .78), hit(26, .69), hit(30, .83)]
// Leave beat four open in the first bar. Answer it in the second bar.
const bassOpening = [
  note(2, 33, 3, .91), note(7, 40, 1, .55), note(10, 33, 2, .83),
  note(18, 33, 3, .89), note(23, 31, 2, .65),
]
const bass = [...bassOpening, note(26, 33, 2, .8), note(29, 36, 1, .61), note(31, 40, 1, .47)]
const colour = [
  ...chord(6, harmony.voicings[0], .68), ...chord(29, harmony.voicings[1], .5),
  ...chord(42, harmony.voicings[2], .61),
]

export const deepGroove = definePreset({
  id: 'deep', name: 'Deep Groove', length: 16 * BAR,
  parts: [
    { id: 'Kick', role: 'Rhythmic anchor', instrument: 'kick',
      pattern: { length: BAR, events: [hit(0, 1), hit(4, .92), hit(8, .96), hit(12, .92)] } },
    { id: 'Hat', role: 'Subdivision', instrument: 'hat', sourceLength: 2 * BAR,
      pattern: cycles(2, hats, { 3: [...hats, hit(31, .27)], 13: [...hats, hit(27, .31)],
        15: [...hats.slice(0,-1), hit(29, .24), hit(30, .7)] }) },
    { id: 'Backbeat', role: 'Backbeat', instrument: 'backbeat',
      pattern: { length: BAR, events: [hit(4, .69), hit(12, .81)] } },
    { id: 'Bass', role: 'Low pulse', instrument: 'bass', sourceLength: 2 * BAR,
      pattern: cycles(2, bass, {
        5: [...bassOpening, note(26, 36, 2, .67), note(29, 33, 1, .78), note(31, 40, 1, .47)],
        7: [...bassOpening, note(26, 33, 2, .8), note(29, 36, 1, .61), note(31, 43, 1, .48)],
      }) },
    { id: 'Chords', role: 'Harmonic colour', instrument: 'chords', sourceLength: 4 * BAR,
      pattern: cycles(4, colour, { 9: [...colour.slice(0, 6), ...chord(45, harmony.voicings[3], .58)] }) },
  ],
})

export const presets = [deepGroove, reference]

export function generatedPreset(seed: number, options: GrooveOptions = { ...defaults, drums: 'fixed' }) {
  const initial = initialBass(seed)
  const chords = options.harmony !== 'authored' && options.drums !== 'fixed' ? initialChords(seed, options.voicing) : undefined
  const arpeggio = chords && options.harmony === 'full'
    ? options.arp === 'independent' ? initialIndependent(seed) : initialArpeggio(seed)
    : undefined
  const percussion = options.drums === 'fixed' ? undefined : {
    seed, options, hat: initialDrum(seed, 'Hat', options), backbeat: initialDrum(seed, 'Backbeat', options),
  }
  return {
    ...deepGroove, id: 'generated', name: 'Generative Groove', initial, percussion, chords, arpeggio,
    parts: deepGroove.parts.map(p => {
      let pattern: Pattern | undefined
      if (p.instrument === 'bass') pattern = bassPattern(initial, options)
      if (p.instrument === 'hat') pattern = percussion?.hat.pattern
      if (p.instrument === 'backbeat') pattern = percussion?.backbeat.pattern
      if (p.instrument === 'chords' && chords) pattern = chordPattern(chords.idea, 0, undefined, false, chords.preference).pattern
      else if (p.instrument === 'chords' && percussion && options.cycles === 'extended') {
        pattern = { length: 8 * BAR, events: p.pattern.events.filter(e => e.tick < 8 * BAR) }
      }
      return pattern ? { ...p, pattern, sourceLength: pattern.length } : p
    }).concat(arpeggio ? [{ id: 'Arpeggio', role: arpeggio.mode === 'response' ? 'Melodic response' : 'Melodic motif',
      instrument: options.voice === 'pluck' ? 'pluck' : 'chords',
      pattern: { length: (arpeggio.mode === 'response' ? 8 : 2) * BAR, events: [] } }] : []),
  }
}
