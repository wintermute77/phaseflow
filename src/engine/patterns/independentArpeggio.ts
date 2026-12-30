import { harmonyAt } from '../core/harmony'
import { BAR, BEAT, STEP } from '../core/musicalTime'
import type { Pattern } from '../core/pattern'
import type { Action } from './bass'
import { Random, stream } from './random'

export const independentVersion = 'independent-arpeggio-v1'
export const rhythmVersion = 'arp-rhythm-v1'
export type ArpeggioRhythm = 'current' | 'strict' | 'weighted'
const length = 2 * BAR
// Two short groups with a rest between them. The first pair is the signature.
const rhythms = [
  [2, 5, 10, 18, 21, 27], [3, 7, 13, 19, 23, 26],
  [1, 6, 9, 17, 22, 28], [6, 9, 14, 18, 21, 26],
]
const contours = {
  Arch: [0, 1, 2, 1, 0, 1],
  Valley: [2, 1, 0, 1, 2, 1],
  Rising: [0, 2, 1, 2, 3, 2],
  Falling: [3, 2, 1, 2, 0, 1],
}
type Idea = Readonly<{
  contour: keyof typeof contours
  steps: readonly number[]
  degrees: readonly number[]
}>
export type Independent = Readonly<{
  mode: 'independent'
  idea: Idea
  source: Idea
  held: boolean
  changed: number
  revision: number
  random: number
  thinning: number
  omit: number
  change: 'Generate' | 'Persist' | 'Return' | 'Rhythm' | 'Ending' | 'Density'
  reason: string
}>

export function initialIndependent(seed: number): Independent {
  const r = new Random(stream(seed, independentVersion))
  const contour = r.pick(['Arch', 'Valley', 'Rising', 'Falling'] as const)
  const rhythm = r.pick(rhythms)
  const count = r.pick([4, 5, 5, 6])
  const steps = count === 4 ? [rhythm[0]!, rhythm[1]!, rhythm[3]!, rhythm[4]!] : rhythm.slice(0, count)
  const idea = { contour, steps, degrees: contours[contour].slice(0, count) }
  return { mode: 'independent', idea, source: idea, held: false, changed: 0, revision: 0,
    random: r.state, thinning: stream(seed, independentVersion + '/space'), omit: 0,
    change: 'Generate', reason: 'Establish a two-bar motif' }
}

function vary(idea: Idea, r: Random): Pick<Independent, 'idea' | 'change' | 'reason'> {
  const steps = [...idea.steps]
  const degrees = [...idea.degrees]
  const last = steps.length - 1
  const change = r.pick(['Rhythm', 'Ending', 'Ending', 'Density'] as const)
  if (change === 'Rhythm') {
    // Move the third onset within a narrow pocket, always before the final beat clearance.
    const alternatives = [9, 10, 12, 13, 14, 17, 18, 19].filter(s =>
      s >= steps[1]! + 2 && s <= steps[3]! - 2 && s !== steps[2])
    if (alternatives.length) {
      steps[2] = r.pick(alternatives)
      return { idea: { ...idea, steps }, change, reason: 'Shift the third attack' }
    }
  }
  if (change === 'Density') {
    if (steps.length === 6 || (steps.length === 5 && r.pick([true, false]))) {
      steps.pop()
      degrees.pop()
    } else {
      steps.push(Math.min(steps.length === 4 ? 25 : 28, steps[last]! + r.pick([3, 5])))
      degrees.push(r.pick([0, 1, 2, 3].filter(d => Math.abs(d - degrees[last]!) === 1)))
    }
    return { idea: { ...idea, steps, degrees }, change, reason: 'Change the length of the ending' }
  }
  const i = r.pick([last - 1, last])
  degrees[i] = r.pick([0, 1, 2, 3].filter(d =>
    d !== degrees[i] && d !== degrees[i-1] && d !== degrees[i+1]))
  return { idea: { ...idea, degrees }, change: 'Ending', reason: 'Turn the closing interval' }
}

