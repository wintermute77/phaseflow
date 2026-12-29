import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { generatedPreset } from '../../presets/deepGroove'
import { harmonyAt } from '../core/harmony'
import { BAR, STEP } from '../core/musicalTime'
import { chordPattern, evolveChords, initialChords } from './chords'
import { Composition } from './composition'
import { defaults, type GrooveOptions } from './percussion'

function score(seed: number, options: Partial<GrooveOptions> = {}) {
  const preset = generatedPreset(seed, { ...defaults, harmony: 'chords', ...options })
  return new Composition(preset, preset.initial)
}

test('preserve M2c.1 timing, dynamics, bass, percussion and Phrase decisions over 32 bars', () => {
  const fixture = [77, 124].map(seed => {
    const source = score(seed, { voicing: 'sevenths' })
    source.prepare(32 * BAR)
    const view = source.snapshot(32 * BAR - 1)!
    return [source.range(0, 32 * BAR).map(({ part, ...event }) =>
      part.id === 'Chords' ? [event.tick, event.velocity, event.kind === 'note' && event.duration] : [part.id, event]),
      view.phrases]
  })
  expect(createHash('sha256').update(JSON.stringify(fixture)).digest('hex')).toBe('9fd61aef45768d00dd6ac905fc0699e1105ce1482edc6a635a717ffaa7e12941')
})

const modes = ['sevenths', 'triads', 'mixed'] as const

test('same rhythm and bass across treatments for 100 seeds × 256 bars × six configurations',
  { timeout: 60000 }, () => {
    const totals = modes.map(mode => ({ mode, spans: 0, stabs: 0, eligible: 0, enriched: 0,
      movement: 0, maxMove: 0, fallbacks: 0 }))
    for (const drums of ['weighted', 'euclidean'] as const) {
      for (const cycles of ['matched', 'independent', 'extended'] as const) {
        for (let seed = 0; seed < 100; seed++) {
          const sources = modes.map(voicing => score(seed, { voicing, drums, cycles }))
          const last = modes.map(() => [] as readonly number[])
          for (let bar = 0; bar < 256; bar += 2) {
            const start = bar * BAR, end = start + 2 * BAR
            const chord = harmonyAt(start)
            const [root, third, fifth, seventh] = chord.tones
            const windows = sources.map((source, i) => {
              source.prepare(end)
              source.release(start)
              const view = source.snapshot(start)!
              if (view.retained > 2 || view.history.length + view.phrases.length > 100) throw Error('History')
              const { stabs } = view.harmony!
              const stats = totals[i]!
              stats.spans++
              stats.stabs += stabs.length
              if (stabs.length > 1) stats.eligible++
              const events = source.range(start, end)
              const pitched = events.filter(e => e.part.id === 'Chords')
              if (pitched.length !== 3 * stabs.length) throw Error('Voice count')
              for (const [j, stab] of stabs.entries()) {
                const { notes, shape } = stab
                if (stab.fallback) stats.fallbacks++
                if (notes.some((n,k) => n < 59 || n > 76 || (k && n - notes[k-1]! < 2))) throw Error('Spacing')
                if (notes.some(n => !chord.tones.includes(n % 12))) throw Error('Unexpected chord extension')
                if (stats.mode !== 'sevenths') {
                  const reply = stats.mode === 'mixed' && j > 0 && j === stabs.length - 1
                  if (!reply && shape !== 'triad') throw Error('Premature colour')
                  const extra = shape === 'triad' ? fifth : seventh
                  if (![root, third, extra].every(pc => notes.some(n => n % 12 === pc))) throw Error('Membership')
                  if (shape !== 'triad') stats.enriched++
                }
                for (const [k, n] of notes.entries()) {
                  const actual = pitched[j * 3 + k]
                  if (actual?.kind !== 'note' || actual.tick !== stab.tick || actual.midi !== n) throw Error('Display mismatch')
                  const distance = Math.abs(n - (last[i]?.[k] ?? n))
                  stats.movement += distance
                  stats.maxMove = Math.max(stats.maxMove, distance)
                }
                last[i] = notes
              }
              return events
            })
            const baseline = windows[0]!
            for (const events of windows.slice(1)) {
              if (events.length !== baseline.length) throw Error('Count')
              for (const [i, e] of events.entries()) {
                const b = baseline[i]!
                if (e.part.id !== b.part.id || e.kind !== b.kind || e.tick !== b.tick || e.velocity !== b.velocity ||
                  e.index !== b.index || e.revision !== b.revision || (e.kind === 'note' && b.kind === 'note' &&
                    (e.duration !== b.duration || (e.part.id !== 'Chords' && e.midi !== b.midi))))
                  throw Error('Comparison changed more than chord pitches')
              }
            }
          }
        }
      }
    }
    console.log(totals.map(t => ({ ...t, meanMove: t.movement / (3 * (t.stabs - 600)) })))
    expect(totals.every(t => t.fallbacks === 0)).toBe(true)
    expect(totals[2]!.enriched / totals[2]!.eligible).toBeCloseTo(.5, 1)
  })

