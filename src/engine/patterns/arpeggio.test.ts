import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { generatedPreset } from '../../presets/deepGroove'
import { harmonyAt } from '../core/harmony'
import { initialArpeggio, evolveArpeggio, respond } from './arpeggio'
import { BAR, STEP } from '../core/musicalTime'
import { Composition } from './composition'
import { defaults, type GrooveOptions } from './percussion'

function score(seed: number, options: Partial<GrooveOptions>) {
  const preset = generatedPreset(seed, { ...defaults, ...options })
  return new Composition(preset, preset.initial)
}

test('M2c.1 Mixed Events and decisions from eaac76e', () => {
  const material = [77, 6, 124].map(seed => {
    const source = score(seed, { harmony: 'chords' })
    source.prepare(32 * BAR)
    const view = source.snapshot(32 * BAR - 1)!
    return [source.range(0, 32 * BAR), view.history, view.phrases]
  })
  expect(createHash('sha256').update(JSON.stringify(material)).digest('hex')).toBe('b78c3b2d51a424ff4ca1d145f9bbaa7c97c1c512c8a58e12d44b75fe10d625ab')
})

test('100 seeds × 256 bars across percussion methods, voicings and independent lengths', { timeout: 120000 }, () => {
  const stats = { figures: 0, omitted: 0, shortened: 0, notes: 0, sevenths: 0, intervals: 0, distance: 0,
    voices: 0, maxInterval: 0, maxSilence: 0, gapsOver32: 0 }
  const contours: Record<string, number> = {}
  const mutations: Record<string, number> = {}
  for (const drums of ['weighted', 'euclidean'] as const) {
    for (const cycles of ['matched', 'independent', 'extended'] as const) {
      for (const voicing of ['triads', 'mixed', 'sevenths'] as const) {
        for (let seed = 0; seed < 100; seed++) {
          const settings = { drums, cycles, voicing }
          const source = score(seed, { ...settings, harmony: 'full' })
          const reference = score(seed, { ...settings, harmony: 'chords' })
          let lastStart = -Infinity, quietFrom = 0, long = 0
          const silence = (tick: number) => {
            const bars = (tick - quietFrom) / BAR
            stats.maxSilence = Math.max(stats.maxSilence, bars)
            if (bars > 32) {
              stats.gapsOver32++
              long++
            }
          }
          for (let bar = 0; bar < 256; bar += 2) {
            const start = bar * BAR, end = start + 2 * BAR
            for (const s of [source, reference]) {
              s.prepare(end)
              s.release(start)
            }
            const view = source.snapshot(start)!
            const response = view.arpeggio!
            if (response.mode !== 'response') throw Error('Expected a response')
            const track = view.tracks.Arpeggio!
            if (bar % 8 === 0) {
              const key = response.idea.contour
              contours[key] = (contours[key] ?? 0) + 1
              const change = track.decision.change
              mutations[change] = (mutations[change] ?? 0) + 1
              if (start - track.changed >= 32 * BAR) throw Error('Stale motif')
            }
            const base = reference.range(start, end)
            const actual = source.range(start, end)
            const notes = actual.filter(e => e.part.id === 'Arpeggio')
            let index = 0
            for (const e of actual) {
              if (e.part.id === 'Arpeggio') continue
              const b = base[index++]
              if (!b || b.part.id !== e.part.id || e.tick !== b.tick || e.index !== b.index ||
                e.velocity !== b.velocity || b.revision !== e.revision || b.kind !== e.kind ||
                (e.kind === 'note' && b.kind === 'note' && (e.midi !== b.midi || e.duration !== b.duration)))
                throw Error('Changed another Part')
            }
            if (index !== base.length) throw Error('Missing reference Event')
            if (response.outcome === 'Rest' || response.outcome === 'Omitted') {
              if (notes.length) throw Error('Unexpected reply')
              if (response.outcome === 'Omitted') stats.omitted++
              continue
            }
            stats.figures++
            stats.notes += notes.length
            if (response.outcome === 'Shortened') stats.shortened++
            if (notes.length < 2 || notes.length > 4) throw Error('Invalid density')
            const first = notes[0]!.tick
            if (first - lastStart < 2 * BAR) throw Error('Crowded replies')
            lastStart = first
            silence(first)
            const stab = view.harmony!.stabs.find(s => s.tick === response.stab)!
            const call = base.find(e => e.part.id === 'Chords' && e.tick === response.stab)
            if (call?.kind !== 'note') throw Error('Missing chord')
            const offset = (first - call.tick - call.duration) / STEP
            if (offset < 1 || offset > 4) throw Error('Detached response')
            const next = view.harmony!.stabs.find(s => s.tick > call.tick)
            const strong = view.phrases.find(d => d.strong && d.end === end)
            const chord = harmonyAt(start)
            let used = false
            let tails: number[] = []
            for (const [i,e] of notes.entries()) {
              if (e.kind !== 'note' || e.midi < 60 || e.midi > 76 || !chord.tones.includes(e.midi % 12) ||
                ![STEP, 2 * STEP].includes(e.duration)) throw Error('Invalid pitch or duration')
              if (e.midi % 12 === chord.tones[3]) {
                if (used || i === 0 || i === notes.length-1 || !stab.notes.some(n => n % 12 === chord.tones[3]))
                  throw Error('Unprepared seventh')
                stats.sevenths++
                used = true
              }
              const prev = notes[i-1]
              if (prev?.kind === 'note') {
                const distance = Math.abs(e.midi - prev.midi)
                if (!distance || distance > 12 || e.tick - prev.tick !== response.idea.gaps[i-1]! * STEP)
                  throw Error('Motif spacing')
                stats.intervals++
                stats.distance += distance
                stats.maxInterval = Math.max(stats.maxInterval, distance)
              }
              quietFrom = e.tick + e.duration
              if (quietFrom + 4 * STEP > end || (next && quietFrom + STEP > next.tick) ||
                (strong && quietFrom + 3 * STEP > strong.tick)) throw Error('Response overran a boundary')
              tails = tails.filter(t => t > e.tick)
              tails.push(quietFrom + 3.4 * STEP)
              stats.voices = Math.max(stats.voices, tails.length)
            }
          }
          silence(256 * BAR)
          if (long > 1) throw Error('Repeated long gaps on seed ' + seed)
        }
      }
    }
  }
  const cycles = 100 * 32 * 2 * 3 * 3
  const density = stats.figures / cycles
  const length = stats.notes / stats.figures
  const planned = stats.figures + stats.omitted
  console.log({ stats, contours, mutations, density, planned: planned/cycles, length,
    omission: stats.omitted/planned, meanInterval: stats.distance/stats.intervals })
  expect(stats.voices).toBeLessThanOrEqual(4)
  expect(density).toBeGreaterThanOrEqual(1)
  expect(density).toBeLessThanOrEqual(1.8)
  expect(length).toBeGreaterThanOrEqual(2.5)
  expect(length).toBeLessThanOrEqual(3.5)
  expect(stats.omitted/planned).toBeLessThan(.25)
})

