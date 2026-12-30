import { study } from '../arrangement/study'
import { defaults } from '../patterns/percussion'
import { beforeEach, expect, test, vi } from 'vitest'
import { occurrences } from '../core/pattern'
import { BAR } from '../core/musicalTime'
import { deepGroove, generatedPreset } from '../../presets/deepGroove'
import { defaultMix } from '../playback/mix'
import type { Settings } from '../playback/playbackController'
import { createRenderer } from './instrumentRack'

const graph = vi.hoisted(() => {
  const nodes: Node[] = []
  class Node {
    outputs: Node[] = []
    gain = { setValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(), linearRampTo: vi.fn(), linearRampToValueAtTime: vi.fn() }
    triggerAttack = vi.fn()
    triggerAttackRelease = vi.fn()
    dispose = vi.fn()
    context = { state: 'suspended' }
    constructor() { nodes.push(this) }
    toDestination() { return this }
    connect(output: Node) {
      if (nodes.length === graph.failAt) throw Error('connection failed')
      this.outputs.push(output)
      return this
    }
  }
  class Drum extends Node {}
  class Bass extends Node {}
  class Delay extends Node {}
  class Chords extends Node {}
  return { nodes, Node, Drum, Bass, Delay, Chords, failAt: -1 }
})

vi.mock('tone', () => ({
  Gain: graph.Node, Filter: graph.Node, Waveform: graph.Node, Limiter: graph.Node,
  MonoSynth: graph.Bass, PolySynth: graph.Chords, Synth: graph.Node, MembraneSynth: graph.Drum,
  FeedbackDelay: graph.Delay, NoiseSynth: graph.Node, immediate: () => 1,
}))

beforeEach(() => {
  graph.nodes.length = 0
  graph.failAt = -1
})

const settings: Settings = { seed: 124, preset: deepGroove, mix: defaultMix(deepGroove), tempo: 120, volume: -24, mode: 'recurring' }

test('separate instances of the same Instrument have independent voices, trim and gates', async () => {
  const kick = deepGroove.parts.find(p => p.instrument === 'kick')!
  const preset = { ...deepGroove, parts: [kick, { ...kick, id: 'Other' }] }
  const mix = defaultMix(preset)
  const rack = createRenderer({ ...settings, preset, mix })
  const [one, two] = graph.nodes.filter(n => n instanceof graph.Drum)
  const event = occurrences(preset.parts, 0, 1)[0]!
  rack.play(event, 2)
  expect(one?.triggerAttack).toHaveBeenCalledWith(50, 2, 1)
  expect(two?.triggerAttack).not.toHaveBeenCalled()
  const trim = (n: typeof one) => n?.outputs[0]?.outputs[0]?.outputs[0]
  expect(trim(one)).not.toBe(trim(two))
  mix.channels.Kick!.solo = true
  mix.channels.Other!.trim = -6
  rack.setMix(mix)
  expect(trim(two)?.gain.linearRampTo).toHaveBeenCalledWith(10 ** (-6/20), .03, 1)
  expect(trim(two)?.outputs[0]?.gain.linearRampTo).toHaveBeenLastCalledWith(0, .015, 1)
  mix.channels.Other!.solo = true
  mix.channels.Kick!.mute = true
  rack.setMix(mix)
  expect(trim(two)?.outputs[0]?.gain.linearRampTo).toHaveBeenLastCalledWith(1, .015, 1)
  expect(trim(one)?.outputs[0]?.gain.linearRampTo).toHaveBeenLastCalledWith(0, .015, 1)
  await rack.close()
  await rack.close()
  for (const node of graph.nodes) expect(node.dispose).toHaveBeenCalledOnce()
})

test('precise start, bass duration, simultaneous chord voices, ducking and wet bypass', async () => {
  const rack = createRenderer(settings)
  const events = occurrences(deepGroove.parts, 0, BAR)
  for (const event of events) rack.play(event, 2 + event.tick / 192)
  const bass = graph.nodes.find(n => n instanceof graph.Bass)
  expect(bass?.triggerAttackRelease).toHaveBeenCalledWith(55, .375, 2.25, .91)
  const notes = graph.nodes.find(n => n instanceof graph.Chords)?.triggerAttackRelease.mock.calls
  expect(notes?.map(call => call.slice(1))).toEqual(Array(3).fill([.25, 2.75, .68]))
  const duck = bass?.outputs[0]?.outputs[0]?.outputs[0]?.gain
  expect(duck?.linearRampTo).toHaveBeenCalledWith(10 ** (-5/20), .006, 2)
  expect(duck?.linearRampToValueAtTime).toHaveBeenCalledWith(1, 2.156)
  const mix = defaultMix(deepGroove)
  mix.channels.Kick!.mute = true
  mix.echoes = false
  rack.setMix(mix)
  expect(duck?.linearRampTo).toHaveBeenLastCalledWith(1, .015, 1)
  const wet = graph.nodes.find(n => n instanceof graph.Delay)?.outputs[0]?.outputs[0]
  expect(wet?.gain.linearRampTo).toHaveBeenLastCalledWith(0, .03, 1)
  rack.play(events[0]!, 4)
  mix.channels.Kick!.mute = false
  mix.ducking = false
  rack.setMix(mix)
  rack.play(events[0]!, 5)
  expect(duck?.linearRampToValueAtTime).toHaveBeenCalledTimes(4)
  await rack.close()
})

