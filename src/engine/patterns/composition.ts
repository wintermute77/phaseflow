import {
  evolveIndependent, independentPattern, realiseIndependent, rhythmicIdea, type Independent, type Ornament,
} from './independentArpeggio'
import { evolveArpeggio, motifPattern, respond, type Arpeggio, type Reply } from './arpeggio'
import { adaptBass, harmonyAt } from '../core/harmony'
import { chordLabel, chordPattern, evolveChords, type Chords } from './chords'
import { BAR, STEP } from '../core/musicalTime'
import { occurrences, type Occurrence, type Pattern, type Preset } from '../core/pattern'
import { evolve, type Action, type Bass } from './bass'
import { bassPattern, defaults, evolveDrum, type Drum, type GrooveOptions, type Voice } from './percussion'
import { gestureStart, planPhrase, realise, type PhraseDecision, type PhrasePlan } from './phrasing'

export type GeneratedPreset = Preset & {
  arpeggio?: Arpeggio | Independent
  chords?: Chords
  initial?: Bass
  percussion?: { seed: number; options: GrooveOptions; hat: Drum; backbeat: Drum }
}
export type GeneratedPart = Voice | 'Chords' | 'Arpeggio'
export function generatedPart(id: string): GeneratedPart | undefined {
  return id === 'Bass' || id === 'Hat' || id === 'Backbeat' || id === 'Chords' || id === 'Arpeggio' ? id : undefined
}
type Command = Readonly<{ action: Action; tick: number; part: GeneratedPart }>
type Decision = Readonly<{
  part: GeneratedPart; tick: number; revision: number; change: Bass['change'] | Chords['change'] | Arpeggio['change']; reason: string
  actions: readonly Action[]; changedSteps: readonly number[]; drift: number
}>
type Track = Readonly<{
  pattern: Pattern; held: boolean; revision: number; changed: number; decision: Decision
}>
type Block = {
  start: number
  arpeggio?: Arpeggio | Independent
  chords?: Chords
  ornament?: Ornament
  reply?: Reply
  voicing?: ReturnType<typeof chordPattern>
  bass: Bass
  hat?: Drum
  backbeat?: Drum
  realised: Partial<Record<GeneratedPart, Pattern>>
  events: readonly Occurrence[]
  tracks: Partial<Record<GeneratedPart, Track>>
}

function edited(a: Pattern, b: Pattern) {
  const different = (x: Pattern, y: Pattern) => x.events.filter(e => !y.events.some(n =>
    n.tick === e.tick && n.velocity === e.velocity && (n.kind === 'hit' ||
      (e.kind === 'note' && e.midi === n.midi && e.duration === n.duration))))
  return [...new Set([...different(a, b), ...different(b, a)].map(e => e.tick / STEP))]
}

const blockLength = 2 * BAR

// The two-bar inspection blocks can cut through a longer Pattern.
// Only Parts starting a new repetition make decisions at a block boundary.
export class Composition {
  private cycles: Block[] = []
  private history: Decision[] = []
  private plan: PhrasePlan = []
  private phrases: PhraseDecision[] = []
  private pending: Command[] = []
  private through = 0

  constructor(private preset: GeneratedPreset, private initial: Bass) {}

  private boundary(pattern: Pattern) {
    return Math.ceil(this.through / pattern.length) * pattern.length
  }

  command(action: Action, part: GeneratedPart = 'Bass') {
    const track = this.cycles.at(-1)?.tracks[part]
    if (!track || this.pending.length >= 16 ||
      (action === 'Vary' && this.pending.some(c => c.part === part && c.action === action))) return
    const command = { action, part, tick: this.boundary(track.pattern) }
    this.pending = [...this.pending, command]
    return command
  }

  get preparedThrough() { return this.through }

  prepare(end: number) {
    if (!Number.isSafeInteger(end) || end < 0) throw new RangeError('Invalid score horizon')
    while (this.through < end) this.append()
  }