test('no gap, strong ending and spacing across a cycle seam can all prevent a reply', () => {
  const idea = { ...initialArpeggio(6).idea, spans: [0], gaps: [2], duration: 1 }
  const chord = { length: 4 * BAR, events: [
    { kind: 'note' as const, midi: 60, duration: 2 * STEP, tick: 6 * STEP, velocity: .6 },
  ] }
  const stabs = [{ tick: 6 * STEP, notes: [60, 64, 69], shape: 'triad' as const,
    lowestDegree: 'third', fallback: false, suppressed: false }]
  const play = respond(idea, 0, chord, stabs, undefined)
  expect(play.outcome).toBe('Played')
  expect(respond(idea, 0, chord, [], undefined).outcome).toBe('Omitted')
  expect(respond(idea, 0, chord, stabs, 14 * STEP).outcome).toBe('Omitted')
  expect(respond(idea, 0, chord, stabs, undefined, { ...play, lastStart: -BAR }).outcome).toBe('Omitted')
  expect(respond(idea, 2 * BAR, chord, [], undefined).outcome).toBe('Rest')
})

test('ordered commands, mid-motif chord variation, replay and immutable prepared Events', () => {
  function replay(stride: number) {
    const source = score(77, { harmony: 'full', phrasing: 'pronounced' })
    const events = []
    for (let start = 0; start < 48 * BAR; start += stride) {
      if (start === 2 * BAR) {
        expect(source.command('Vary', 'Chords')?.tick).toBe(4 * BAR)
        expect(source.command('Hold', 'Arpeggio')?.tick).toBe(8 * BAR)
        source.command('Vary', 'Arpeggio')
        source.command('Hold', 'Bass')
      }
      if (start === 24 * BAR) source.command('Release', 'Arpeggio')
      source.prepare(start + stride)
      events.push(...source.range(start, start + stride))
    }
    expect(source.snapshot(4 * BAR)?.tracks.Chords?.revision).toBe(1)
    expect(source.snapshot(8 * BAR)?.tracks.Arpeggio).toMatchObject({ held: true, revision: 1 })
    expect(source.snapshot(16 * BAR)?.arpeggio?.idea).toEqual(source.snapshot(8 * BAR)?.arpeggio?.idea)
    expect(source.snapshot(24 * BAR)?.tracks.Arpeggio?.held).toBe(false)
    expect(source.range(0, 48 * BAR)).toEqual(events)
    return { events, view: source.snapshot(48 * BAR - 1) }
  }
  expect(replay(STEP)).toEqual(replay(2 * BAR))
})

test('manual edits preserve the original opening direction or spacing, including while held', () => {
  const up = (c: string) => c === 'Ascending' || c === 'Arch'
  let state = initialArpeggio(77)
  for (let i = 1; i <= 100; i++) {
    const next = evolveArpeggio(state, i * 8 * BAR, ['Hold', 'Vary'])
    expect(next.idea).not.toEqual(state.idea)
    expect(next.held).toBe(true)
    expect(next.idea.gaps[0] === state.source.gaps[0] || up(next.idea.contour) === up(state.source.contour)).toBe(true)
    state = next
  }
})

test('10,000 bars of integrated scheduling keep bounded snapshots and decisions', () => {
  const source = score(124, { harmony: 'full' })
  for (let bar = 0; bar < 10000; bar++) {
    source.prepare((bar + 2) * BAR)
    source.release(bar * BAR)
    const view = source.snapshot(bar * BAR)!
    if (view.retained > 2 || view.history.length + view.upcoming.length + view.phrases.length > 100 ||
      view.realised.Arpeggio!.events.length > 4) throw Error('Unbounded material')
  }
})

test('original M2c.2 response score and decisions stay identical', () => {
  const material = [77, 6, 124].map(seed => {
    const source = score(seed, { harmony: 'full' })
    source.prepare(64 * BAR)
    const view = source.snapshot(64 * BAR - 1)!
    return [source.range(0, 64 * BAR), view.history, view.phrases]
  })
  expect(createHash('sha256').update(JSON.stringify(material)).digest('hex')).toBe('77fe3d27bdb335bff669add4c7ddcf516eab45077cf732f1df4c0c9c24f77ad5')
})
