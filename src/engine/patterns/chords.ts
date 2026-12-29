import { context, harmonyAt, type ChordSpan } from '../core/harmony'
import { BAR, STEP } from '../core/musicalTime'
import type { Event, Pattern } from '../core/pattern'
import type { Action } from './bass'
import { Random, stream } from './random'

export const chordVersion = 'chords-v1'
export const voicingVersion = 'voicing-v2'
// Preserve the auditioned seeds and reply positions when reducing the palette.
const voicingStream = 'voicing-v1'
export type VoicingTreatment = 'triads' | 'sevenths' | 'mixed'
type Colour = 'triad' | 'seventh'
type Preference = Readonly<{ treatment: VoicingTreatment; colours: readonly Colour[] }>

// Each chord in the eight-bar progression retains its own reply preference.
function preferences(treatment: VoicingTreatment, random: Random): Preference {
  const colours = treatment === 'mixed'
    ? context.progression.map((): Colour => random.next() < 0x80000000 ? 'triad' : 'seventh')
    : []
  return { treatment, colours }
}

export function chordLabel(chord: ChordSpan, treatment: VoicingTreatment) {
  const name = treatment === 'sevenths' ? chord.name : chord.name.replace(/(maj)?7$/, '')
  return chord.name === 'Fmaj7' ? name + '/A' : name
}

type Stab = Readonly<{ step: number; duration: number; colour: boolean }>
type ChordIdea = readonly Stab[]
export type Chords = Readonly<{
  preference: Preference
  originalPreference: Preference
  voicingRandom: number
  source: ChordIdea
  idea: ChordIdea
  revision: number
  changed: number
  random: number
  held: boolean
  change: 'Generate' | 'Persist' | 'Rhythm' | 'Articulation' | 'Voicing' | 'Return'
  reason: string
}>

// Reserve time for the envelope and first echoes before each chord change.
const slots = [[5, 6, 7], [14, 15, 17], [22, 23, 25], [38, 39, 42], [51, 53, 54]]
export function initialChords(seed: number, treatment: VoicingTreatment = 'mixed'): Chords {
  const r = new Random(stream(seed, chordVersion))
  const source = slots.flatMap((choices, i) => {
    if ((i === 1 || i === 4) && r.pick([true, false])) return []
    return [{ step: r.pick(choices), duration: r.pick([2, 2, 3, 4]), colour: i === 2 && r.pick([true, false]) }]
  })
  const vr = new Random(stream(seed, voicingStream))
  const preference = preferences(treatment, vr)
  return { preference, originalPreference: preference, voicingRandom: vr.state,
    source, idea: source, revision: 0, changed: 0, random: r.state, held: false,
    change: 'Generate', reason: 'Establish a syncopated chord rhythm' }
}

export function evolveChords(old: Chords, tick: number, actions: readonly Action[]): Chords {
  const r = new Random(old.random)
  let held = old.held
  for (const action of actions) if (action !== 'Vary') held = action === 'Hold'
  const vary = actions.includes('Vary')
  const age = (tick - old.changed) / BAR
  const update = (idea: ChordIdea, change: Chords['change'], reason: string): Chords => ({
    ...old, idea, change, reason, held, random: r.state,
    revision: old.revision + Number(idea !== old.idea), changed: idea === old.idea ? old.changed : tick,
  })
  if (!vary) {
    if (held) return update(old.idea, 'Persist', 'Hold the rhythm and voicing preferences')
    if (age < 8 || (age < 16 && r.pick([true, false]))) return update(old.idea, 'Persist', 'Let the harmony move')
    if (old.idea !== old.source && r.pick([0, 1, 2, 3]) === 0)
      return { ...update(old.source, 'Return', 'Recall the opening chord motif'), preference: old.originalPreference }
  }
  const idea = [...old.idea]
  const target = r.pick(idea.slice(1))
  const i = idea.indexOf(target)
  const edit = vary ? 'shift' : r.pick(['shift', 'duration', 'colour', 'density'])
  if (edit === 'density') {
    const slot = r.pick([slots[1]!, slots[4]!])
    const index = idea.findIndex(s => slot.includes(s.step))
    if (index >= 0) idea.splice(index, 1)
    else idea.push({ step: r.pick(slot), duration: 2, colour: false })
    return update(idea.sort((a,b) => a.step - b.step), 'Rhythm', index >= 0 ? 'Leave a gap' : 'Restore a reply')
  }
  if (edit === 'duration') {
    idea[i] = { ...target, duration: target.duration === 2 ? 4 : 2 }
    return update(idea, 'Articulation', 'Change the length of a stab')
  }
  if (edit === 'colour') {
    const index = idea.findIndex(s => s.step >= 22 && s.step <= 25)
    const stab = idea[index]!
    idea[index] = { ...stab, colour: !stab.colour }
    const vr = new Random(old.voicingRandom)
    const preference = preferences(old.preference.treatment, vr)
    return { ...update(idea, 'Voicing', stab.colour ? 'Return to the reference seventh' : 'Include the root in the seventh'),
      preference, voicingRandom: vr.state }
  }
  const choices = slots.find(slot => slot.includes(target.step))!
  idea[i] = { ...target, step: r.pick(choices.filter(s => s !== target.step)) }
  return update(idea, 'Rhythm', 'Move a secondary stab')
}

