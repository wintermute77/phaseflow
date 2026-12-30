import { arrange, arrangementView, type ArrangementPlan, type GainAutomation } from '../arrangement/study'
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
  private automation = { registered: 0, delivered: 0, completed: 0, late: 0, missed: 0, committedThrough: 0 }
  private delivered = new Set<GainAutomation>()
  private position = 0

  constructor(
    private clock: Clock,
    private preset: Preset,
    private play: (event: Occurrence, time: number) => void,
    trialEnd = TRIAL_END,
    private composition?: Composition,
    private arrangement?: { plan: ArrangementPlan; automate: (move: GainAutomation, time: number) => void },
  ) {
    if (arrangement && !composition) throw Error('Arrangement requires generated material')
    const prepared = composition && this.range.bind(this)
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

  private range(start: number, end: number) {
    const source = this.composition?.range(start, end) ?? occurrences(this.preset.parts, start, end)
    return this.arrangement ? arrange(this.arrangement.plan, source) : source
  }

  private scheduleGains(end: number) {
    const arrangement = this.arrangement
    if (!arrangement) return
    for (const move of arrangement.plan.ramps) {
      if (move.tick < this.cursor || move.tick >= end) continue
      const id = this.clock.once(move.tick, time => {
        if (this.disposed || !this.ids.delete(id)) return
        if (time <= this.clock.now()) {
          this.automation.late++
          throw Error('Missed arrangement fade. Restart playback.')
        }
        arrangement.automate(move, time)
        this.delivered.add(move)
        this.automation.delivered++
      })
      this.track(id, move.tick)
      this.automation.registered++
      this.automation.committedThrough = Math.max(this.automation.committedThrough, move.tick + move.duration)
    }
  }

  private fill(end: number) {
    this.composition?.prepare(end)
    this.scheduleGains(end)
    const events = this.range(this.cursor, end)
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
    this.position = tick
    if (this.arrangement) {
      for (const move of this.arrangement.plan.ramps) {
        if (move.tick >= tick) break
        if (!this.delivered.has(move)) {
          this.automation.missed++
          throw Error('Missing arrangement fade. Restart playback.')
        }
      }
      this.automation.completed = this.arrangement.plan.ramps.filter(move => move.tick + move.duration <= tick).length
    }
    this.composition?.release(tick)
  }

  snapshot(tick = this.position) {
    return {
      arrangement: this.arrangement && !this.disposed ? arrangementView(this.arrangement.plan, tick) : undefined,
      committedThrough: this.cursor, preparedThrough: this.composition?.preparedThrough,
      automation: this.arrangement && { ...this.automation },
      ...this.stats.snapshot(), registered: this.registered, active: this.ids.size,
      maximum: this.maximum, through: this.cursor, trial: this.trial.snapshot(),
    }
  }

  dispose() {
    this.disposed = true
    for (const id of this.ids.keys()) this.clock.clear(id)
    this.ids.clear()
    this.delivered.clear()
  }
}
