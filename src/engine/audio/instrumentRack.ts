import { instanceId, type GainAutomation } from '../arrangement/study'
import {
  FeedbackDelay, Filter, Gain, Limiter, MembraneSynth, MonoSynth, NoiseSynth, PolySynth,
  Synth, Waveform, immediate,
} from 'tone'
import type { Occurrence, Part } from '../core/pattern'
import { BEAT, seconds } from '../core/musicalTime'
import type { Settings } from '../playback/playbackController'
import { audible, type Mix } from '../playback/mix'

const amplitude = (db: number) => db <= -60 ? 0 : 10 ** (db / 20)
const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

function peak(meter: Waveform) {
  let value = 0
  for (const sample of meter.getValue()) value = Math.max(value, Math.abs(sample))
  return value
}

type Own = <T extends { dispose(): unknown }>(node: T) => T
type Trigger = (event: Occurrence, time: number) => void

function voice(own: Own, part: Part, bus: Gain, tempo: number, reference: boolean): Trigger {
  const send = (gain: number) => own(new Gain(gain)).connect(bus)
  switch (part.instrument) {
    case 'kick': {
      const kick = own(new MembraneSynth({
        pitchDecay: reference ? .035 : .029, octaves: reference ? 3.3 : 2.8,
        envelope: { attack: .002, decay: reference ? .32 : .27, sustain: 0, release: .03 },
      })).connect(reference ? send(.58) : own(new Filter(3100, 'lowpass')).connect(send(.42)))
      return (event, time) => kick.triggerAttack(reference ? 52 : 50, time, event.velocity)
    }
    case 'hat':
    case 'backbeat': {
      const hat = part.instrument === 'hat'
      const filter = own(new Filter(hat ? 7200 : 1850, hat ? 'highpass' : 'bandpass'))
      filter.connect(send(hat ? (reference ? .13 : .095) : (reference ? .19 : .14)))
      const noise = own(new NoiseSynth({
        envelope: { attack: hat ? .002 : .006, decay: hat ? (reference ? .055 : .046) : (reference ? .145 : .12), sustain: 0 },
      })).connect(filter)
      return (event, time) => noise.triggerAttack(time, event.velocity)
    }
    case 'bass': {
      const bass = own(new MonoSynth({
        oscillator: { type: 'triangle' },
        envelope: { attack: .008, decay: .11, sustain: .66, release: .045 },
        filter: { type: 'lowpass', rolloff: -24, Q: .7 },
        filterEnvelope: { attack: .012, decay: .14, sustain: .18, release: .055, baseFrequency: 110, octaves: 2.2 },
      })).connect(send(.26))
      return (event, time) => {
        if (event.kind === 'note') bass.triggerAttackRelease(frequency(event.midi), seconds(event.duration, tempo), time, event.velocity)
      }
    }
    case 'pluck':
    case 'chords': {
      const pluck = part.instrument === 'pluck'
      const chords = own(new PolySynth(Synth, {
        oscillator: pluck ? { type: 'custom', partials: [1, .075, -.12, .025, .04] } : { type: 'triangle' },
        envelope: pluck ? { attack: .008, decay: .13, sustain: .05, release: .1 }
          : { attack: .025, decay: .17, sustain: .29, release: .34 },
      }))
      const melodic = part.id === 'Arpeggio'
      chords.maxPolyphony = melodic ? 4 : 6
      const level = pluck ? .115 : .085
      chords.connect(own(new Filter(pluck ? 2200 : 1450, 'lowpass')).connect(send(level * (melodic ? amplitude(-6) : 1))))
      return (event, time) => {
        if (event.kind === 'note') chords.triggerAttackRelease(frequency(event.midi), seconds(event.duration, tempo), time, event.velocity)
      }
    }
  }
}

