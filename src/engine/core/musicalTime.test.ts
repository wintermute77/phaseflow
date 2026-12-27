import { expect, test } from 'vitest'
import { BAR, BEAT, STEP, position } from './musicalTime'

test('labels downbeats and wraps the two-bar preview independently of absolute time', () => {
  expect(position(0)).toEqual({ bar: 1, beat: 1, step: 0 })
  expect(position(BEAT)).toEqual({ bar: 1, beat: 2, step: 4 })
  expect(position(BAR - 1)).toEqual({ bar: 1, beat: 4, step: 15 })
  expect(position(BAR + STEP)).toEqual({ bar: 2, beat: 1, step: 17 })
  expect(position(16 * BAR)).toEqual({ bar: 17, beat: 1, step: 0 })
})

test.each([-1, .5, NaN, Infinity])('rejects position %s', tick => {
  expect(() => position(tick)).toThrow(RangeError)
})
