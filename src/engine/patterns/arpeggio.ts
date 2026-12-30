import { harmonyAt } from '../core/harmony'
import { BAR, STEP } from '../core/musicalTime'
import type { Event, Pattern } from '../core/pattern'
import type { Action } from './bass'
import type { StabDecision } from './chords'
import { Random, stream } from './random'

export const arpeggioVersion = 'arpeggio-v1'
const cycle = 8 * BAR
const span = 2 * BAR
type Contour = 'Ascending' | 'Descending' | 'Arch' | 'Valley'
type Idea = Readonly<{
  contour: Contour
  gaps: readonly number[]
  spans: readonly number[]
  duration: number
  offset: number
  wideEnding: boolean
}>
type Change = 'Ending' | 'Rhythm' | 'Contour' | 'Length' | 'Placement' | 'Density'
export type Arpeggio = Readonly<{
  mode: 'response'
  idea: Idea
  source: Idea
  held: boolean
  changed: number
  revision: number
  random: number
  change: Change | 'Generate' | 'Persist' | 'Return'
  reason: string
}>

function gap(r: Random) {
  const roll = r.next() / 4294967296
  return roll < .45 ? 2 : roll < .8 ? 3 : 4
}
const rising = (c: Contour) => c === 'Ascending' || c === 'Arch'
const contours: Contour[] = ['Ascending', 'Descending', 'Arch', 'Valley']

export function initialArpeggio(seed: number): Arpeggio {
  const r = new Random(stream(seed, arpeggioVersion))
  const size = r.next() / 4294967296
  const count = size < .25 ? 2 : size < .8 ? 3 : 4
  const roll = r.next() / 4294967296
  const contour = count === 2 ? (roll < .5 ? 'Ascending' : 'Descending')
    : roll < .3 ? 'Ascending' : roll < .6 ? 'Descending' : roll < .85 ? 'Arch' : 'Valley'
  // The second and fourth spans typically leave more space after a stab.
  const spans = r.pick([1,1,2,2,2]) === 1 ? [r.pick([0,1,1,2,3])] : r.pick([[1,3],[0,2],[1,3]])
  const idea: Idea = { contour, spans, gaps: Array.from({ length: count - 1 }, () => gap(r)),
    offset: r.pick([1,2,2,3,4]), duration: r.pick([1,1,2]), wideEnding: false }
  return { mode: 'response', idea, source: idea, held: false, changed: 0, revision: 0, random: r.state,
    change: 'Generate', reason: 'Establish a melodic reply' }
}

export function evolveArpeggio(old: Arpeggio, tick: number, commands: readonly Action[], lastStart = 0): Arpeggio {
  const r = new Random(old.random)
  let held = old.held
  for (const action of commands) if (action !== 'Vary') held = action === 'Hold'
  const update = (idea: Idea, change: Arpeggio['change'], reason: string): Arpeggio => ({
    ...old, idea, held, change, reason, random: r.state,
    changed: idea === old.idea ? old.changed : tick, revision: old.revision + Number(idea !== old.idea),
  })
  const age = (tick - old.changed) / BAR
  const vary = commands.includes('Vary')
  const { idea, source } = old
  if (!vary) {
    if (!held && age >= 16 && tick - lastStart >= 16 * BAR) {
      // At the next mutation opportunity, redirect a motif that repeatedly
      // found no space. Never backfill a missed response in the same cycle.
      if (!idea.spans.includes(1)) {
        return update({ ...idea, spans: idea.spans.length === 2 ? [1, 3] : [1] },
          'Placement', 'Try the longer gap after D minor')
      }
      return update({ ...idea, contour: rising(source.contour) === rising(idea.contour) ? idea.contour
        : rising(source.contour) ? 'Ascending' : 'Descending',
        gaps: [2, ...idea.gaps.slice(1)], duration: 1 },
        'Rhythm', 'Make room for a shorter opening interval')
    }
    if (held || age < 16 || (age < 32 && r.pick([true, false])))
      return update(idea, 'Persist', held ? 'Hold the motif' : 'Repeat the reply')
    if (idea !== source && r.pick([0,1,2,3,4]) === 0)
      return update(source, 'Return', 'Recall the opening motif')
  }
  const { gaps, contour, spans } = idea
  const choices: Change[] = vary ? [] : ['Ending', 'Length', 'Placement', 'Density']
  // Keep the opening direction or the original first interval of time.
  const alternatives = contours.filter(c => c !== contour &&
    (gaps.length > 1 || c === 'Ascending' || c === 'Descending') &&
    (gaps[0] === source.gaps[0] || rising(c) === rising(source.contour)))
  if (alternatives.length) choices.push('Contour')
  const indices = gaps.map((_,i) => i).filter(i => i !== 0 || rising(contour) === rising(source.contour))
  if (indices.length) choices.push('Rhythm')
  const change = r.pick(choices)
  switch (change) {
    case 'Contour': return update({ ...idea, contour: r.pick(alternatives) }, change, 'Redirect the reply')
    case 'Rhythm': {
      const index = r.pick(indices)
      const next = gaps.map((g,i) => i === index ? r.pick([2,3,4].filter(n => n !== g)) : g)
      return update({ ...idea, gaps: next }, change, 'Shift a melodic interval in time')
    }
    case 'Length': {
      const shorten = gaps.length === 3 || (gaps.length === 2 && r.pick([true, false]))
      const next = shorten ? gaps.slice(0, -1) : [...gaps, gap(r)]
      return update({ ...idea, gaps: next, contour: next.length === 1
        ? rising(contour) ? 'Ascending' : 'Descending' : contour }, change, shorten ? 'Shorten the motif' : 'Extend the motif')
    }
    case 'Placement': {
      const next = spans.length === 2 ? (spans[0] === 0 ? [1,3] : [0,2])
        : [r.pick([0,1,2,3].filter(i => i !== spans[0]))]
      return update({ ...idea, spans: next }, change, 'Answer a different chord')
    }
    case 'Density': {
      const next = spans.length === 2 ? [r.pick(spans)] : [spans[0]! % 2, spans[0]! % 2 + 2]
      return update({ ...idea, spans: next }, change, next.length === 1 ? 'Leave one reply' : 'Add a second reply')
    }
    case 'Ending': return update({ ...idea, wideEnding: !idea.wideEnding }, change, 'Change the closing leap')
  }
}