type Shape = Colour | 'legacy7'
function candidates(chord: ChordSpan, shape: Shape) {
  const [root, third, fifth, seventh] = chord.tones
  // Preserve the original rootless candidate set and enumeration order.
  const required = shape === 'legacy7'
    ? [seventh, chord.bass % 12 === root ? third : root, fifth]
    : [root, third, shape === 'triad' ? fifth : seventh]
  const options: number[][] = []
  for (let a = 59; a <= 76; a++) for (let b = a + 2; b <= 76; b++) {
    for (let c = b + 2; c <= Math.min(76, a + 12); c++) {
      const notes = [a, b, c]
      if (required.every(pc => notes.some(n => n % 12 === pc))) options.push(notes)
    }
  }
  return options
}

const voicings = new Map(context.progression.map(chord => [chord, {
  legacy7: candidates(chord, 'legacy7'),
  triad: candidates(chord, 'triad'), seventh: candidates(chord, 'seventh'),
}]))

function lead(chord: ChordSpan, shape: Shape, previous: readonly number[]) {
  const bank = voicings.get(chord)!
  const options = bank[shape]
  let best = Infinity
  let selected = shape === 'legacy7' ? chord.fallback : bank.triad[0]!
  for (const notes of options) {
    const cost = notes.reduce((sum, n, i) =>
      sum + Math.abs(n - previous[i]!) - Number(previous.includes(n)), 0)
    if (cost < best) {
      best = cost
      selected = notes
    }
  }
  return { notes: selected, fallback: !options.length }
}

export type StabDecision = Readonly<{
  tick: number
  shape: Shape
  notes: readonly number[]
  lowestDegree: string
  suppressed: boolean
  fallback: boolean
}>

export function chordPattern(idea: ChordIdea, start: number, previous: readonly number[] = [60, 64, 67],
  space = false, preference: Preference = { treatment: 'sevenths', colours: [] }) {
  const events: Event[] = []
  const stabs: StabDecision[] = []
  const sounding = idea.filter(stab => !space || stab.step < 51)
  const span = (step: number) => Math.floor((start + step * STEP) / context.duration)
  for (const [i, stab] of sounding.entries()) {
    const tick = stab.step * STEP
    const chord = harmonyAt(start + tick)
    const current = span(stab.step)
    const reply = i > 0 && span(sounding[i - 1]!.step) === current &&
      (i === sounding.length - 1 || span(sounding[i + 1]!.step) !== current)
    const shape = preference.treatment === 'sevenths' ? (stab.colour ? 'seventh' : 'legacy7')
      : reply ? preference.colours[current % context.progression.length] ?? 'triad' : 'triad'
    const { notes, fallback } = lead(chord, shape, previous)
    previous = notes
    const degree = chord.tones.indexOf(notes[0]! % 12)
    stabs.push({ tick: start + tick, shape: fallback && preference.treatment !== 'sevenths' ? 'triad' : shape,
      notes, lowestDegree: ['root', 'third', 'fifth', 'seventh'][degree] ?? 'unknown',
      suppressed: stab.colour && preference.treatment !== 'sevenths', fallback })
    const velocity = stab.step < 8 || (stab.step >= 38 && stab.step <= 42) ? .65 : .49
    for (const midi of notes) events.push({ kind: 'note', tick, midi, duration: stab.duration * STEP, velocity })
  }
  const pattern: Pattern = { length: 4 * BAR, events }
  return { pattern, last: previous, stabs, fallbacks: stabs.filter(s => s.fallback).length,
    omitted: sounding.length !== idea.length }
}
