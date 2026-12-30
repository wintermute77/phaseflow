import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { generatedPreset } from '../../presets/deepGroove'
import { BAR, STEP } from '../core/musicalTime'
import { Composition } from './composition'
import { initialIndependent, realiseIndependent } from './independentArpeggio'
import { defaults, type GrooveOptions } from './percussion'

function score(seed: number, options: Partial<GrooveOptions> = {}) {
  const preset = generatedPreset(seed, { ...defaults, harmony: 'full', arp: 'independent', voice: 'pluck', ...options })
  return new Composition(preset, preset.initial)
}

test('Current preserves the independent score and decisions before the rhythm comparison', () => {
  const material = [77, 6, 124].map(seed => {
    const source = score(seed)
    source.prepare(64 * BAR)
    const view = source.snapshot(64 * BAR - 1)!
    return [source.range(0, 64 * BAR), view.history, view.phrases]
  })
  expect(createHash('sha256').update(JSON.stringify(material)).digest('hex')).toBe('91aee08da2aefc0a8c4759f201286d9054ffc9dcd37ba92149a09efc4fa1c1fa')
})

const rhythms = ['current', 'strict', 'weighted'] as const

test('seed 77 exposes the timing difference within the 32-bar audition', () => {
  const passes = rhythms.map(arpRhythm => {
    const source = score(77, { arpRhythm })
    source.prepare(32 * BAR)
    const steps = source.range(0, 32 * BAR).filter(e => e.part.id === 'Arpeggio').map(e => e.tick / STEP)
    return steps
  })
  expect(passes[0]![0]).toBe(1)
  expect(passes[1]![0]).toBe(2)
  expect(passes[2]!.filter(s => s % 2).map(s => 1 + Math.floor(s / 16))).toEqual([14, 22])
})

test('a synthetic crowded ending falls back to the same cleared Pattern as Strict', () => {
  const state = initialIndependent(77)
  const idea = { ...state.idea, steps: [2, 6, 24, 26, 28] }
  // The third-last attack on 24 still allows a pickup at 27. At 26 it would collide.
  const seed = 77
  const tick = 12 * BAR
  expect(realiseIndependent({ ...state, idea }, 'weighted', seed, tick, false).ornament).toBe('pickup')
  const crowded = { ...state, idea: { ...idea, steps: [2, 6, 26, 28, 30] } }
  const result = realiseIndependent(crowded, 'weighted', seed, tick, false)
  expect(result.ornament).toBe('fallback')
  expect(result.pattern).toEqual(realiseIndependent(crowded, 'strict', seed, tick, false).pattern)
})