// Bounded search over chord tones in C4–E5. Retain contour before optimising
// the register and interval sizes. A seventh may appear only once, inside.
function pitches(idea: Idea, start: number, count: number, stab?: StabDecision, last?: number) {
  const chord = harmonyAt(start)
  const seventh = chord.tones[3]
  const colour = stab?.notes.some(n => n % 12 === seventh)
  const palette = Array.from({length: 17}, (_,i) => 60 + i).filter(n => chord.tones.includes(n % 12))
  let best = Infinity
  let result: number[] = []
  function visit(notes: number[], cost: number, used: boolean) {
    if (cost >= best) return
    const i = notes.length
    if (i === count) {
      best = cost
      result = notes
      return
    }
    const final = i === count - 1
    const turn = (idea.contour === 'Valley' || idea.contour === 'Arch') && i >= Math.ceil(count / 2) && i > 1
    for (const n of palette) {
      const extra = n % 12 === seventh
      if (extra && (!colour || used || i === 0 || final)) continue
      const delta = n - (notes[i-1] ?? last ?? 69)
      if (Math.abs(delta) > 12 || (i && (!delta || (delta > 0) !== (rising(idea.contour) !== turn)))) continue
      const distance = i ? Math.abs(Math.abs(delta) - (final && idea.wideEnding ? 7 : 3)) : Math.abs(delta) * .35
      visit([...notes,n], cost + distance + Math.abs(n - 69) * .08, used || extra)
    }
  }
  visit([], 0, false)
  return result
}

function figure(idea: Idea, notes: readonly number[], tick: number): Event[] {
  return notes.map((midi,i) => {
    if (i) tick += idea.gaps[i-1]! * STEP
    return { kind: 'note', tick, midi, velocity: [.8,.64,.6,.54][i]!, duration: idea.duration * STEP }
  })
}

// A neutral reference for revision comparisons only. Playback uses the actual gaps below.
export function motifPattern(idea: Idea): Pattern {
  return { length: cycle, events: idea.spans.flatMap(i =>
    figure(idea, pitches(idea, i * span, idea.gaps.length + 1), i * span + (10 + idea.offset) * STEP)) }
}

export type Reply = {
  pattern: Pattern
  outcome: 'Rest' | 'Omitted' | 'Shortened' | 'Played'
  reason: string
  stab?: number
  lastStart?: number
  lastPitch?: number
}

export function respond(idea: Idea, start: number, chords: Pattern, stabs: readonly StabDecision[],
  deadline: number | undefined, previous?: Reply): Reply {
  const end = start + span
  const empty = { pattern: { length: cycle, events: [] }, lastStart: previous?.lastStart, lastPitch: previous?.lastPitch }
  if (!idea.spans.includes((start % cycle) / span))
    return { ...empty, outcome: 'Rest', reason: 'No response planned' }
  const calls = stabs.filter(s => s.tick >= start && s.tick < end)
  const limit = Math.min(end - 4 * STEP, (deadline ?? Infinity) - 3 * STEP)
  const earliest = (previous?.lastStart ?? -Infinity) + span
  for (let count = idea.gaps.length + 1; count >= 2; count--) {
    const length = (idea.gaps.slice(0, count - 1).reduce((a,b) => a + b, 0) + idea.duration) * STEP
    let best = Infinity
    let selected: Reply | undefined
    for (const [i, stab] of calls.entries()) {
      const note = chords.events.find(e => e.tick === stab.tick % chords.length)
      if (note?.kind !== 'note') continue
      const until = Math.min(limit, (calls[i+1]?.tick ?? Infinity) - STEP)
      for (let offset = 1; offset <= 4; offset++) {
        const tick = stab.tick + note.duration + offset * STEP
        const trim = tick + length > until
        if (tick < earliest || tick + length - (idea.duration - 1) * STEP > until) continue
        const cost = (trim ? 4 : 0) + Math.abs(offset - idea.offset) - Math.min(6, (until - tick - length) / STEP) * .1
        if (cost >= best) continue
        const notes = pitches(idea, start, count, stab, previous?.lastPitch)
        if (!notes.length) continue
        best = cost
        const short = trim || count < idea.gaps.length + 1
        const events = figure(idea, notes, tick % cycle)
        const tail = events.at(-1)
        if (trim && tail?.kind === 'note') events[events.length - 1] = { ...tail, duration: STEP }
        selected = { pattern: { length: cycle, events },
          lastStart: tick, lastPitch: notes.at(-1), stab: stab.tick,
          outcome: short ? 'Shortened' : 'Played', reason: short ? 'Fit the available space' : 'Answer the chord' }
      }
    }
    if (selected) return selected
  }
  return { ...empty, outcome: 'Omitted', reason: deadline !== undefined ? 'Protect the Phrase ending'
    : earliest > start ? 'Keep two bars between replies' : 'No gap for two notes' }
}
