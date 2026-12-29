import { harmony } from '../core/harmony'
import { BAR, STEP } from '../core/musicalTime'
import type { Event } from '../core/pattern'
import { Random, stream } from './random'

export const version = 'bass-v1'
type Note = Extract<Event, { kind: 'note' }>
type Hook = Readonly<{ length: number; events: readonly Note[] }>
export type Action = 'Hold' | 'Release' | 'Vary'
export type Change = 'Generate' | 'Persist' | 'Rhythm' | 'Pitch' | 'Accent' | 'Fill' | 'Return'
export type Bass = Readonly<{
  source: Hook
  pattern: Hook
  returnTo?: Hook
  revision: number
  changed: number
  lastShape: number
  held: boolean
  random: number
  change: Change
  reason: string
  fallback: boolean
}>

const note = (step: number, midi: number, duration: number, velocity: number): Note =>
  ({ kind: 'note', tick: step * STEP, midi, duration: duration * STEP, velocity })

const cycle = 2 * BAR
const fallback: Hook = { length: cycle, events: [
  note(2, 33, 3, .89), note(7, 40, 1, .55), note(10, 33, 2, .78),
  note(18, 33, 3, .88), note(23, 31, 2, .58), note(26, 33, 2, .8), note(30, 36, 1, .59),
] }

export function validBass({ events, length }: Hook) {
  if (length !== cycle || events.length < 6 || events.length > 10) return false
  return events.every((n, i) => {
    const next = events[i + 1] ?? events[0]
    if (!next) return false
    const gap = next.tick - n.tick + (i === events.length - 1 ? length : 0)
    return n.tick >= 0 && n.tick < length && n.tick % STEP === 0 && n.tick % (4 * STEP) !== 0 &&
      n.duration % STEP === 0 && n.duration >= STEP && n.duration <= 3 * STEP &&
      n.tick + n.duration <= length && gap >= n.duration + STEP && gap <= 10 * STEP &&
      n.velocity > 0 && n.velocity <= 1 && harmony.pitches.some(p => p === n.midi) &&
      Math.abs(next.midi - n.midi) <= 12
  })
}

// Repeated entries give extra weight to the offbeats, root and fifth.
// The answering bar echoes the opening rhythm before its final pickup.
function propose(r: Random): Hook {
  const root = harmony.tonic
  const start = r.pick([1, 2, 2, 2, 3])
  const pickup = r.pick([5, 6, 7, 7])
  const anchor = r.pick([9, 10, 10, 11])
  const colour = r.pick([31, 36, 36, 40, 40, 43])
  const first = note(start, root, r.pick([2, 3, 3]), .9)
  const answer = r.pick([pickup, pickup, 7])
  return { length: cycle, events: [
    first,
    note(pickup, colour, r.pick([1, 1, 2]), .57),
    note(anchor, r.pick([root, root, root, 40]), r.pick([2, 3]), .8),
    { ...first, tick: first.tick + BAR, velocity: .86 },
    note(16 + answer, r.pick([colour, 31, 36, 38, 40]), 1, .61),
    note(16 + anchor, root, 2, .79),
    note(r.pick([29, 30, 31]), r.pick([31, 36, 40, 40, 43]), 1, .58),
  ] }
}

export function initialBass(seed: number): Bass {
  const r = new Random(stream(seed, 'Bass'))
  let source = fallback
  for (let i = 0; i < 12; i++) {
    const candidate = propose(r)
    if (validBass(candidate)) {
      source = candidate
      break
    }
  }
  return {
    source, pattern: source, revision: 0, changed: 0, lastShape: 0, held: false, random: r.state,
    change: 'Generate', reason: source === fallback ? 'Validation fallback' : 'Establish the hook',
    fallback: source === fallback,
  }
}

function sameShape(a: Hook, b: Hook) {
  return a.events.length === b.events.length && a.events.every((n, i) =>
    n.tick === b.events[i]?.tick && n.midi === b.events[i]?.midi)
}

