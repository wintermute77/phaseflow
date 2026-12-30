import { expect, test } from 'vitest'
import { generatedPreset } from '../../presets/deepGroove'
import { BAR, BEAT, STEP } from '../core/musicalTime'
import { Composition } from '../patterns/composition'
import { defaults } from '../patterns/percussion'
import { arrange, arrangementView, instanceId, participation, study, validatePlan } from './study'

function score(seed: number) {
  const preset = generatedPreset(seed, { ...defaults, harmony: 'full', arp: 'independent', voice: 'pluck', arpRhythm: 'strict' })
  return new Composition(preset, preset.initial)
}

test('Sections tile the study and Sustain continues indefinitely', () => {
  for (const section of study.sections) {
    expect(arrangementView(study, section.start).section).toEqual(section)
    expect(arrangementView(study, section.end - 1).section).toEqual(section)
  }
  const end = arrangementView(study, 10000 * BAR)
  expect(end.section.intent).toBe('Sustain')
  expect(end.next).toBeUndefined()
  expect(end.parts.every(p => p.state === 'present' && p.gain === 1)).toBe(true)
  const first = study.ramps[0]!
  expect(() => validatePlan({ ...study, sections: study.sections.slice(1) })).toThrow()
  expect(() => validatePlan({ ...study, ramps: [...study.ramps].reverse() })).toThrow()
  expect(() => validatePlan({ ...study, ramps: [first, { ...first, from: 1, to: 0 }] })).toThrow()
  expect(() => validatePlan({ ...study, ramps: [{ ...first, to: 1.1 }] })).toThrow()
})

test('gain ramps interpolate on exact half-open intervals and maintain their endpoints', () => {
  for (const { instanceId: id, tick, duration, from, to } of study.ramps) {
    const at = (t: number) => participation(study, id, t)
    expect(at(tick - 1).gain).toBe(from)
    expect(at(tick)).toMatchObject({ gain: from, target: to, state: to > from ? 'entering' : 'withdrawing' })
    expect(at(tick + duration / 2).gain).toBeCloseTo((from + to) / 2)
    expect(at(tick + duration)).toMatchObject({ gain: to, target: to })
  }
  expect(participation(study, 'Bass:1', 44 * BAR - BEAT / 2).gain).toBe(.5)
  expect(participation(study, 'Hat:1', 45 * BAR)).toMatchObject({ state: 'reduced', gain: 10 ** (-6/20) })
})

function absent(part: string, bar: number) {
  if (part === 'Backbeat') return bar < 9 || (bar >= 37 && bar < 53)
  if (part === 'Arpeggio') return bar < 13 || (bar >= 37 && bar < 57)
  return part === 'Bass' && bar >= 45 && bar < 49
}

test('100 seeds × 256 bars project only participating attacks without changing M2', { timeout: 60000 }, () => {
  for (let seed = 0; seed < 100; seed++) {
    const source = score(seed), reference = score(seed)
    for (let start = 0; start < 256 * BAR; start += 2 * BAR) {
      const end = start + 2 * BAR
      source.prepare(end)
      reference.prepare(end)
      const played = arrange(study, source.range(start, end))
      const expected = reference.range(start, end).filter(e => !absent(e.part.id, Math.floor(e.tick / BAR) + 1))
      if (played.length !== expected.length || played.filter(e => e.part.id === 'Kick').length !== 8)
        throw Error('Unexpected density or missing kick')
      for (const [i, event] of played.entries()) {
        const other = expected[i]!
        if (event.instanceId !== instanceId(other.part.id) || event.tick !== other.tick ||
            event.index !== other.index || event.revision !== other.revision || event.velocity !== other.velocity ||
            (event.kind === 'note' && (other.kind !== 'note' || other.midi !== event.midi || other.duration !== event.duration)))
          throw Error('Changed the score')
        if (event.part.id === 'Bass' && event.tick >= 48 * BAR &&
          participation(study, 'Bass:1', event.tick).gain !== 1) throw Error('Late bass return')
      }
      source.release(start)
      reference.release(start)
    }
  }
})

test('absent Parts accept commands, keep phase and give the same output across split and repeated reads', () => {
  const run = (stride: number) => {
    const source = score(696873512)
    const output = []
    for (let tick = 0; tick < 66 * BAR; tick += stride) {
      if (tick === 44 * BAR) {
        expect(source.command('Hold', 'Bass')?.tick).toBe(tick)
        expect(source.command('Vary', 'Bass')?.tick).toBe(tick)
      }
      if (tick === 46 * BAR) expect(source.command('Release', 'Bass')?.tick).toBe(tick)
      source.prepare(tick + stride)
      output.push(...arrange(study, source.range(tick, tick + stride)))
    }
    expect(source.snapshot(44 * BAR)?.tracks.Bass?.held).toBe(true)
    expect(source.snapshot(46 * BAR)?.tracks.Bass?.held).toBe(false)
    expect(output).toEqual(arrange(study, source.range(0, 66 * BAR)))
    const seam = source.range(43 * BAR + STEP, 49 * BAR + STEP)
    expect(arrange(study, seam)).toEqual(output.filter(e => e.tick >= 43 * BAR + STEP && e.tick < 49 * BAR + STEP))
    return output
  }
  expect(run(STEP)).toEqual(run(2 * BAR))
})

test('10,000 bars retain only live blocks and bounded decisions after the final return', () => {
  const source = score(124)
  for (let bar = 0; bar < 10000; bar++) {
    const tick = bar * BAR
    source.prepare(tick + 2 * BAR)
    source.release(tick)
    const view = source.snapshot(tick)!
    const events = source.range(tick, tick + BAR)
    const output = arrange(study, events)
    if (view.retained > 2 || view.history.length + view.upcoming.length + view.phrases.length > 100 ||
      (bar >= 64 && output.length !== events.length)) throw Error('Unbounded or repeating study')
  }
})