test.each(modes)('%s replay across subdivisions, Hold, Vary and Release', voicing => {
  function play(stride: number) {
    const source = score(124, { voicing })
    const events = []
    for (let tick = 0; tick < 48 * BAR; tick += stride) {
      if (tick === 4 * BAR) source.command('Hold', 'Chords')
      if (tick === 16 * BAR) source.command('Vary', 'Chords')
      if (tick === 20 * BAR) source.command('Release', 'Chords')
      source.prepare(tick + stride)
      events.push(...source.range(tick, tick + stride))
    }
    expect(source.snapshot(8 * BAR)?.harmony?.stabs.map(s => s.shape))
      .toEqual(source.snapshot(0)?.harmony?.stabs.map(s => s.shape))
    expect(source.snapshot(16 * BAR)?.tracks.Chords).toMatchObject({ held: true, revision: 1 })
    expect(source.snapshot(20 * BAR)?.tracks.Chords?.held).toBe(false)
    return { events, view: source.snapshot(46 * BAR) }
  }
  expect(play(STEP)).toEqual(play(2 * BAR))
})

test.each([77, 124])('seed %i includes distinct reply voicings over the audition', seed => {
  const source = score(seed, { voicing: 'mixed' })
  source.prepare(32 * BAR)
  const colours = Array.from({ length: 16 }, (_, i) => source.snapshot(2 * i * BAR)!.harmony!.stabs)
    .flat().filter(s => s.shape !== 'triad')
  console.log(seed, colours.map(s => [1 + Math.floor(s.tick / BAR), s.shape]))
  expect(colours.length).toBeGreaterThanOrEqual(2)
})

test('Mixed preferences follow the idea through persistence, mutation and recall', () => {
  const first = initialChords(124, 'mixed')
  let state = first
  let draws = 0, recalls = 0
  for (let bar = 4; bar <= 1024; bar += 4) {
    const next = evolveChords(state, bar * BAR, [])
    if (next.change === 'Voicing') {
      expect(next.voicingRandom).not.toBe(state.voicingRandom)
      draws++
    } else {
      expect(next.voicingRandom).toBe(state.voicingRandom)
      if (next.change === 'Return') {
        expect(next.preference).toBe(first.preference)
        recalls++
      } else expect(next.preference).toBe(state.preference)
    }
    state = next
  }
  expect(draws).toBeGreaterThan(0)
  expect(recalls).toBeGreaterThan(0)
})

test('an omitted response leaves a complete triad and no extra attack', () => {
  const { idea, preference } = initialChords(124, 'mixed')
  const result = chordPattern(idea, 4 * BAR, undefined, true, preference)
  expect(result.omitted).toBe(true)
  expect(result.stabs.filter(s => s.tick >= 6 * BAR).map(s => s.shape)).toEqual(['triad'])
})

test('Triads explicitly suppresses a preference change without mutating the performed rhythm', () => {
  const source = score(124, { voicing: 'triads' })
  let found = false
  for (let bar = 0; bar < 512; bar += 4) {
    const start = bar * BAR
    source.prepare(start + BAR)
    source.release(start)
    const view = source.snapshot(start)!
    if (view.tracks.Chords?.decision.change === 'Voicing') {
      expect(view.tracks.Chords.decision.reason).toContain('suppressed')
      expect(view.harmony?.stabs.every(s => s.shape === 'triad')).toBe(true)
      found = true
      break
    }
  }
  expect(found).toBe(true)
})