export function differences(a: Hook, b: Hook) {
  const same = (n: Note, other: Hook) => other.events.some(e => e.tick === n.tick &&
    e.midi === n.midi && e.duration === n.duration && e.velocity === n.velocity)
  return [...new Set([...a.events.filter(n => !same(n, b)), ...b.events.filter(n => !same(n, a))]
    .map(n => n.tick / STEP))]
}

type Mutation = 'Rhythm' | 'Pitch' | 'Accent' | 'Fill'
function mutate(pattern: Hook, kind: Mutation, r: Random): Hook {
  const events = [...pattern.events]
  if (kind === 'Fill') {
    // Dovetail two short pickup notes into the next root.
    events.splice(6, 1, note(29, r.pick([36, 38, 40]), 1, .66), note(31, r.pick([40, 43, 45]), 1, .52))
  } else {
    const index = r.pick([1, 4, 4, 6])
    const old = events[index]
    if (!old) throw Error('Missing bass pickup')
    if (kind === 'Pitch') {
      const midi = r.pick(harmony.pitches.filter(p => p !== old.midi && Math.abs(p - old.midi) <= 7))
      events[index] = { ...old, midi }
    } else if (kind === 'Rhythm') {
      const positions = index === 6 ? [29, 30, 31] : index === 4 ? [21, 22, 23] : [5, 6, 7]
      events[index] = { ...old, tick: r.pick(positions.filter(s => s * STEP !== old.tick)) * STEP }
    } else {
      events[index] = { ...old, velocity: old.velocity < .65 ? .74 : .48 }
    }
  }
  return { ...pattern, events }
}

const reasons = {
  Rhythm: 'Shift a pickup', Pitch: 'Answer with a different pitch',
  Accent: 'Change the pickup accent', Fill: 'Lead into the next cycle',
}

export function evolve(previous: Bass, tick: number, actions: readonly Action[]): Bass {
  let held = previous.held
  for (const action of actions) {
    if (action !== 'Vary') held = action === 'Hold'
  }
  const r = new Random(previous.random)
  const age = (tick - previous.changed) / BAR
  const shapeAge = (tick - previous.lastShape) / BAR
  const base = previous.returnTo ?? previous.pattern
  const vary = actions.includes('Vary')
  const update = (pattern: Hook, change: Change, reason: string, returnTo?: Hook): Bass => ({
    ...previous, pattern, held, change, reason, random: r.state, returnTo,
    revision: previous.revision + Number(pattern !== previous.pattern),
    changed: pattern === previous.pattern ? previous.changed : tick,
    lastShape: sameShape(pattern, previous.pattern) ? previous.lastShape : tick,
  })
  if (!vary) {
    if (previous.returnTo && !held) return update(base, 'Return', 'Resolve the fill')
    if (held) return update(previous.pattern, 'Persist', 'Held by listener', previous.returnTo)
    if (shapeAge < 16 && (age < 4 || r.next() / 4294967296 > (shapeAge >= 8 ? .85 : .52))) {
      return update(base, 'Persist', 'Let the hook settle')
    }
    if (!sameShape(previous.source, base) &&
      (differences(previous.source, base).length >= 4 || r.pick([0, 1, 2, 3]) === 0)) {
      return update(previous.source, 'Return', 'Recall the original hook')
    }
  }
  const choices: Mutation[] = vary ? ['Pitch', 'Rhythm'] : ['Pitch', 'Pitch', 'Rhythm', 'Rhythm', 'Fill']
  if (!vary && shapeAge < 8 && previous.lastShape === previous.changed) choices.push('Accent')
  for (let attempt = 0; attempt < 12; attempt++) {
    const kind = r.pick(choices)
    const candidate = mutate(base, kind, r)
    if (validBass(candidate) && (kind === 'Fill' || differences(previous.source, candidate).length <= 4)) {
      return update(candidate, kind, (vary ? 'Vary · ' : '') + reasons[kind], kind === 'Fill' ? base : undefined)
    }
  }
  // A safe pitch substitution at the final pickup always leaves a release gap.
  const events = base.events.map((n, i) => i === 6 ? { ...n, midi: n.midi === 40 ? 36 : 40 } : n)
  return { ...update({ ...base, events }, 'Pitch', 'Variation fallback'), fallback: true }
}
