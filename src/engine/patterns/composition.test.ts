import { expect, test } from 'vitest'
import { deepGroove, generatedPreset } from '../../presets/deepGroove'
import { BAR, STEP } from '../core/musicalTime'
import { occurrences } from '../core/pattern'
import { differences, evolve, initialBass, validBass, type Action } from './bass'
import { Composition } from './composition'
import { Random, stream } from './random'

const cycle = 2 * BAR

test('Mulberry32 outputs, seed limits and independent streams', () => {
  const random = new Random(0)
  expect(Array.from({ length: 5 }, () => random.next())).toEqual([1144304738, 1416247, 958946056, 627933444, 2007157716])
  for (const seed of [-1, .5, 4294967296, NaN]) expect(() => initialBass(seed)).toThrow()
  expect(initialBass(0xffffffff)).toEqual(initialBass(0xffffffff))
  const bass = initialBass(0)
  expect(stream(0, 'Hat')).not.toBe(stream(0, 'Bass'))
  new Random(stream(0, 'Hat')).next()
  expect(initialBass(0)).toEqual(bass)
})

function source(seed = 124) {
  const preset = generatedPreset(seed)
  return new Composition(preset, preset.initial)
}

test('score is invariant under subdivision, inspection and repeated reads', () => {
  const a = source(), b = source()
  const end = 24 * BAR
  a.prepare(end)
  const expected = a.range(0, end)
  const played = []
  for (let tick = 0; tick < end; tick += 5 * STEP) {
    const to = Math.min(tick + 5 * STEP, end)
    b.prepare(to)
    b.snapshot(tick)
    played.push(...b.range(tick, to))
    b.range(tick, to)
    b.release(to)
  }
  expect(played).toEqual(expected)
  const accompaniment = (e: typeof expected[number]) => e.part.instrument !== 'bass'
  expect(played.filter(accompaniment)).toEqual(occurrences(deepGroove.parts, 0, end).filter(accompaniment))
  expect(b.snapshot(end-1)?.history).toEqual(a.snapshot(end-1)?.history)
  expect(() => b.range(0, BAR)).toThrow()
})

test('decision input order and effective positions survive replay', () => {
  const replay = (commands: [number, Action][]) => {
    const score = source(42)
    for (const [tick, action] of commands) {
      score.prepare(tick)
      expect(score.command(action)).toEqual({ action, tick, part: 'Bass' })
    }
    score.prepare(8 * cycle)
    return { view: score.snapshot(7 * cycle), notes: score.range(0, 8 * cycle) }
  }
  const commands: [number, Action][] = [[cycle, 'Hold'], [cycle, 'Vary'], [4 * cycle, 'Release']]
  const a = replay(commands)
  expect(replay(commands)).toEqual(a)
  expect(a.view?.history[1]?.actions).toEqual(['Hold', 'Vary'])
  expect(a.view?.history[3]?.revision).toBe(1)
  expect(a.view?.tracks.Bass?.held).toBe(false)
  expect(replay([[cycle, 'Release'], [cycle, 'Hold']]).view?.tracks.Bass?.held).toBe(true)
  expect(replay([[cycle, 'Hold'], [cycle, 'Release']]).view?.tracks.Bass?.held).toBe(false)
  expect(replay([[cycle, 'Vary']]).notes).not.toEqual(replay([[cycle * 2, 'Vary']]).notes)
})

test('Hold and Vary target the next unprepared cycle without changing sounding material', () => {
  const score = source()
  score.prepare(cycle + 1)
  const now = score.snapshot(0)
  expect(score.command('Hold')?.tick).toBe(2 * cycle)
  expect(score.command('Vary')?.tick).toBe(2 * cycle)
  expect(score.command('Vary')).toBeUndefined()
  score.prepare(4 * cycle)
  expect(score.snapshot(0)?.tracks.Bass?.pattern).toEqual(now?.tracks.Bass?.pattern)
  const next = score.snapshot(2 * cycle)
  expect(next?.tracks.Bass?.pattern).not.toEqual(now?.tracks.Bass?.pattern)
  expect(next?.tracks.Bass?.held).toBe(true)
  expect(score.snapshot(3 * cycle)?.tracks.Bass?.pattern).toEqual(next?.tracks.Bass?.pattern)
})

