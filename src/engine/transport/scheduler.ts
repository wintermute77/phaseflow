import type { Composition } from '../patterns/composition'
import { BAR, BEAT } from '../core/musicalTime'
import { occurrences, type Occurrence, type Preset } from '../core/pattern'
import { Diagnostics, TRIAL_END, TRIAL_START } from '../playback/diagnostics'

export type Mode = 'recurring' | 'windows'
type Callback = (time: number) => void
export interface Clock {
  once(tick: number, callback: Callback): number
  repeat(tick: number, interval: number, callback: Callback): number
  clear(id: number): void
  ticksAt(time: number): number
  now(): number
}

export function toTransportTicks(tick: number, ppq: number) {
  const converted = tick * ppq / BEAT
  if (!Number.isSafeInteger(converted)) throw new RangeError('Unsupported transport resolution')
  return converted
}

export class Scheduler {
  private ids = new Map<number, number>()
  private cursor = 0
  private disposed = false
  private maximum = 0
  private registered = 0
  private stats: Diagnostics
  private trial: Diagnostics

  constructor(
    private clock: Clock,
    private preset: Preset,
    private play: (event: Occurrence, time: number) => void,
    trialEnd = TRIAL_END,
    private composition?: Composition,
  ) {
    const prepared = composition?.range.bind(composition)
    this.stats = new Diagnostics(preset.parts, 0, Infinity, prepared)
    this.trial = new Diagnostics(preset.parts, TRIAL_START, trialEnd, prepared)
  }

  private track(id: number, tick = Infinity) {
    this.ids.set(id, tick)
    this.registered++
    this.maximum = Math.max(this.maximum, this.ids.size)
  }

  start(mode: Mode) {
    if (this.disposed || this.ids.size) return
    if (this.composition && mode !== 'windows') throw Error('Generated playback requires windows')
    if (mode === 'recurring') {
      for (const event of occurrences(this.preset.parts, 0, this.preset.length)) {
        this.track(this.clock.repeat(event.tick, this.preset.length, time => {
          if (this.disposed) return
          const cycle = Math.round((this.clock.ticksAt(time) - event.tick) / this.preset.length)
          this.fire({ ...event, tick: event.tick + cycle * this.preset.length }, time)
        }))
      }
    } else {
      this.fill(2 * BAR)
      this.track(this.clock.repeat(BAR, BAR, time => this.refill(time)))
    }
  }

  private fire(event: Occurrence, time: number) {
    const lead = (time - this.clock.now()) * 1000
    this.trial.record(event, lead)
    // Never bunch up hits whose deadlines have already passed.
    if (this.stats.record(event, lead) && lead > 0) this.play(event, time)
  }

  private fill(end: number) {
    this.composition?.prepare(end)
    const events = this.composition?.range(this.cursor, end) ?? occurrences(this.preset.parts, this.cursor, end)
    for (const event of events) {
      const id = this.clock.once(event.tick, time => {
        if (this.disposed || !this.ids.delete(id)) return
        this.fire(event, time)
      })
      this.track(id, event.tick)
    }
    this.cursor = end
  }

  private refill(time: number) {
    if (this.disposed) return
    const boundary = Math.round(this.clock.ticksAt(time))
    const now = this.clock.now()
    const current = Math.floor(this.clock.ticksAt(now))
    this.stats.refill(boundary, time <= now)
    this.trial.refill(boundary, time <= now)
    // A delayed callback may arrive after several windows have elapsed.
    if (current >= this.cursor) this.cursor = current + 1
    const end = boundary + 2 * BAR
    if (end <= this.cursor) return
    for (const [id, tick] of this.ids) {
      if (tick < boundary) {
        this.clock.clear(id)
        this.ids.delete(id)
      }
    }
    this.fill(end)
  }

  advance(tick: number, level: number, mix = 0) {
    this.stats.advance(tick, level, mix)
    this.trial.advance(tick, level, mix)
    this.composition?.release(tick)
  }

  snapshot() {
    return {
      ...this.stats.snapshot(), registered: this.registered, active: this.ids.size,
      maximum: this.maximum, through: this.cursor, trial: this.trial.snapshot(),
    }
  }

  dispose() {
    this.disposed = true
    for (const id of this.ids.keys()) this.clock.clear(id)
    this.ids.clear()
  }
}