  private phraseEdits(start: number, tracks: Block['tracks']) {
    const realised: Block['realised'] = {}
    const drums = this.preset.percussion
    if (!drums || drums.options.phrasing === 'subtle' || drums.options.fills !== 'independent') return realised
    const end = start + blockLength
    if (start % (16 * BAR) === 0) {
      this.plan = planPhrase(drums.seed, start / (16 * BAR), this.plan.at(-1))
    }
    const gesture = this.plan.find(g => g.end === end)
    if (!gesture) return realised
    const pronounced = drums.options.phrasing === 'pronounced'
    const tick = gesture.kind === 'Persist' ? end - BAR : gestureStart(gesture, pronounced)
    const decision: PhraseDecision = { ...gesture, tick, edits: {}, skipped: [], fallback: [] }
    for (const part of gesture.parts) {
      const track = tracks[part]
      if (!track || track.held || track.decision.actions.includes('Vary')) {
        decision.skipped.push(part)
        continue
      }
      const pattern = realise(track.pattern, part, gesture, pronounced)
      if (!pattern) {
        decision.fallback.push(part)
        continue
      }
      realised[part] = pattern
      decision.edits[part] = edited(track.pattern, pattern).sort((a, b) => a - b)
    }
    this.phrases.push(decision)
    return realised
  }

  private append() {
    const start = this.through
    const previous = this.cycles.at(-1)
    const drums = this.preset.percussion
    const options = drums?.options ?? { ...defaults, drums: 'fixed' as const }
    const tracks = { ...previous?.tracks }
    const actions = (id: GeneratedPart) => this.pending.filter(c => c.part === id && c.tick === start).map(c => c.action)
    function due(id: GeneratedPart) {
      const track = tracks[id]
      return !track || start % track.pattern.length === 0
    }
    const record = (part: GeneratedPart, state: Bass | Drum | Chords | Arpeggio | Independent, pattern: Pattern, source: Pattern) => {
      const old = tracks[part]
      const reason = state.change === 'Voicing' && 'preference' in state && state.preference.treatment !== 'sevenths'
        ? state.preference.treatment === 'triads' ? 'Colour change suppressed' : 'Reconsider reply colours'
        : state.reason
      const decision: Decision = {
        part, tick: start, actions: actions(part), revision: state.revision, change: state.change,
        reason, changedSteps: old ? edited(old.pattern, pattern) : [], drift: edited(source, pattern).length,
      }
      tracks[part] = { pattern, held: state.held, revision: state.revision, changed: state.changed, decision }
      this.history = [...this.history, decision]
    }

    let bass = previous?.bass ?? this.initial
    if (due('Bass')) {
      if (previous) bass = evolve(bass, start, actions('Bass'))
      record('Bass', bass, bassPattern(bass, options), bassPattern(this.initial, options))
    }
    const bassFill = !!bass.returnTo && (start + blockLength) % (tracks.Bass?.pattern.length ?? blockLength) === 0
    const advance = (initial: Drum, old?: Drum) => {
      if (!due(initial.id) && old) return old
      const state = old ? evolveDrum(old, start, actions(old.id), options, bassFill) : initial
      record(state.id, state, state.pattern, state.source)
      return state
    }
    const hat = drums && advance(drums.hat, previous?.hat)
    const backbeat = drums && advance(drums.backbeat, previous?.backbeat)
    const realised = this.phraseEdits(start, tracks)
    let chords = previous?.chords ?? this.preset.chords
    let voicing = previous?.voicing
    if (chords && tracks.Bass) {
      if (due('Chords')) {
        const commands = actions('Chords')
        if (previous) chords = evolveChords(chords, start, commands)
        // Compare ideas in the same reference harmony so a chord change never counts as drift.
        record('Chords', chords, chordPattern(chords.idea, 0).pattern, chordPattern(chords.source, 0).pattern)
        const space = !chords.held && !commands.includes('Vary') &&
          this.plan.some(g => g.end === start + 4 * BAR && g.kind === 'Create space')
        voicing = chordPattern(chords.idea, start, voicing?.last, space, chords.preference)
      }
      if (voicing) realised.Chords = voicing.pattern
      realised.Bass = adaptBass(realised.Bass ?? tracks.Bass.pattern, start)
    }
    let arpeggio = previous?.arpeggio ?? this.preset.arpeggio
    let ornament: Ornament | undefined
    let reply: Reply | undefined
    const ending = this.plan.find(g => g.strong && g.end === start + blockLength)
    if (arpeggio?.mode === 'independent') {
      if (previous) arpeggio = evolveIndependent(arpeggio, start, actions('Arpeggio'))
      if (!drums) throw Error('Independent motif requires generated groove settings')
      const rhythm = options.arpRhythm
      record('Arpeggio', arpeggio, independentPattern(rhythmicIdea(arpeggio.idea, rhythm), 0),
        independentPattern(rhythmicIdea(arpeggio.source, rhythm), 0))
      const result = realiseIndependent(arpeggio, rhythm, drums.seed, start, !!ending, previous?.ornament)
      realised.Arpeggio = result.pattern
      ornament = result.ornament
    } else if (arpeggio && voicing) {
      if (due('Arpeggio')) {
        if (previous) arpeggio = evolveArpeggio(arpeggio, start, actions('Arpeggio'), previous.reply?.lastStart)
        record('Arpeggio', arpeggio, motifPattern(arpeggio.idea), motifPattern(arpeggio.source))
      }
      const deadline = ending && gestureStart(ending, options.phrasing === 'pronounced')
      reply = respond(arpeggio.idea, start, voicing.pattern, voicing.stabs, deadline, previous?.reply)
      realised.Arpeggio = reply.pattern
    }
    while (this.history.length + this.phrases.length > 100) {
      if ((this.phrases[0]?.tick ?? Infinity) < (this.history[0]?.tick ?? Infinity)) this.phrases.shift()
      else this.history.shift()
    }
    const trackFor = (id: string) => {
      const part = generatedPart(id)
      return part && tracks[part]
    }
    const parts = this.preset.parts.map(p => {
      const track = trackFor(p.id)
      return track ? { ...p, pattern: realised[track.decision.part] ?? track.pattern } : p
    })
    this.through += blockLength
    const events = occurrences(parts, start, this.through).map(e => {
      const track = trackFor(e.part.id)
      return track ? { ...e, revision: track.revision } : e
    })
    this.cycles.push({ start, bass, hat, backbeat, chords, voicing, arpeggio, ornament, reply, events, tracks, realised })
    this.pending = this.pending.filter(c => c.tick > start)
  }

