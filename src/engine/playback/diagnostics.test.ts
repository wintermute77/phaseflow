import { expect, test } from 'vitest'
import { groove } from '../../presets/percussionGroove'
import { occurrences } from '../core/pattern'
import { BAR } from '../core/musicalTime'
import { Diagnostics } from './diagnostics'

test('duplicates cannot hide missing events and only completed bars are assessed', () => {
  const stats = new Diagnostics(groove)
  const hits = occurrences(groove, 0, BAR)
  for (const hit of hits.slice(1)) stats.record(hit, 50)
  const duplicate = hits[1]
  if (!duplicate) throw new Error('Missing fixture')
  expect(stats.record(duplicate, 0)).toBe(false)
  const next = occurrences(groove, BAR, BAR + 1)[0]
  if (!next) throw new Error('Missing next downbeat')
  stats.record(next, 50)
  stats.advance(BAR - 1, .125)
  expect(stats.snapshot()).toMatchObject({ expected: 0, missed: 0 })
  stats.advance(BAR, 0)
  expect(stats.snapshot()).toMatchObject({
    expected: 10, observed: 11, completedUnique: 9, missed: 1, duplicates: 1, late: 1, peak: .125,
  })
})

test('separates at-risk leads and non-positive leads from safe callbacks', () => {
  const stats = new Diagnostics(groove)
  occurrences(groove, 0, BAR).slice(0, 5).forEach((hit, i) => stats.record(hit, [-1, 0, 1, 9, 10][i] ?? 0))
  expect(stats.snapshot()).toMatchObject({ minMs: -1, medianMs: 1, atRisk: 2, late: 2 })
})
