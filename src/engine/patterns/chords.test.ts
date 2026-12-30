import { expect, test } from 'vitest'
import { generatedPreset } from '../../presets/deepGroove'
import { context, harmonyAt } from '../core/harmony'
import { BAR, STEP } from '../core/musicalTime'
import type { Occurrence } from '../core/pattern'
import { chordPattern, evolveChords, initialChords } from './chords'
import { Composition } from './composition'
import { defaults, type GrooveOptions } from './percussion'

function score(seed: number, options: Partial<GrooveOptions> = {}) {
  const preset = generatedPreset(seed, { ...defaults, harmony: 'chords', voicing: 'sevenths', ...options })
  return new Composition(preset, preset.initial)
}

test('the progression follows absolute ticks and returns after eight bars', () => {
  expect([0, 2, 4, 6, 8].map(bar => harmonyAt(bar * BAR).name))
    .toEqual(['Am7', 'Dm7', 'Fmaj7', 'Em7', 'Am7'])
  expect(harmonyAt(8 * BAR - 1).bass).toBe(40)
  expect(() => harmonyAt(-1)).toThrow()
  expect(() => harmonyAt(.5)).toThrow()
})

test('held ideas still follow harmony and explicit variation wins at the local boundary', () => {
  const source = score(77)
  source.prepare(2 * BAR)
  expect(source.command('Hold', 'Chords')?.tick).toBe(4 * BAR)
  source.command('Hold', 'Bass')
  source.prepare(8 * BAR)
  const opening = source.snapshot(0)!
  const second = source.snapshot(4 * BAR)!
  expect(second.tracks.Chords?.pattern).toEqual(opening.tracks.Chords?.pattern)
  expect(second.realised.Chords).not.toEqual(opening.realised.Chords)
  expect(second.tracks.Chords?.revision).toBe(0)
  expect([0, 2, 4, 6].map(bar => source.snapshot(bar * BAR)?.realised.Bass?.events[0]))
    .toMatchObject([33, 38, 33, 40].map(midi => ({ midi })))
  source.command('Vary', 'Chords')
  source.prepare(12 * BAR)
  expect(source.snapshot(8 * BAR)?.tracks.Chords).toMatchObject({ revision: 1, held: true })
  source.command('Release', 'Chords')
  source.prepare(16 * BAR)
  expect(source.snapshot(12 * BAR)?.tracks.Chords?.held).toBe(false)
  expect(source.snapshot(4 * BAR)?.realised).toEqual(second.realised)
})

test('seeded harmonic replay survives partial windows, inspection and ordered actions', () => {
  function replay(stride: number) {
    const source = score(6, { cycles: 'extended', phrasing: 'pronounced' })
    const events: Occurrence[] = []
    for (let from = 0; from < 64 * BAR; from += stride) {
      const end = from + stride
      source.prepare(end)
      if (end === 4 * BAR) {
        source.command('Hold', 'Chords')
        source.command('Vary', 'Chords')
        source.command('Vary', 'Bass')
      }
      if (end === 12 * BAR) source.command('Release', 'Chords')
      source.snapshot(from)
      events.push(...source.range(from, end))
      source.release(end)
    }
    return { events, view: source.snapshot(64 * BAR - 1) }
  }
  expect(replay(STEP)).toEqual(replay(2 * BAR))
})

test('a space gesture removes only the optional reply', () => {
  const chord = initialChords(6)
  const idea = [...chord.idea.filter(s => s.step < 51), { step: 53, duration: 2, colour: false }]
  const original = chordPattern(idea, 4 * BAR)
  const space = chordPattern(idea, 4 * BAR, undefined, true)
  expect(space.omitted).toBe(true)
  expect(space.pattern.events).toEqual(original.pattern.events.slice(0, -3))
  expect(evolveChords(chord, 16 * BAR, ['Hold']).idea).toBe(chord.idea)
})

