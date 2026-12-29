import type { ArpeggioRhythm } from './independentArpeggio'
import type { VoicingTreatment } from './chords'
import type { Phrasing } from './phrasing'
import { BAR, STEP } from '../core/musicalTime'
import type { Event, Pattern } from '../core/pattern'
import type { Action, Bass } from './bass'
import { Random, stream } from './random'

export type DrumId = 'Hat' | 'Backbeat'
export type Voice = DrumId | 'Bass'
export type GrooveOptions = Readonly<{
  drums: 'fixed' | 'weighted' | 'euclidean'
  cycles: 'matched' | 'independent' | 'extended'
  fills: 'independent' | 'isolated' | 'paired'
  arpRhythm: ArpeggioRhythm
  arp: 'response' | 'independent'
  voice: 'chord' | 'pluck'
  voicing: VoicingTreatment
  harmony: 'authored' | 'chords' | 'full'
  phrasing: Phrasing
}>
export const defaults: GrooveOptions = { drums: 'weighted', cycles: 'independent', fills: 'independent', phrasing: 'moderate', harmony: 'authored', voicing: 'mixed', arp: 'response', voice: 'chord', arpRhythm: 'current' }
export type Drum = Readonly<{
  id: DrumId
  source: Pattern
  pattern: Pattern
  returnTo?: Pattern
  held: boolean
  revision: number
  random: number
  changed: number
  change: 'Generate' | 'Persist' | 'Rhythm' | 'Fill' | 'Return'
  reason: string
}>

const hit = (step: number, velocity: number): Event => ({ kind: 'hit', tick: step * STEP, velocity })
function pattern(bars: number, events: Event[]): Pattern {
  return { length: bars * BAR, events: events.sort((a, b) => a.tick - b.tick) }
}

// Compare placements at equal density. A slot is the space around one offbeat.
// Euclidean distributes three pulses over eight slots, then rotates the result.
export function ghostSlots(random: Random, euclidean: boolean) {
  if (euclidean) {
    const rotation = random.pick([0, 1, 2, 3, 4, 5, 6, 7])
    return Array.from({ length: 8 }, (_, i) => i).filter(i => ((i + rotation) * 3) % 8 < 3)
  }
  const pool = [0, 1, 1, 2, 3, 3, 4, 5, 5, 6, 7, 7, 7]
  const result: number[] = []
  while (result.length < 3) result.push(random.pick(pool.filter(i => !result.includes(i))))
  return result
}

function hats(r: Random, options: GrooveOptions) {
  const ghosts = ghostSlots(r, options.drums === 'euclidean')
  const events: Event[] = []
  // A ghost always follows a main hat, leaving two empty steps before the next offbeat.
  const rest = r.pick([-1, -1, -1, 4, 6])
  for (let i = 0; i < 8; i++) {
    if (i !== rest || ghosts.includes(i)) {
      events.push(hit(i * 4 + 2, r.pick(i % 2 ? [.74, .81, .86] : [.52, .6, .67])))
    }
    if (ghosts.includes(i)) events.push(hit(i * 4 + 3, r.pick([.22, .28, .33])))
  }
  return pattern(2, events)
}

function backbeat(r: Random, bars: number) {
  const events: Event[] = []
  for (let bar = 0; bar < bars; bar++) {
    events.push(hit(bar * 16 + 4, r.pick([.64, .69, .72])), hit(bar * 16 + 12, r.pick([.75, .81, .85])))
  }
  events.push(hit((bars - 1) * 16 + r.pick([7, 9, 10, 14]), r.pick([.25, .31, .36])))
  return pattern(bars, events)
}

export function initialDrum(seed: number, id: DrumId, options: GrooveOptions): Drum {
  const r = new Random(stream(seed, id))
  const source = id === 'Hat' ? hats(r, options) : backbeat(r, options.cycles === 'matched' ? 2 : 4)
  return {
    id, source, pattern: source, revision: 0, random: r.state, changed: 0, held: false,
    change: 'Generate', reason: id === 'Hat' ? 'Place three ghost hats' : 'Anchor beats two and four',
  }
}

