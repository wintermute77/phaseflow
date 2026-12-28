import { expect, test } from 'vitest'
import { BAR, BEAT, seconds, STEP } from '../engine/core/musicalTime'
import { definePreset, occurrences, type Event, type Instrument } from '../engine/core/pattern'
import { deepGroove } from './deepGroove'

const note: Event = { kind: 'note', tick: STEP, midi: 33, duration: STEP, velocity: .8 }
const preset = (events: Event[], instrument: Instrument = 'bass') =>
  definePreset({ id: 'test', name: 'Test', length: BAR, parts: [
    { id: 'A', role: 'Test', instrument, pattern: { length: BAR, events } },
  ] })

test('validates note pitch, duration, instrument, Part identity and monophonic wrap', () => {
  for (const midi of [-1, 33.5, NaN, 128]) expect(() => preset([{ ...note, midi }])).toThrow()
  for (const duration of [-1, 0, 1.5, Infinity]) expect(() => preset([{ ...note, duration }])).toThrow()
  expect(() => preset([note], 'hat')).toThrow()
  expect(() => preset([{ kind: 'hit', tick: 0, velocity: 1 }])).toThrow()
  expect(() => preset([note, note])).toThrow()
  expect(() => preset([note, { ...note, tick: BAR - STEP, duration: 2 * STEP + 1 }])).toThrow()
  expect(() => preset([note, { ...note, tick: BAR - STEP, duration: 2 * STEP }])).not.toThrow()
  expect(() => definePreset({ ...deepGroove, parts: [...deepGroove.parts, ...deepGroove.parts] })).toThrow()
})

test('converts duration using fixed run tempo', () => {
  expect(seconds(BEAT, 100)).toBe(.6)
  expect(seconds(STEP, 150)).toBe(.1)
  expect(seconds(3 * STEP, 124)).toBeCloseTo(45/124)
})

test('two phrases repeat exactly with stable note order, bass space and deliberate variations', () => {
  const { parts, length } = deepGroove
  expect(length).toBe(16 * BAR)
  const fragment = (start: number, end: number) => occurrences(parts, start, end)
    .map(({ part, tick, ...event }) => ({ ...event, id: part.id, tick: tick - start }))
  const phrase = fragment(0, length)
  expect(phrase).toHaveLength(263)
  expect(fragment(length, length * 2)).toEqual(phrase)
  expect(phrase.filter(e => e.id === 'Chords' && e.tick === 6 * STEP)
    .map(e => e.kind === 'note' && e.midi)).toEqual([60, 64, 71])
  const pair = (id: string, bar: number) => fragment((bar-1)*BAR, (bar+1)*BAR)
    .filter(e => e.id === id).map(({ index, ...e }) => e)
  expect(pair('Kick', 1)).toEqual(pair('Kick', 15))
  expect(pair('Hat', 1)).not.toEqual(pair('Hat', 15))
  expect(pair('Bass', 1)).not.toEqual(pair('Bass', 5))
  expect(pair('Bass', 1)).toEqual(pair('Bass', 9))
  expect(pair('Chords', 3)).not.toEqual(pair('Chords', 11))
  const bass = fragment(0, 2 * length).filter(e => e.id === 'Bass')
  for (let start = 0; start < length; start += 2 * BAR) {
    const steps = bass.filter(e => e.tick >= start && e.tick < start + 2 * BAR)
      .map(e => (e.tick - start) / STEP + 1)
    expect(steps).toEqual([3, 8, 11, 19, 24, 27, 30, 32])
  }
  bass.forEach((e,i) => {
    const next = bass[i + 1]
    if (e.kind === 'note' && next) expect(seconds(next.tick - e.tick - e.duration, 150)).toBeGreaterThan(.045)
  })
})