  range(start: number, end: number) {
    if (end > this.through || start < (this.cycles[0]?.start ?? 0)) throw Error('Score outside prepared range')
    return this.cycles.flatMap(c => c.events.filter(e => e.tick >= start && e.tick < end))
  }

  release(tick: number) {
    while (this.cycles[1] && this.cycles[1].start <= tick) this.cycles.shift()
  }

  snapshot(tick: number) {
    const current = [...this.cycles].reverse().find(c => c.start <= tick)
    if (!current?.tracks.Bass) return undefined
    const tracks = current.tracks
    const boundaries = Object.fromEntries(Object.entries(tracks).map(([id, track]) => [id, this.boundary(track.pattern)]))
    const motif = current.arpeggio
    const count = current.realised.Arpeggio?.events.length ?? 0
    return {
      arpeggio: motif?.mode === 'independent' ? {
        mode: motif.mode, idea: motif.idea, rhythm: this.preset.percussion?.options.arpRhythm,
        ornament: current.ornament,
        outcome: count < motif.idea.steps.length - motif.omit ? 'Phrase ending' : motif.omit ? 'Thinned' : 'Played',
        reason: count < motif.idea.steps.length - motif.omit ? 'Clear the final beat'
          : motif.omit ? 'Leave space in this repetition' : motif.reason,
      } : motif && current.reply && {
        mode: motif.mode, idea: motif.idea, outcome: current.reply.outcome, reason: current.reply.reason,
        stab: current.reply.stab,
      },
      harmony: current.voicing && current.chords && {
        treatment: current.chords.preference.treatment,
        stabs: current.voicing.stabs.filter(s => s.tick >= current.start && s.tick < current.start + blockLength),
        chord: chordLabel(harmonyAt(current.start), current.chords.preference.treatment), anchor: harmonyAt(current.start).bass,
        omitted: current.voicing.omitted, fallbacks: current.voicing.fallbacks,
      },
      start: current.start, tracks, realised: current.realised, phrases: [...this.phrases], boundaries, pending: [...this.pending],
      history: this.history.filter(d => d.tick <= tick),
      upcoming: this.history.filter(d => d.tick > tick),
      retained: this.cycles.length,
    }
  }
}
export type CompositionView = NonNullable<ReturnType<Composition['snapshot']>>