function ending(base: Pattern, hat: boolean) {
  const end = base.length / STEP
  const events = base.events.filter(e => e.tick < (end - 8) * STEP || (!hat && e.tick === (end - 4) * STEP))
  if (hat) events.push(hit(end - 6, .69), hit(end - 5, .42), hit(end - 2, .83), hit(end - 1, .48))
  else events.push(hit(end - 7, .32), hit(end - 2, .4))
  return pattern(base.length / BAR, events)
}

export function evolveDrum(previous: Drum, tick: number, actions: readonly Action[],
  options: GrooveOptions, bassFill: boolean): Drum {
  const r = new Random(previous.random)
  const hat = previous.id === 'Hat'
  const age = (tick - previous.changed) / BAR
  const base = previous.returnTo ?? previous.pattern
  const vary = actions.includes('Vary')
  let held = previous.held
  for (const action of actions) if (action !== 'Vary') held = action === 'Hold'
  function update(next: Pattern, change: Drum['change'], reason: string, returnTo?: Pattern): Drum {
    const changed = next !== previous.pattern
    return { ...previous, held, pattern: next, random: r.state, change, reason, returnTo,
      revision: previous.revision + Number(changed), changed: changed ? tick : previous.changed }
  }
  if (!vary) {
    if (held) return update(previous.pattern, 'Persist', 'Held by listener', previous.returnTo)
    if (previous.returnTo) return update(base, 'Return', 'Resolve the fill')
    if (options.fills === 'isolated' && bassFill) return update(base, 'Persist', 'Leave space for bass')
    if (hat && options.fills === 'paired' && bassFill) {
      return update(ending(base, true), 'Fill', 'Answer the bass fill together', base)
    }
    const minimum = hat ? 4 : 8
    if (age < minimum || (age < 2 * minimum && r.pick([0, 1]) === 0)) {
      return update(base, 'Persist', 'Keep the pulse')
    }
    if ((options.fills === 'independent' || (options.fills === 'isolated' && hat)) &&
      r.pick([0, 1, 2, 3]) === 0) return update(ending(base, hat), 'Fill', 'Decorate the ending', base)
  }
  const candidate = hat ? hats(r, options) : backbeat(r, base.length / BAR)
  const before = base.events.filter(e => e.velocity < .5)
  const after = candidate.events.filter(e => e.velocity < .5)
  if (hat && options.drums === 'euclidean' && before.some((h, i) => after[i]?.tick !== h.tick)) {
    const anchors = base.events.filter(e => e.velocity >= .5)
    for (const ghost of after) {
      if (!anchors.some(e => e.tick === ghost.tick - STEP)) anchors.push(hit(ghost.tick / STEP - 1, .56))
    }
    return update(pattern(2, [...anchors, ...after]), 'Rhythm', 'Rotate the three ghost hats')
  }
  // Move one secondary stroke, retaining the rest of the groove.
  const removed = before.find(e => !after.some(h => h.tick === e.tick)) ?? before[0]
  const added = after.find(e => !before.some(h => h.tick === e.tick))
  if (!removed) throw Error('Missing secondary percussion')
  const replacement = added ?? hit(removed.tick / STEP, removed.velocity < .33 ? .39 : .24)
  const events = base.events.filter(e => e !== removed)
  if (hat && !events.some(e => e.tick === replacement.tick - STEP)) {
    events.push(hit(replacement.tick / STEP - 1, .56))
  }
  events.push(replacement)
  return update(pattern(base.length / BAR, events), 'Rhythm',
    added ? 'Move a ghost hit' : 'Change the ghost accent')
}

// The optional four-bar study opens with the original motif and leaves its
// last pickup out. The second pair carries the current bass-v1 answer.
export function bassPattern(bass: Bass, options: GrooveOptions): Pattern {
  if (options.cycles !== 'extended' || options.drums === 'fixed') return bass.pattern
  return { length: 4 * BAR, events: [
    ...bass.source.events.slice(0, -1),
    ...bass.pattern.events.map(e => ({ ...e, tick: e.tick + bass.source.length })),
  ] }
}