export function evolveIndependent(old: Independent, tick: number, actions: readonly Action[]): Independent {
  let held = old.held
  for (const action of actions) if (action !== 'Vary') held = action === 'Hold'
  const r = new Random(old.random)
  const age = (tick - old.changed) / BAR
  const manual = actions.includes('Vary')
  const space = new Random(old.thinning)
  // A one-in-three draw after an unthinned cycle gives one in four overall.
  const thin = !held && !manual && !old.omit && space.pick([true, false, false])
  const omit = thin ? Math.min(old.idea.steps.length - 3, space.pick([1, 1, 2])) : 0
  const next = { ...old, held, omit, thinning: space.state }
  if (!manual && (held || age < 16 || (age < 32 && r.pick([true, true, true, false]))))
    return { ...next, random: r.state, change: 'Persist', reason: held ? 'Hold the motif' : 'Repeat the motif' }

  const different = old.idea.steps.length !== old.source.steps.length || old.idea.steps.some((s, i) =>
    s !== old.source.steps[i] || old.idea.degrees[i] !== old.source.degrees[i])
  const recall = !manual && different && r.pick([true, false, false])
  const edit = recall ? { idea: old.source, change: 'Return' as const, reason: 'Recall the opening motif' }
    : vary(old.idea, r)
  return { ...next, ...edit, omit: 0, changed: tick, revision: old.revision + 1, random: r.state }
}

// Round forward on the zero-based sixteenth grid. Even clearance boundaries
// and the motif's two-step minimum spacing preserve the same notes in order.
export function rhythmicIdea(idea: Idea, rhythm: ArpeggioRhythm): Idea {
  if (rhythm === 'current') return idea
  return { ...idea, steps: idea.steps.map(s => s + s % 2) }
}

export type Ornament = 'none' | 'pickup' | 'fallback'

export function realiseIndependent(state: Independent, rhythm: ArpeggioRhythm, seed: number,
  start: number, strong: boolean, previous?: Ornament): { pattern: Pattern; ornament: Ornament } {
  const idea = rhythmicIdea(state.idea, rhythm)
  const plain = independentPattern(idea, start, state.omit, strong)
  if (rhythm !== 'weighted' || state.held || state.omit || strong || previous === 'pickup')
    return { pattern: plain, ornament: 'none' }

  // Independent per-cycle draws keep ornamentation out of mutation and thinning.
  // Account for the refractory cycle to reach about one in three eligible repeats.
  const r = new Random(stream(seed, rhythmVersion + '/' + start / length))
  if (r.next() / 4294967296 >= .44) return { pattern: plain, ornament: 'none' }

  const steps = idea.steps
  const last = steps.at(-1)!
  // Keep a beat landing where possible. Otherwise choose the nearer beat,
  // favouring a second-bar pickup in a tie. Leave the opening pair untouched.
  const landing = [20, 24, 28, 16].filter(s => s - 1 >= steps.at(-3)! + 2)
    .sort((a, b) => Math.abs(a - last) - Math.abs(b - last))[0]
  if (landing === undefined) return { pattern: plain, ornament: 'fallback' }
  const decorated = { ...idea, steps: [...steps.slice(0, -2), landing - 1, landing] }
  return { pattern: independentPattern(decorated, start), ornament: 'pickup' }
}

// The lowest four triad pitches above middle C span one octave in every harmony.
export function independentPattern(idea: Idea, start: number, omit = 0, strong = false): Pattern {
  const tones = harmonyAt(start).tones.slice(0, 3).sort((a, b) => a - b)
  tones.push(tones[0]! + 12)
  const steps = idea.steps.slice(0, idea.steps.length - omit)
  // Allow the sixteenth note and its first dotted-eighth echo to finish.
  const lastAttack = length - (strong ? BEAT : 0) - 4 * STEP
  return { length, events: steps.filter(s => s * STEP <= lastAttack).map((s, i) => ({
    kind: 'note', tick: s * STEP, midi: 60 + tones[idea.degrees[i]!]!,
    duration: STEP, velocity: [.74, .58, .52, .66, .55, .47][i]!,
  })) }
}
