import { Composition } from '../patterns/composition'
import { deepGroove, generatedPreset } from '../../presets/deepGroove'
import { expect, test, vi } from 'vitest'
import { BAR, STEP } from '../core/musicalTime'
import { occurrences, type Occurrence } from '../core/pattern'
import { groove, reference } from '../../presets/percussionGroove'
import { Scheduler, toTransportTicks, type Clock } from './scheduler'

// Synthetic clock in domain ticks with a 1 ms tick for straightforward lead-time checks.
class FakeClock implements Clock {
  jobs = new Map<number, { tick: number; callback: (time: number) => void; period?: number }>()
  id = 0
  current = 0
  now() { return this.current / 1000 }
  ticksAt(time: number) { return Math.round(time * 1000) }
  once(tick: number, callback: (time: number) => void) {
    this.jobs.set(++this.id, { tick, callback })
    return this.id
  }
  repeat(tick: number, period: number, callback: (time: number) => void) {
    this.jobs.set(++this.id, { tick, callback, period })
    return this.id
  }
  clear(id: number) { this.jobs.delete(id) }
  bar(start: number) {
    const events = [...this.jobs].sort(([, a], [, b]) => a.tick - b.tick)
    for (const [id, job] of events) {
      if (job.tick >= start + BAR || !this.jobs.has(id)) continue
      const at = job.tick
      if (job.period) job.tick += job.period
      else this.jobs.delete(id)
      this.current = at - 50
      job.callback(at / 1000)
    }
  }
}

test('converts domain ticks with the actual transport resolution', () => {
  expect(toTransportTicks(STEP, 192)).toBe(48)
  expect(toTransportTicks(BAR, 480)).toBe(1920)
  expect(() => toTransportTicks(1, 32)).toThrow()
})

for (const mode of ['recurring', 'windows'] as const) {
  test(mode + ' matches the score for 1,000 bars and rejects stale callbacks', () => {
    const clock = new FakeClock()
    const fired: string[] = []
    const scheduler = new Scheduler(clock, reference, (event, time) => fired.push([event.tick, event.part.id, time].join('/')))
    scheduler.start(mode)
    const stale = [...clock.jobs.values()]
    for (let n = 0; n < 1000; n++) {
      const start = n * BAR
      clock.bar(start)
      scheduler.advance(start + BAR, .2)
      const expected = occurrences(groove, start, start + BAR).map(e => [e.tick, e.part.id, e.tick/1000].join('/'))
      expect(fired.splice(0)).toEqual(expected)
      expect(clock.jobs.size).toBeLessThanOrEqual(33)
    }
    expect(scheduler.snapshot()).toMatchObject({
      expected: 10500, observed: 10500, missed: 0, late: 0, duplicates: 0, sampleCount: 1024,
      refills: mode === 'windows' ? 999 : 0,
      trial: { expected: 672, observed: 672, completedBars: 64, refills: mode === 'windows' ? 64 : 0 },
    })
    scheduler.dispose()
    for (const job of stale) job.callback(0)
    expect(fired).toEqual([])
    expect(clock.jobs.size).toBe(0)
  })
}

test('late refill skips expired material and resumes at the next safe occurrence', () => {
  const clock = new FakeClock()
  const play = vi.fn()
  const scheduler = new Scheduler(clock, reference, play)
  scheduler.start('windows')
  const refill = [...clock.jobs.values()].find(job => job.period)
  clock.current = 5 * BAR + STEP
  for (let i = 1; i <= 5; i++) refill?.callback(i * BAR / 1000)
  scheduler.advance(clock.current, 0)
  expect(scheduler.snapshot()).toMatchObject({ lateRefills: 5, missed: 52, through: 7 * BAR })
  expect([...clock.jobs.values()].filter(job => !job.period).every(job => job.tick > clock.current)).toBe(true)
  expect(play).not.toHaveBeenCalled()
  clock.bar(5 * BAR)
  expect(play).toHaveBeenCalled()
})

for (const mode of ['recurring', 'windows'] as const) {
  test(mode + ' schedules each pitched occurrence through two complete phrase seams', () => {
    const clock = new FakeClock()
    const played: Occurrence[] = []
    const scheduler = new Scheduler(clock, deepGroove, event => played.push(event), 36 * BAR)
    scheduler.start(mode)
    if (mode === 'windows') expect(scheduler.snapshot().through).toBe(2 * BAR)
    for (let n = 0; n < 36; n++) {
      clock.bar(n * BAR)
      scheduler.advance((n + 1) * BAR, .1, .4)
    }
    expect(played).toEqual(occurrences(deepGroove.parts, 0, 36 * BAR))
    expect(scheduler.snapshot().trial).toMatchObject({
      expected: 526, observed: 526, missed: 0, duplicates: 0, mixPeak: .4, peak: .1,
    })
    expect(scheduler.snapshot().maximum).toBeLessThanOrEqual(mode === 'windows' ? 60 : 263)
    scheduler.dispose()
    expect(clock.jobs.size).toBe(0)
  })
}

test('window scheduling consumes the same revisions as completed-bar diagnostics', () => {
  const preset = generatedPreset(197)
  const score = new Composition(preset, preset.initial)
  const clock = new FakeClock()
  const played: Occurrence[] = []
  const scheduler = new Scheduler(clock, preset, event => played.push(event), undefined, score)
  expect(() => scheduler.start('recurring')).toThrow()
  scheduler.start('windows')
  for (let bar = 0; bar < 256; bar++) {
    if (bar === 12) score.command('Vary')
    const tick = bar * BAR
    const expected = score.range(tick, tick + BAR)
    clock.bar(tick)
    expect(played.splice(0)).toEqual(expected)
    scheduler.advance(tick + BAR, .2)
  }
  const snapshot = scheduler.snapshot()
  expect(snapshot).toMatchObject({ missed: 0, duplicates: 0, late: 0, completedBars: 256, refills: 255 })
  expect(snapshot.completedUnique).toBe(snapshot.expected)
  expect(snapshot.maximum).toBeLessThan(60)
  scheduler.dispose()
  expect(clock.jobs.size).toBe(0)
})
