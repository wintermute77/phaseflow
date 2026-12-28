import { expect, test } from 'vitest'
import { BAR, BEAT, STEP } from './musicalTime'
import { occurrences, type Part } from './pattern'
import { groove } from '../../presets/percussionGroove'

test('adjacent windows contain each boundary once, including partial and empty ranges', () => {
  const end = 8 * BAR
  const whole = occurrences(groove, 0, end)
  expect(whole).toHaveLength(84)
  const split = [0, STEP, BEAT, BAR, 2 * BAR, 2 * BAR, 7 * BAR + 1]
  expect(split.flatMap((at, i) => occurrences(groove, at, split[i+1] ?? end))).toEqual(whole)
  expect(occurrences(groove, BAR, BAR)).toEqual([])
  expect(occurrences(groove, 2 * BAR - STEP, 2 * BAR)[0]?.velocity).toBe(.32)
  expect(occurrences(groove, 2 * BAR, 2 * BAR + 1)[0]?.part.id).toBe('Kick')
})

test('preserves simultaneous Part and Event order', () => {
  const part: Part = { id: 'A', instrument: 'hat', role: 'Test', pattern: {
    length: BAR, events: [{ kind: 'hit', tick: 0, velocity: 1 }, { kind: 'hit', tick: 0, velocity: .5 }],
  } }
  expect(occurrences([part, ...groove], 0, 1).map(e => [e.part.id, e.index]))
    .toEqual([['A', 0], ['A', 1], ['Kick', 0]])
})

test.each([[0, 0, 1], [-1, 0, 1], [1.5, 0, 1], [24, 24, 1], [24, -1, 1],
  [24, 0, NaN], [24, 0, 1.1], [24, 0, 0]])('rejects invalid pattern %s %s %s', (length, tick, velocity) => {
  const part: Part = { id: 'test', role: 'test', instrument: 'hat', pattern: {
    length, events: [{kind: 'hit', tick, velocity}],
  } }
  expect(() => occurrences([part], 0, BAR)).toThrow(RangeError)
})

test('rejects inverted ranges', () => {
  expect(() => occurrences(groove, BAR, 0)).toThrow(RangeError)
})
