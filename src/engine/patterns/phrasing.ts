import { harmony } from '../core/harmony'
import { BAR, STEP } from '../core/musicalTime'
import type { Event, Pattern } from '../core/pattern'
import type { Voice } from './percussion'
import { Random, stream } from './random'

export const phraseVersion = 'phrasing-v1'
export type Phrasing = 'subtle' | 'moderate' | 'pronounced'
type Ending = 'Reinforce' | 'Anticipate' | 'Create space'
export type PhraseGesture = Readonly<{
  end: number
  kind: 'Persist' | 'Answer' | Ending
  strong: boolean
  parts: readonly Voice[]
  colour: number
}>
export type PhrasePlan = readonly PhraseGesture[]
export type PhraseDecision = PhraseGesture & {
  tick: number
  edits: Partial<Record<Voice, number[]>>
  skipped: Voice[]
  fallback: Voice[]
}

// A plan has no strength-dependent draws and commits no notes.
export function planPhrase(seed: number, index: number, previous?: PhraseGesture): PhrasePlan {
  const random = new Random(stream(seed, phraseVersion + '/' + index))
  const endings: Ending[] = ['Reinforce', 'Anticipate', 'Create space']
  let answers = 0
  return [65, 25, 65, 20].map((persist, i): PhraseGesture => {
    const roll = random.next() / 4294967296 * 100
    const strong = i === 3 && roll >= 40
    const end = (index * 16 + (i + 1) * 4) * BAR
    if (roll < persist || (i === 2 && answers === 2)) {
      return { end, strong, kind: 'Persist', parts: [], colour: harmony.tonic }
    }
    answers++
    const kind = strong
      ? random.pick(endings.filter(k => !previous?.strong || k !== previous.kind))
      : random.pick(['Answer', 'Reinforce'] as const)
    const parts: Voice[] = kind === 'Answer' ? [random.pick(['Bass', 'Hat'] as const)]
      : kind === 'Create space' ? ['Bass', 'Hat']
      : strong ? ['Bass', 'Hat', 'Backbeat'] : ['Bass', random.pick(['Hat', 'Backbeat'] as const)]
    return { end, kind, strong, parts, colour: random.pick([36, 38, 40, 43]) }
  })
}

export function gestureStart(g: PhraseGesture, pronounced: boolean) {
  return g.end - (g.strong ? BAR : BAR / 2) * (pronounced ? 2 : 1)
}

type Note = Extract<Event, { kind: 'note' }>
const note = (step: number, midi: number, duration: number, velocity: number): Note =>
  ({ kind: 'note', tick: step * STEP, midi, duration: duration * STEP, velocity })
const hit = (step: number, velocity: number): Event => ({ kind: 'hit', tick: step * STEP, velocity })

// Steps are relative to the last pair of bars, including in a four-bar Pattern.
function bassAnswer(base: Event[], g: PhraseGesture, pronounced: boolean): Event[] {
  const root = harmony.tonic
  const echo = g.colour === 40 ? 36 : 40
  const events = base.filter(e => e.tick < 24 * STEP)
  const space = g.kind === 'Create space'
  if (pronounced && g.strong) events.push(note(15, g.colour, 1, .68))
  if (pronounced || g.strong) {
    // Keep the opening of the response. Redirect its pickup towards the ending.
    const pickup = events.findIndex(e => e.tick >= 21 * STEP)
    const anchor = events[pickup - 1]
    if (anchor?.kind === 'note') {
      const step = Math.max(21, (anchor.tick + anchor.duration) / STEP + 1)
      events[pickup] = note(step, g.colour, 1, .71)
      if (pronounced && g.kind === 'Anticipate' && step === 21) events.push(note(23, g.colour, 1, .56))
    }
  }
  if (space) {
    events.push(note(25, root, pronounced ? 3 : 2, .86))
    if (!pronounced) events.push(note(29, g.colour, 1, .62))
  } else if (g.kind === 'Anticipate') {
    events.push(note(25, root, 1, .8), note(27, g.colour, 1, .65), note(30, echo, 1, .84))
  } else if (pronounced || g.strong) {
    events.push(note(26, root, 2, .82), note(29, g.colour, 1, .73), note(31, echo, 1, .61))
  } else {
    events.push(note(25, root, 2, .78), note(29, g.colour, 2, .74))
  }
  return events.sort((a, b) => a.tick - b.tick)
}

function drums(base: Event[], hat: boolean, g: PhraseGesture, pronounced: boolean) {
  let events = base.filter(e => e.tick < 24 * STEP)
  if (pronounced && g.strong) {
    // A short call in the preceding bar. Replace any existing subdivision there.
    const step = hat ? 15 : 14
    events = events.filter(e => e.tick !== step * STEP)
    events.push(hit(step, hat ? .53 : .46))
  }
  if (hat) {
    if (g.kind === 'Create space') {
      events.push(hit(26, .81))
      if (!pronounced) events.push(hit(29, .47))
    } else {
      const anticipate = g.kind === 'Anticipate'
      events.push(hit(26, .74), hit(anticipate ? 27 : 29, .48), hit(30, .87))
      if (pronounced || g.strong) events.push(hit(anticipate ? 29 : 27, .57))
      if (pronounced && g.strong) events.push(hit(31, .43))
    }
  } else {
    events.push(hit(28, .85), hit(g.kind === 'Anticipate' ? 27 : 30, .51))
    if (pronounced || g.strong) events.push(hit(25, .39))
    if (pronounced && g.strong) events.push(hit(31, .35))
  }
  return events.sort((a, b) => a.tick - b.tick)
}

function valid(events: Event[], part: Voice) {
  if (events.some((e, i) => e.tick < 0 || e.tick >= 2 * BAR || e.tick % STEP ||
    e.tick <= (events[i - 1]?.tick ?? -1) || !(e.velocity > 0 && e.velocity <= .9))) return false
  if (part === 'Backbeat') return events.length <= 9 &&
    [4, 12, 20, 28].every(s => events.some(e => e.tick === s * STEP))
  if (part === 'Hat') return events.length <= 15
  return events.length >= 6 && events.length <= 11 && events.every((e, i) => {
    const next = events[i + 1]
    // All variations retain the first root. Extended cycles return to the same root.
    const following = next ?? events[0]
    return e.kind === 'note' && following?.kind === 'note' && e.tick % (4 * STEP) !== 0 &&
      harmony.pitches.some(p => p === e.midi) && Math.abs(following.midi - e.midi) <= 12 &&
      e.duration >= STEP && e.duration <= 3 * STEP && e.duration % STEP === 0 &&
      e.tick + e.duration <= 2 * BAR &&
      e.tick + e.duration + STEP <= following.tick + (next ? 0 : 2 * BAR)
  })
}

// Every opportunity ends on a multiple of four bars. Only replace the last
// pair of the current Pattern, leaving its length and absolute phase intact.
export function realise(pattern: Pattern, part: Voice, gesture: PhraseGesture, pronounced: boolean) {
  const offset = pattern.length - 2 * BAR
  const base = pattern.events.filter(e => e.tick >= offset).map(e => ({ ...e, tick: e.tick - offset }))
  const events = part === 'Bass' ? bassAnswer(base, gesture, pronounced)
    : drums(base, part === 'Hat', gesture, pronounced)
  if (!valid(events, part)) return undefined
  return { length: pattern.length, events: [
    ...pattern.events.filter(e => e.tick < offset),
    ...events.map(e => ({ ...e, tick: e.tick + offset })),
  ] }
}