test('a partial graph failure disposes every node allocated so far', () => {
  graph.failAt = 12
  expect(() => createRenderer(settings)).toThrow('connection failed')
  expect(graph.nodes).toHaveLength(12)
  for (const node of graph.nodes) expect(node.dispose).toHaveBeenCalledOnce()
})

test.each(['chords', 'pluck'] as const)('Arpeggio with %s owns a second synth, trim, echo return and gate', async instrument => {
  const chord = deepGroove.parts.find(p => p.id === 'Chords')!
  const arp = { ...chord, id: 'Arpeggio', instrument }
  const preset = { ...deepGroove, parts: [chord, arp] }
  const mix = defaultMix(preset)
  const rack = createRenderer({ ...settings, preset, mix })
  const voices = graph.nodes.filter(n => n instanceof graph.Chords)
  const delays = graph.nodes.filter(n => n instanceof graph.Delay)
  expect(voices).toHaveLength(2)
  expect(delays).toHaveLength(2)
  const trim = (voice: typeof graph.nodes[number]) => voice.outputs[0]!.outputs[0]!.outputs[0]!
  const wet = (index: number) => delays[index]!.outputs[0]!.outputs[0]!
  for (const [i,voice] of voices.entries()) {
    expect(trim(voice).outputs[1]).toBe(delays[i])
    expect(trim(voice).outputs[0]).toBe(wet(i).outputs[0])
  }
  expect(wet(0).outputs[0]).not.toBe(wet(1).outputs[0])
  rack.play(occurrences([arp], 0, BAR)[0]!, 3)
  expect(voices[1]!.triggerAttackRelease).toHaveBeenCalledOnce()
  expect(voices[0]!.triggerAttackRelease).not.toHaveBeenCalled()
  mix.channels.Arpeggio!.solo = true
  mix.channels.Arpeggio!.trim = -3
  mix.echoes = false
  rack.setMix(mix)
  expect(wet(0).gain.linearRampTo).toHaveBeenLastCalledWith(0, .03, 1)
  expect(wet(1).gain.linearRampTo).toHaveBeenLastCalledWith(.24, .03, 1)
  expect(wet(0).outputs[0]!.gain.linearRampTo).toHaveBeenLastCalledWith(0, .015, 1)
  expect(wet(1).outputs[0]!.gain.linearRampTo).toHaveBeenLastCalledWith(1, .015, 1)
  expect(trim(voices[1]!).gain.linearRampTo).toHaveBeenLastCalledWith(10 ** (-3/20), .03, 1)
  expect(trim(voices[0]!).gain.linearRampTo).toHaveBeenLastCalledWith(1, .03, 1)
  mix.arpeggioEchoes = false
  mix.echoes = true
  rack.setMix(mix)
  expect(wet(0).gain.linearRampTo).toHaveBeenLastCalledWith(.24, .03, 1)
  expect(wet(1).gain.linearRampTo).toHaveBeenLastCalledWith(0, .03, 1)
  await rack.close()
  for (const node of graph.nodes) expect(node.dispose).toHaveBeenCalledOnce()
})

test('arrangement ramps precede echo sends and stay independent of live gates, trim and ducking', async () => {
  const preset = generatedPreset(124, { ...defaults, harmony: 'full', arp: 'independent', voice: 'pluck', arpRhythm: 'strict' })
  const mix = defaultMix(preset)
  const rack = createRenderer({ ...settings, preset, mix, arrangement: study })
  const fade = study.ramps[2]!
  rack.automate(fade, 5)
  const stage = graph.nodes.find(n => n.gain.setValueAtTime.mock.calls.length)!
  expect(stage.gain.setValueAtTime).toHaveBeenCalledWith(1, 5)
  expect(stage.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0, 13)
  const trim = stage.outputs[0]!
  expect(trim.outputs[1]).toBeInstanceOf(graph.Delay)
  const wet = trim.outputs[1]!.outputs[0]!.outputs[0]!
  expect(wet.outputs[0]).toBe(trim.outputs[0])
  mix.channels.Arpeggio = { trim: -5, solo: true, mute: true }
  mix.ducking = false
  rack.setMix(mix)
  expect(trim.gain.linearRampTo).toHaveBeenCalledWith(10 ** (-5/20), .03, 1)
  expect(trim.outputs[0]!.gain.linearRampTo).toHaveBeenCalledWith(0, .015, 1)
  expect(stage.gain.linearRampTo).not.toHaveBeenCalled()
  expect(stage.gain.linearRampToValueAtTime).toHaveBeenCalledOnce()
  expect(stage.gain.cancelScheduledValues).not.toHaveBeenCalled()
  await rack.close()
  expect(stage.gain.cancelScheduledValues).toHaveBeenCalledOnce()
  for (const node of graph.nodes) expect(node.dispose).toHaveBeenCalledOnce()
})
