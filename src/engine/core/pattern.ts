import { BAR, checkPosition } from './musicalTime'

export type Instrument = 'kick' | 'hat' | 'backbeat' | 'bass' | 'chords' | 'pluck'
type Timing = { readonly tick: number; readonly velocity: number }
export type Event = Timing & (
  | { readonly kind: 'hit' }
  | { readonly kind: 'note'; readonly midi: number; readonly duration: number }
)
export type Pattern = Readonly<{ length: number; events: readonly Event[] }>
export type Part = Readonly<{
  id: string
  role: string
  instrument: Instrument
  pattern: Pattern
  sourceLength?: number
}>
export type Preset = Readonly<{
  id: string
  name: string
  length: number
  parts: readonly Part[]
}>
export type PartInstanceId = `${string}:${number}`
export type Occurrence = Event & { instanceId?: PartInstanceId; part: Part; index: number; revision?: number }

function validate(part: Part) {
  const { length, events } = part.pattern
  if (!Number.isSafeInteger(length) || length <= 0) throw new RangeError('Invalid pattern length')
  const pitched = part.instrument === 'bass' || part.instrument === 'chords' || part.instrument === 'pluck'
  for (const event of events) {
    checkPosition(event.tick)
    if (event.tick >= length || !(event.velocity > 0 && event.velocity <= 1)) throw new RangeError('Invalid event')
    if (pitched !== (event.kind === 'note')) throw new RangeError('Incompatible instrument')
    if (event.kind === 'note') {
      if (!Number.isInteger(event.midi) || event.midi < 0 || event.midi > 127 ||
        !Number.isSafeInteger(event.duration) || event.duration <= 0) throw new RangeError('Invalid note')
    }
  }
}

export function definePreset(preset: Preset): Preset {
  checkPosition(preset.length)
  if (!preset.length || preset.length % BAR) throw new RangeError('Invalid phrase')
  const ids = new Set<string>()
  for (const part of preset.parts) {
    validate(part)
    if (!part.id || ids.has(part.id)) throw new RangeError('Invalid Part identity')
    ids.add(part.id)
    if (preset.length % part.pattern.length) throw new RangeError('Pattern does not tile phrase')
    if (part.instrument === 'bass') {
      const notes = [...part.pattern.events].sort((a, b) => a.tick - b.tick)
      notes.forEach((event, i) => {
        const next = notes[i + 1]?.tick ?? (notes[0]?.tick ?? 0) + part.pattern.length
        if (event.kind === 'note' && event.tick + event.duration > next) throw new RangeError('Bass overlap')
      })
    }
  }
  return preset
}

export function occurrences(parts: readonly Part[], start: number, end: number): Occurrence[] {
  checkPosition(start)
  checkPosition(end)
  if (end < start) throw new RangeError('Inverted range')
  const result: Occurrence[] = []
  for (const part of parts) {
    validate(part)
    const { length, events } = part.pattern
    events.forEach((event, index) => {
      const first = event.tick + Math.ceil((start - event.tick) / length) * length
      for (let at = first; at < end; at += length) result.push({ ...event, tick: at, part, index })
    })
  }
  return result.sort((a, b) => a.tick - b.tick)
}
