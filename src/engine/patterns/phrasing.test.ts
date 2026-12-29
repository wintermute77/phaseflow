import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { generatedPreset } from '../../presets/deepGroove'
import { BAR, STEP } from '../core/musicalTime'
import { Composition } from './composition'
import { defaults, type GrooveOptions } from './percussion'
import { planPhrase } from './phrasing'

function score(seed: number, options: Partial<GrooveOptions>) {
  const preset = generatedPreset(seed, { ...defaults, ...options })
  return new Composition(preset, preset.initial)
}

test('M2b seed 77 reference Events and decisions over 32 bars', () => {
  const source = score(77, { phrasing: 'subtle' })
  source.prepare(32 * BAR)
  const fixture = [source.range(0, 32 * BAR), source.snapshot(32 * BAR - 1)?.history]
  expect(createHash('sha256').update(JSON.stringify(fixture)).digest('hex')).toBe('f616fd8daecd913861ac20b7bd5fbe347783519838b05c286eb46e29f10c251a')
})

test('opportunities allow persistence, limit answers and avoid repeating strong endings', () => {
  let previous
  let quiet = 0
  for (let i = 0; i < 1000; i++) {
    const plan = planPhrase(77, i, previous)
    if (plan.every(g => !g.parts.length)) quiet++
    expect(plan.slice(0, 3).some(g => g.kind === 'Persist')).toBe(true)
    const ending = plan.at(-1)!
    if (ending.strong && previous?.strong) expect(ending.kind).not.toBe(previous.kind)
    previous = ending
  }
  expect(quiet).toBeGreaterThan(0)
})

test('replay, command precedence and immutable blocks across independent cycles', () => {
  function replay(stride: number) {
    const source = score(77, { cycles: 'extended' })
    const events = []
    for (let tick = 0; tick < 32 * BAR; tick += stride) {
      source.prepare(tick + stride)
      events.push(...source.range(tick, tick + stride))
      if (tick + stride === 2 * BAR) {
        expect(source.command('Hold', 'Hat')?.tick).toBe(2 * BAR)
        expect(source.command('Vary', 'Bass')?.tick).toBe(4 * BAR)
      }
      if (tick + stride === 4 * BAR) source.command('Release', 'Hat')
      if (tick + stride === 16 * BAR) source.command('Hold', 'Bass')
      source.release(tick)
    }
    return { events, view: source.snapshot(32 * BAR - 1)! }
  }
  const result = replay(2 * BAR)
  expect(replay(STEP)).toEqual(result)
  expect(result.view.phrases[0]?.skipped).toEqual(['Hat'])
  expect(result.view.phrases[1]?.skipped).toEqual(['Bass'])
  expect(result.view.phrases[3]?.edits.Bass).toBeDefined()
  expect(result.view.phrases.at(-1)?.skipped).toEqual(['Bass'])
  expect(result.view.tracks.Bass?.held).toBe(true)
})

test('invalid bass candidate falls back without changing the input', () => {
  const preset = generatedPreset(77, defaults)
  const base = preset.initial.pattern
  const bad = { ...base, events: [...base.events, base.events[0]!] }
  const source = new Composition(preset, { ...preset.initial, pattern: bad })
  source.prepare(4 * BAR)
  const view = source.snapshot(2 * BAR)!
  expect(view.phrases[0]?.fallback).toEqual(['Bass'])
  expect(view.realised.Bass).toBeUndefined()
  expect(view.tracks.Bass?.pattern).toBe(bad)
  expect(view.realised.Hat).toBeDefined()
  expect(base.events.length).toBe(7)
})

test('10,000 bars of rolling playback bound decisions and retained material', () => {
  const source = score(6, { phrasing: 'pronounced' })
  for (let bar = 0; bar < 10000; bar++) {
    source.prepare((bar + 2) * BAR)
    source.release(bar * BAR)
    const view = source.snapshot(bar * BAR)!
    if (view.retained > 2 || view.history.length + view.upcoming.length + view.phrases.length > 100)
      throw Error('Exceeded history or material limit')
  }
})

