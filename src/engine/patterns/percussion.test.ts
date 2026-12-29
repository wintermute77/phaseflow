import { expect, test } from 'vitest'
import { generatedPreset } from '../../presets/deepGroove'
import { BAR, STEP } from '../core/musicalTime'
import { Composition } from './composition'
import { defaults, type GrooveOptions } from './percussion'

function score(seed: number, options: Partial<GrooveOptions> = {}) {
  const preset = generatedPreset(seed, { ...defaults, phrasing: 'subtle', ...options })
  return new Composition(preset, preset.initial)
}

test('percussion and fill settings leave the accepted bass and kick alone', () => {
  function foundation(options: Partial<GrooveOptions>) {
    const source = score(77, options)
    source.prepare(64 * BAR)
    return source.range(0, 64 * BAR).filter(e => ['Kick', 'Bass', 'Chords'].includes(e.part.id))
  }
  const reference = foundation({ drums: 'fixed' })
  for (const drums of ['weighted', 'euclidean'] as const) {
    for (const fills of ['independent', 'paired', 'isolated'] as const) {
      expect(foundation({ drums, fills })).toEqual(reference)
    }
  }
})

test('seed 77 isolates or pairs the fill, then restores the underlying Pattern', () => {
  for (const fills of ['isolated', 'paired'] as const) {
    const source = score(77, { fills })
    source.prepare(8 * BAR)
    const opening = source.snapshot(0)?.tracks.Hat
    const tracks = source.snapshot(4 * BAR)?.tracks
    expect(tracks?.Bass?.decision.change).toBe('Fill')
    expect(tracks?.Hat?.decision.change).toBe(fills === 'paired' ? 'Fill' : 'Persist')
    if (fills === 'paired') expect(source.snapshot(6 * BAR)?.tracks.Hat?.pattern).toEqual(opening?.pattern)
  }
})

test('effective commands respect individual cycles and preserve ordering', () => {
  const source = score(6)
  source.prepare(2 * BAR)
  expect(source.command('Hold', 'Backbeat')?.tick).toBe(4 * BAR)
  expect(source.command('Vary', 'Hat')?.tick).toBe(2 * BAR)
  expect(source.command('Vary', 'Backbeat')?.tick).toBe(4 * BAR)
  expect(source.command('Vary', 'Hat')).toBeUndefined()
  source.prepare(4 * BAR)
  const early = source.snapshot(2 * BAR)
  expect(early?.tracks.Hat?.revision).toBe(1)
  expect(early?.tracks.Backbeat?.held).toBe(false)
  source.prepare(10 * BAR)
  const next = source.snapshot(4 * BAR)?.tracks.Backbeat
  expect(next?.held).toBe(true)
  expect(next?.decision.actions).toEqual(['Hold', 'Vary'])
  expect(source.snapshot(8 * BAR)?.tracks.Backbeat?.pattern).toEqual(next?.pattern)
})

test('cycle studies tile independent patterns and survive different request subdivisions', () => {
  for (const cycles of ['matched', 'independent', 'extended'] as const) {
    const preset = generatedPreset(124, { ...defaults, cycles })
    expect(preset.parts.map(p => (p.sourceLength ?? p.pattern.length) / BAR)).toEqual(
      cycles === 'extended' ? [1, 2, 4, 4, 8] : [1, 2, cycles === 'matched' ? 2 : 4, 2, 4])
    const a = score(124, { cycles }), b = score(124, { cycles })
    const end = 64 * BAR
    a.prepare(end)
    for (let n = 0; n < end; n += BAR) b.prepare(n + BAR)
    expect(a.range(0, end)).toEqual(b.range(0, end))
    expect(a.snapshot(end - 1)).toEqual(b.snapshot(end - 1))
  }
})

test('both percussion methods keep anchors, space and bounds over 100 seeds', () => {
  for (const drums of ['weighted', 'euclidean'] as const) {
    const counts: Record<string, number> = {}
    for (let seed = 0; seed < 100; seed++) {
      const source = score(seed, { drums })
      for (let bar = 0; bar < 256; bar += 2) {
        const start = bar * BAR
        source.prepare(start + 2 * BAR)
        source.release(start)
        const view = source.snapshot(start)!
        if (view.retained > 2 || view.history.length > 100) throw Error('Retained too much state')
        for (const id of ['Hat', 'Backbeat'] as const) {
          const { pattern, decision } = view.tracks[id]!
          if (decision.tick !== start) continue
          const key = id + decision.change
          counts[key] = (counts[key] ?? 0) + 1
          const steps = pattern.events.map(e => e.tick / STEP)
          if (steps.some((s, i) => !Number.isInteger(s) || s < 0 || s >= pattern.length / STEP ||
            s <= (steps[i-1] ?? -1))) throw Error('Bad percussion timing')
          if (pattern.events.some(e => e.kind !== 'hit' || e.velocity <= 0 || e.velocity > .9)) throw Error('Invalid hit')
          if (id === 'Hat') {
            if (steps.length > 13 || steps.filter(s => s % 4 === 2).length < 7 ||
              steps.some(s => s % 4 === 3 && !steps.includes(s-1))) throw Error('Hat spacing')
            if (drums === 'euclidean' && decision.change !== 'Fill') {
              const ghosts = steps.filter(s => s % 4 === 3)
              const gaps = ghosts.map((s,i) => ((ghosts[i+1] ?? ghosts[0]! + 32) - s) / 4)
              if (gaps.sort().join() !== '2,3,3') throw Error('Unbalanced rotation')
            }
          } else {
            for (let i = 4; i < pattern.length / STEP; i += 8) if (!steps.includes(i)) throw Error('Lost backbeat')
          }
        }
      }
    }
    console.log(drums, counts)
    expect(counts.HatFill).toBeGreaterThan(0)
    expect(counts.BackbeatRhythm).toBeGreaterThan(0)
  }
})