test('100 seeds over 256 bars retain roots, phrase space, fills and controlled drift', () => {
  const ideas = new Set<string>()
  const counts: Record<string, number> = {}
  let fallbacks = 0
  let maxDrift = 0
  for (let seed = 0; seed < 100; seed++) {
    let state = initialBass(seed)
    ideas.add(JSON.stringify(state.pattern.events))
    if (state.fallback) fallbacks++
    for (let tick = cycle; tick < 256 * BAR; tick += cycle) {
      const previous = state
      state = evolve(state, tick, [])
      counts[state.change] = (counts[state.change] ?? 0) + 1
      if (state.reason.includes('fallback')) fallbacks++
      if (!validBass(state.pattern)) throw Error('Invalid hook at seed ' + seed + ', tick ' + tick)
      const drift = differences(state.source, state.pattern).length
      maxDrift = Math.max(maxDrift, drift)
      if (tick - state.lastShape >= 16 * BAR) throw Error('Stalled mutation')
      if (tick === cycle) expect(state.revision).toBe(0)
      if (previous.returnTo) expect(state.pattern).toBe(previous.returnTo)
      if ([0, 2, 3, 5].some(i => state.source.events[i] !== state.pattern.events[i])) throw Error('Lost anchor')
    }
  }
  console.log({ distinct: ideas.size, counts, fallbacks, maxDrift })
  expect(ideas.size).toBeGreaterThan(90)
  for (const change of ['Fill', 'Pitch', 'Rhythm', 'Accent', 'Persist', 'Return']) expect(counts[change]).toBeGreaterThan(0)
  expect(maxDrift).toBeLessThanOrEqual(7)
  expect(fallbacks).toBeLessThan(50)
})

test('10,000 bars keep material, history and command queue bounded', () => {
  const score = source()
  for (let bar = 0; bar < 10000; bar++) {
    score.prepare((bar + 2) * BAR)
    score.release(bar * BAR)
    const view = score.snapshot(bar * BAR)
    if (!view || view.retained > 2 || view.history.length > 100 || view.upcoming.length > 1) throw Error('Unbounded state')
  }
  for (let i = 0; i < 1000; i++) score.command('Hold')
  expect(score.snapshot(9999 * BAR)?.pending.length).toBeLessThanOrEqual(16)
})

test('independent fixed Patterns keep their phase across bass cycles and Phrase seams', () => {
  const preset = generatedPreset(6)
  for (const bars of [1, 2, 3, 4, 5, 8, 16]) {
    // Odd lengths are timing fixtures only.
    const parts = preset.parts.map(p => p.instrument === 'hat' ? {
      ...p, pattern: { length: bars * BAR, events: p.pattern.events.slice(0, 1) },
    } : p)
    const score = new Composition({ ...preset, parts }, preset.initial)
    score.prepare(50 * BAR)
    const hats = score.range(0, 50 * BAR).filter(e => e.part.id === 'Hat')
    expect(hats.map(e => e.tick)).toEqual(Array.from({ length: Math.ceil(50 / bars) }, (_, i) => i * bars * BAR + 2 * STEP))
  }
})

test('bass-v1 regression seed plays the two-bar fill and resolves on bar seven', () => {
  const score = source(77)
  score.prepare(8 * BAR)
  const opening = score.snapshot(0)?.tracks.Bass?.pattern
  expect(opening?.events.map(e => [e.tick / STEP + 1, e.kind === 'note' && e.midi])).toEqual([
    [3, 33], [7, 43], [11, 40], [19, 33], [23, 31], [27, 33], [31, 36],
  ])
  expect(score.snapshot(4 * BAR)?.tracks.Bass?.decision.change).toBe('Fill')
  expect(score.snapshot(6 * BAR)?.tracks.Bass?.pattern).toEqual(opening)
})

test('explicit variation while held changes each requested revision, then persists', () => {
  let state = evolve(initialBass(124), cycle, ['Hold'])
  for (let i = 2; i < 500; i += 2) {
    const edited = evolve(state, i * cycle, ['Vary'])
    expect(edited.pattern).not.toEqual(state.pattern)
    expect(validBass(edited.pattern)).toBe(true)
    state = evolve(edited, (i + 1) * cycle, [])
    expect(state.pattern).toBe(edited.pattern)
    expect(state.held).toBe(true)
  }
})