function instance(own: Own, part: Part, sum: Gain, settings: Settings) {
  const { id, instrument } = part
  const gate = own(new Gain(Number(audible(settings.mix, id)))).connect(sum)
  const duck = instrument === 'bass' ? own(new Gain(1)).connect(gate) : undefined
  const trim = own(new Gain(amplitude(settings.mix.channels[id]?.trim ?? 0))).connect(duck ?? gate)
  const echo = id === 'Arpeggio' ? 'arpeggioEchoes' : 'echoes'
  let wet: Gain | undefined
  if (instrument === 'chords' || instrument === 'pluck') {
    wet = own(new Gain(settings.mix[echo] ? .24 : 0)).connect(gate)
    const delay = own(new FeedbackDelay({ delayTime: seconds(.75 * BEAT, settings.tempo), feedback: .26, wet: 1 }))
    trim.connect(delay)
    delay.connect(own(new Filter(1150, 'lowpass')).connect(wet))
  }
  // Arrangement affects the dry attack and the delay send. Existing echoes decay through the gate.
  const fade = settings.arrangement && own(new Gain(settings.arrangement.initial[instanceId(id)])).connect(trim)
  const inputBus = fade ?? trim
  const quieter = id === 'Arpeggio' && settings.preset.arpeggio?.mode === 'independent'
  const input = quieter ? own(new Gain(amplitude(-3))).connect(inputBus) : inputBus
  const play = voice(own, part, input, settings.tempo, settings.preset.id === 'reference')
  return {
    play,
    automate(move: GainAutomation, time: number) {
      if (!fade) throw Error('Missing arrangement gain')
      fade.gain.setValueAtTime(move.from, time)
      fade.gain.linearRampToValueAtTime(move.to, time + seconds(move.duration, settings.tempo))
    },
    cancel(time: number) { fade?.gain.cancelScheduledValues(time) },
    dip(time: number) {
      duck?.gain.linearRampTo(amplitude(-5), .006, time)
      duck?.gain.linearRampToValueAtTime(1, time + .156)
    },
    update(mix: Mix, time: number, ducking: boolean) {
      gate.gain.linearRampTo(Number(audible(mix, id)), .015, time)
      trim.gain.linearRampTo(amplitude(mix.channels[id]?.trim ?? 0), .03, time)
      wet?.gain.linearRampTo(mix[echo] ? .24 : 0, .03, time)
      if (!ducking) duck?.gain.linearRampTo(1, .015, time)
    },
  }
}

export function createRenderer(settings: Settings) {
  const nodes: { dispose(): unknown }[] = []
  const own: Own = node => {
    nodes.push(node)
    return node
  }
  function dispose() {
    for (const node of nodes.reverse()) node.dispose()
    nodes.length = 0
  }
  try {
    const gate = own(new Gain(1)).toDestination()
    const meter = own(new Waveform(2048))
    gate.connect(meter)
    const master = own(new Gain(amplitude(settings.volume))).connect(gate)
    const sum = own(new Gain(1))
    const mixMeter = own(new Waveform(2048))
    sum.connect(mixMeter)
    sum.connect(own(new Limiter(-2)).connect(master))
    const { parts } = settings.preset
    const channels = new Map(parts.map(part => [instanceId(part.id), instance(own, part, sum, settings)]))
    const bass = parts.filter(p => p.instrument === 'bass')
    let mix = settings.mix
    return {
      automate(move: GainAutomation, time: number) {
        const channel = channels.get(move.instanceId)
        if (!channel) throw Error('Missing automation target')
        channel.automate(move, time)
      },
      play(event: Occurrence, time: number) {
        const { id, instrument } = event.part
        if (instrument === 'kick' && mix.ducking && audible(mix, id)) {
          for (const part of bass) channels.get(instanceId(part.id))?.dip(time)
        }
        channels.get(event.instanceId ?? instanceId(id))?.play(event, time)
      },
      level: () => peak(meter),
      mixLevel: () => peak(mixMeter),
      setMix(next: Mix) {
        mix = next
        const time = immediate()
        const ducking = mix.ducking && parts.some(p => p.instrument === 'kick' && audible(mix, p.id))
        for (const channel of channels.values()) channel.update(mix, time, ducking)
      },
      setVolume(db: number) {
        master.gain.linearRampTo(amplitude(db), .03, immediate())
      },
      async close() {
        if (!nodes.length) return
        try {
          if (gate.context.state === 'running') {
            gate.gain.linearRampTo(0, .015, immediate())
            await new Promise(resolve => setTimeout(resolve, 25))
          }
          const now = immediate()
          for (const channel of channels.values()) channel.cancel(now)
        } finally {
          dispose()
        }
      },
    }
  } catch (error) {
    dispose()
    throw error
  }
}