test('100 seeds × 256 bars per rhythm change only independent attacks', { timeout: 60000 }, () => {
  const positions = { current: [0,0,0,0], strict: [0,0,0,0], weighted: [0,0,0,0] }
  let eligible = 0, pickups = 0, fallback = 0, notes = 0
  for (let seed = 0; seed < 100; seed++) {
    const sources = rhythms.map(arpRhythm => score(seed, { arpRhythm }))
    let previous = false
    for (let bar = 0; bar < 256; bar += 2) {
      const start = bar * BAR, end = start + 2 * BAR
      const views = sources.map(source => {
        source.prepare(end)
        source.release(start)
        return source.snapshot(start)!
      })
      const original = views[0]!
      const base = original.realised.Arpeggio!.events
      const other = (s: Composition) => s.range(start, end).filter(e => e.part.id !== 'Arpeggio')
        .map(e => [e.part.id, e.tick, e.index, e.revision, e.velocity, e.kind === 'note' && [e.midi, e.duration]])
      const backing = JSON.stringify(other(sources[0]!))
      const strong = original.phrases.some(p => p.end === end && p.strong)
      const full = base.length === original.tracks.Arpeggio!.pattern.events.length
      if (full && !strong) eligible++
      notes += base.length
      for (const [i, rhythm] of rhythms.entries()) {
        const view = views[i]!
        const arp = view.arpeggio!
        const track = view.tracks.Arpeggio!
        const events = view.realised.Arpeggio!.events
        if (arp.mode !== 'independent' || arp.rhythm !== rhythm || events.length !== base.length ||
          track.revision !== original.tracks.Arpeggio!.revision ||
          JSON.stringify(arp.idea) !== JSON.stringify(original.arpeggio!.idea) ||
          (i && JSON.stringify(other(sources[i]!)) !== backing)) throw Error('Changed material')
        const pickup = arp.ornament === 'pickup'
        if (pickup && (rhythm !== 'weighted' || previous || !full || strong)) throw Error('Invalid pickup')
        if (pickup) pickups++
        if (arp.ornament === 'fallback') fallback++
        if (rhythm === 'weighted') {
          previous = pickup
          if (JSON.stringify(track) !== JSON.stringify(views[1]!.tracks.Arpeggio))
            throw Error('Temporary rhythm affected revision or drift')
        }
        const steps = events.map(e => e.tick / STEP)
        for (const [j,e] of events.entries()) {
          const b = base[j]!
          if (b.kind !== 'note' || e.kind !== 'note' || b.midi !== e.midi ||
            b.velocity !== e.velocity || b.duration !== e.duration) throw Error('Changed note')
          const step = steps[j]!
          const offbeat = step % 4
          positions[rhythm][offbeat] = positions[rhythm][offbeat]! + 1
          if (step + 4 > (strong ? 28 : 32)) throw Error('Echo clearance')
          if (rhythm === 'current') continue
          const landing = pickup && j === events.length - 1
          if (j && step - steps[j-1]! < (landing ? 1 : 2)) throw Error('Collision')
          if (landing) {
            if (offbeat || steps[j-1] !== step - 1) throw Error('Unresolved pickup')
          } else if (!pickup || j < events.length - 2) {
            if (step !== 2 * Math.ceil(b.tick / (2 * STEP))) throw Error('Unexpected grid position')
          }
        }
      }
    }
  }
  console.log({ positions, notes, eligible, pickups, fallback })
  expect(pickups / eligible).toBeGreaterThan(.30)
  expect(pickups / eligible).toBeLessThan(.37)
  expect(positions.weighted[1]).toBe(0)
  expect(positions.weighted[3]).toBe(pickups)
})

test('Response ignores all independent timing options', () => {
  function response(arpRhythm: GrooveOptions['arpRhythm']) {
    const s = score(77, { arp: 'response', arpRhythm })
    s.prepare(64 * BAR)
    return [s.range(0, 64 * BAR), s.snapshot(64 * BAR - 1)]
  }
  const current = response('current')
  expect(response('weighted')).toEqual(current)
  expect(response('strict')).toEqual(current)
})

test.each(rhythms)('%s replays Hold, Vary and Release at identical ticks across planning windows', arpRhythm => {
  function replay(stride: number) {
    const s = score(77, { arpRhythm })
    const events = []
    for (let start = 0; start < 40 * BAR; start += stride) {
      if (start === 2 * BAR) expect(s.command('Hold', 'Arpeggio')?.tick).toBe(start)
      if (start === 10 * BAR) expect(s.command('Vary', 'Arpeggio')?.tick).toBe(start)
      if (start === 24 * BAR) expect(s.command('Release', 'Arpeggio')?.tick).toBe(start)
      s.prepare(start + stride)
      events.push(...s.range(start, start + stride))
    }
    for (let bar = 2; bar < 24; bar += 2) {
      const v = s.snapshot(bar * BAR)!
      expect(v.tracks.Arpeggio).toMatchObject({ held: true, revision: bar < 10 ? 0 : 1 })
      expect(v.arpeggio).toMatchObject({ ornament: 'none' })
    }
    expect(s.snapshot(24 * BAR)?.tracks.Arpeggio?.held).toBe(false)
    return events
  }
  expect(replay(STEP)).toEqual(replay(2 * BAR))
})
