import { checkPosition } from './musicalTime'

export type Instrument = 'kick' | 'hat' | 'backbeat'
export type Event = { tick: number; velocity: number }
export type Pattern = { length: number; events: readonly Event[] }
export type Part = {
  id: string
  role: string
  instrument: Instrument
  pattern: Pattern
}
export type Occurrence = Event & { part: Part; index: number }

export function occurrences(parts: readonly Part[], start: number, end: number): Occurrence[] {
  checkPosition(start)
  checkPosition(end)
  if (end < start) throw new RangeError('Inverted range')
  const result: Occurrence[] = []
  for (const part of parts) {
    const { length, events } = part.pattern
    if (!Number.isSafeInteger(length) || length <= 0) throw new RangeError('Invalid pattern length')
    events.forEach(({ tick, velocity }, index) => {
      checkPosition(tick)
      if (tick >= length || !(velocity > 0 && velocity <= 1)) throw new RangeError('Invalid event')
      const first = tick + Math.ceil((start - tick) / length) * length
      for (let at = first; at < end; at += length) {
        result.push({ tick: at, velocity, part, index })
      }
    })
  }
  // Stable sort preserves Part and Event order for simultaneous hits.
  return result.sort((a, b) => a.tick - b.tick)
}