test('100 seeds × 256 bars across both percussion methods, three lengths and strengths', { timeout: 90000 }, () => {
  const counts: Record<string, number> = {}
  const steps = [0, 0]
  let gestures = 0, fallbacks = 0, maxDrift = 0
  for (const drums of ['weighted', 'euclidean'] as const) {
    for (const cycles of ['matched', 'independent', 'extended'] as const) {
      for (let seed = 0; seed < 100; seed++) {
        const sources = (['subtle', 'moderate', 'pronounced'] as const).map(phrasing =>
          score(seed, { drums, cycles, phrasing }))
        const last = [-1, -1, -1]
        for (let bar = 0; bar < 256; bar += 2) {
          const start = bar * BAR, end = start + 2 * BAR
          const views = sources.map((source, i) => {
            source.prepare(end)
            source.release(start)
            const view = source.snapshot(start)!
            const events = source.range(start, end)
            for (const e of events) {
              if (e.part.id === 'Bass' && e.kind === 'note') {
                if (e.tick <= last[i]! || e.tick % (4 * STEP) === 0) throw Error('Bass articulation')
                last[i] = e.tick + e.duration
              }
            }
            const fixed = events.filter(e => e.part.id === 'Kick' || e.part.id === 'Chords')
            return { view, fixed: JSON.stringify(fixed.map(e => [e.tick, e.index, e.velocity])),
              tracks: JSON.stringify(view.tracks) }
          })
          if (views.some(v => v.fixed !== views[0]!.fixed || v.tracks !== views[0]!.tracks))
            throw Error('Underlying composition diverged')
          const d = views[1]!.view.phrases.at(-1)
          const other = views[2]!.view.phrases.at(-1)
          maxDrift = Math.max(maxDrift, views[0]!.view.tracks.Bass!.decision.drift)
          if (!d || d.end !== end) {
            if (views.some(v => Object.keys(v.view.realised).length)) throw Error('Gesture persisted')
            continue
          }
          if (!other || d.kind !== other.kind || d.strong !== other.strong || d.colour !== other.colour ||
            d.parts.join() !== other.parts.join() || d.end !== other.end) throw Error('Different intent')
          counts[d.kind] = (counts[d.kind] ?? 0) + 1
          if (d.parts.length) gestures++
          for (const [i, decision] of [d, other].entries()) {
            fallbacks += decision.fallback.length
            for (const part of decision.parts) {
              const pattern = views[i + 1]!.view.realised[part]
              const changed = decision.edits[part]
              if (!pattern || !changed?.length) throw Error('Unrealised ' + [seed, bar, part, decision.kind, i])
              steps[i] = steps[i]! + changed.length
              if (changed.some(s => end - pattern.length + s * STEP < decision.tick))
                throw Error('Early change')
              const ticks = pattern.events.map(e => e.tick)
              if (new Set(ticks).size !== ticks.length || ticks.some(t => t < 0 || t >= pattern.length || t % STEP))
                throw Error('Invalid Event position')
              if (part === 'Backbeat' && ![4,12,20,28].every(s => ticks.includes(pattern.length - s * STEP)))
                throw Error('Lost backbeat')
              if (decision.kind === 'Create space' && pattern.events.some(e =>
                e.tick + (e.kind === 'note' ? e.duration : STEP) > pattern.length - (i ? 4 : 2) * STEP))
                throw Error('Space filled')
            }
          }
        }
      }
    }
  }
  console.log({ counts, gestures, steps, fallbacks, maxDrift })
  expect(steps[1]).toBeGreaterThan(steps[0]!)
  expect(counts['Create space']).toBeGreaterThan(0)
  expect(counts.Reinforce).toBeGreaterThan(0)
})