test('100 seeds over 256 bars preserve bass rhythm, percussion, harmonic membership and voice limits',
  { timeout: 60000 }, () => {
    let stabs = 0, movement = 0, maxMove = 0, peak = 0, omissions = 0, fallbacks = 0
    for (const drums of ['weighted', 'euclidean'] as const) {
      for (const cycles of ['matched', 'independent', 'extended'] as const) {
        for (let seed = 0; seed < 100; seed++) {
          const original = score(seed, { drums, cycles, harmony: 'authored' })
          const source = score(seed, { drums, cycles })
          let lastBass = 33
          let previous: number[] = []
          let releases: number[] = []
          let anchor = -1
          for (let bar = 0; bar < 256; bar += 2) {
            const start = bar * BAR, end = start + 2 * BAR
            for (const c of [original, source]) {
              c.prepare(end)
              c.release(start)
            }
            const view = source.snapshot(start)!
            const chord = harmonyAt(start)
            const expected = original.range(start, end).filter(e => e.part.id !== 'Chords')
            let index = 0
            const attacks = new Map<number, number[]>()
            for (const e of source.range(start, end)) {
              if (e.part.id !== 'Chords') {
                const old = expected[index++]
                if (old?.part.id !== e.part.id || old.tick !== e.tick || old.velocity !== e.velocity ||
                  (e.kind === 'note' && (old.kind !== 'note' || old.duration !== e.duration)))
                  throw Error('Changed underlying groove')
                if (e.kind === 'note') {
                  if (e.midi < 31 || e.midi > 45 || !chord.tones.includes(e.midi % 12) ||
                    Math.abs(e.midi - lastBass) > 12) throw Error('Incompatible bass')
                  lastBass = e.midi
                }
                continue
              }
              if (e.kind !== 'note' || e.midi < 59 || e.midi > 76 || !context.scale.includes(e.midi % 12) ||
                !chord.tones.includes(e.midi % 12) ||
                e.duration < 2 * STEP || e.duration > 4 * STEP || e.tick + e.duration > end - 2 * STEP)
                throw Error('Incompatible chord')
              const notes = attacks.get(e.tick) ?? []
              notes.push(e.midi)
              attacks.set(e.tick, notes)
              // Longest relative release at 150 BPM, 100 ms per sixteenth.
              releases = releases.filter(t => t > e.tick)
              releases.push(e.tick + e.duration + 3.4 * STEP)
              peak = Math.max(peak, releases.length)
            }
            if (index !== expected.length || !attacks.size) throw Error('Lost attacks')
            for (const notes of attacks.values()) {
              if (notes.length !== 3 || notes.some((n, i) => i > 0 && n - notes[i-1]! < 2))
                throw Error('Invalid voicing')
              if (previous.length) {
                const distances = notes.map((n,i) => Math.abs(n - previous[i]!))
                maxMove = Math.max(maxMove, ...distances)
                movement += distances.reduce((a,b) => a+b, 0)
              }
              previous = notes
              stabs++
            }
            if (bar % 4 === 0) {
              const pattern = view.realised.Chords!
              if (pattern.events.length < 9 || pattern.events.length > 15) throw Error('Density')
              anchor = bar ? anchor : pattern.events[0]!.tick
              if (pattern.events[0]!.tick !== anchor) throw Error('Lost anchor')
              fallbacks += view.harmony!.fallbacks
              omissions += Number(view.harmony!.omitted)
            }
          }
        }
      }
    }
    console.log({ stabs, meanMove: movement / (3 * (stabs - 600)), maxMove, peak, omissions, fallbacks })
    expect(peak).toBeLessThanOrEqual(6)
    expect(fallbacks).toBe(0)
    expect(omissions).toBeGreaterThan(0)
  })

test('10,000 bars retain bounded decisions and two-bar blocks', () => {
  const source = score(124)
  for (let bar = 0; bar < 10000; bar++) {
    source.prepare((bar + 2) * BAR)
    source.release(bar * BAR)
    const v = source.snapshot(bar * BAR)!
    if (v.history.length + v.upcoming.length + v.phrases.length > 100 || v.retained > 2)
      throw Error('Unbounded composition state')
  }
})
