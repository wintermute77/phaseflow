import { expect, test } from 'vitest'
import { generatedPreset } from '../../presets/deepGroove'
import { harmonyAt } from '../core/harmony'
import { BAR, STEP } from '../core/musicalTime'
import { Composition } from './composition'
import { defaults, type GrooveOptions } from './percussion'
import { evolveIndependent, initialIndependent, independentPattern } from './independentArpeggio'

function score(seed: number, options: Partial<GrooveOptions> = {}) {
  const preset = generatedPreset(seed, { ...defaults, harmony: 'full', arp: 'independent', ...options })
  return new Composition(preset, preset.initial)
}

test('100 seeds × 256 bars retain the opening, triad, rests and final beat clearance', () => {
  let thinned = 0, returns = 0, notes = 0, strong = 0
  for (let seed = 0; seed < 100; seed++) {
    let state = initialIndependent(seed)
    for (let bar = 0; bar < 256; bar += 2) {
      const start = bar * BAR
      const old = state
      if (bar) state = evolveIndependent(old, start, [])
      const { idea, source, omit, changed } = state
      if (omit && old.omit) throw Error('Consecutive thinning')
      if (omit) thinned++
      if (state.change === 'Return') {
        returns++
        expect(idea).toEqual(source)
      }
      if (start - changed >= 32 * BAR || (changed !== old.changed && changed - old.changed < 16 * BAR))
        throw Error('Mutation cadence')
      if (idea.steps.length < 4 || idea.steps.length > 6 || idea.steps.length !== idea.degrees.length ||
        [0, 1].some(i => idea.steps[i] !== source.steps[i] || idea.degrees[i] !== source.degrees[i]))
        throw Error('Lost motif')
      const triad = harmonyAt(start).tones.slice(0, 3)
      const normal = independentPattern(idea, start, omit)
      const ending = independentPattern(idea, start, omit, true)
      if (ending.events.length < normal.events.length) strong++
      if (ending.events.length < 3 || ending.events.some(e =>
        e.kind !== 'note' || e.tick + e.duration + 3 * STEP > 2 * BAR - 4 * STEP)) throw Error('Ending')
      notes += normal.events.length
      for (const [i, e] of normal.events.entries()) {
        const prev = normal.events[i-1]
        if (e.kind !== 'note' || !triad.includes(e.midi % 12) || e.midi < 60 || e.midi > 79 ||
          e.duration !== STEP || e.tick + e.duration + 3 * STEP > 2 * BAR ||
          (prev?.kind === 'note' && (e.tick - prev.tick < 2 * STEP || e.midi === prev.midi ||
          Math.abs(e.midi - prev.midi) > 12))) throw Error('Invalid note or spacing')
      }
    }
  }
  console.log({ thinned, returns, notes, strong })
  expect(thinned / 12800).toBeGreaterThan(.2)
  expect(thinned / 12800).toBeLessThan(.28)
  expect(returns).toBeGreaterThan(0)
  expect(strong).toBeGreaterThan(0)
})

test('independent motif follows harmony under Hold, Vary and Release with reproducible effective ticks', () => {
  function replay(stride: number) {
    const source = score(77)
    const events = []
    for (let start = 0; start < 48 * BAR; start += stride) {
      if (start === 2 * BAR) expect(source.command('Hold', 'Arpeggio')?.tick).toBe(start)
      if (start === 12 * BAR) expect(source.command('Vary', 'Arpeggio')?.tick).toBe(start)
      if (start === 24 * BAR) expect(source.command('Release', 'Arpeggio')?.tick).toBe(start)
      source.prepare(start + stride)
      events.push(...source.range(start, start + stride))
    }
    const opening = source.snapshot(0)!
    for (let i = 2; i < 12; i += 2) {
      const view = source.snapshot(i * BAR)!
      expect(view.tracks.Arpeggio).toMatchObject({ held: true, revision: 0, decision: { drift: 0, changedSteps: [] } })
      expect(view.arpeggio?.idea).toEqual(opening.arpeggio?.idea)
      expect(view.arpeggio?.outcome).toBe('Played')
    }
    expect(source.snapshot(2 * BAR)?.realised.Arpeggio).not.toEqual(opening.realised.Arpeggio)
    expect(source.snapshot(12 * BAR)?.tracks.Arpeggio).toMatchObject({ held: true, revision: 1 })
    expect(source.snapshot(24 * BAR)?.tracks.Arpeggio?.held).toBe(false)
    expect(events).toEqual(source.range(0, 48 * BAR))
    return events
  }
  expect(replay(STEP)).toEqual(replay(2 * BAR))
})

test('changing stabs, voicing and Instrument leaves the independent line intact and vice versa', () => {
  for (const seed of [77, 6, 124]) {
    const independent = score(seed), base = score(seed, { harmony: 'chords' })
    const alternative = score(seed, { voice: 'pluck', voicing: 'triads' })
    const end = 64 * BAR
    alternative.prepare(2 * BAR)
    alternative.command('Vary', 'Chords')
    for (const s of [independent, base, alternative]) s.prepare(end)
    expect(independent.range(0, end).filter(e => e.part.id !== 'Arpeggio')).toEqual(base.range(0, end))
    for (let tick = 0; tick < end; tick += 2 * BAR) {
      const a = independent.snapshot(tick)!, b = alternative.snapshot(tick)!
      expect(a.realised.Arpeggio).toEqual(b.realised.Arpeggio)
      expect(a.tracks.Arpeggio).toEqual(b.tracks.Arpeggio)
      expect(a.arpeggio).toEqual(b.arpeggio)
    }
  }
})

test('10,000 bars of independent playback keep decisions and material bounded', () => {
  const source = score(124, { voice: 'pluck' })
  for (let bar = 0; bar < 10000; bar++) {
    source.prepare((bar + 2) * BAR)
    source.release(bar * BAR)
    const view = source.snapshot(bar * BAR)!
    if (view.retained > 2 || view.history.length + view.upcoming.length + view.phrases.length > 100 ||
      view.realised.Arpeggio!.events.length > 6) throw Error('Unbounded material')
  }
})

test('strong Phrase clearance survives Hold without changing revision or drift', () => {
  let cleared = 0
  for (let seed = 0; seed < 20; seed++) {
    const source = score(seed)
    source.prepare(2 * BAR)
    source.command('Hold', 'Arpeggio')
    for (let bar = 16; bar <= 64; bar += 16) {
      const end = bar * BAR
      source.prepare(end)
      const view = source.snapshot(end - 1)!
      const arp = view.arpeggio!
      const track = view.tracks.Arpeggio!
      expect(track).toMatchObject({ revision: 0, held: true, decision: { drift: 0 } })
      const ending = view.phrases.find(p => p.end === end && p.strong)
      if (!ending) {
        expect(arp.outcome).toBe('Played')
        continue
      }
      if (arp.outcome === 'Phrase ending') cleared++
      for (const e of view.realised.Arpeggio!.events) {
        expect(e.tick + 4 * STEP).toBeLessThanOrEqual(2 * BAR - 4 * STEP)
      }
    }
  }
  expect(cleared).toBeGreaterThan(0)
})
