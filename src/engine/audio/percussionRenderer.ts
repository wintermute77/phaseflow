import { Gain, Filter, MembraneSynth, NoiseSynth, Waveform, immediate } from 'tone'
import type { Occurrence } from '../core/pattern'

export const amplitude = (db: number) => db <= -60 ? 0 : 10 ** (db / 20)

export function createRenderer(volume: number) {
  const nodes: { dispose(): unknown }[] = []
  function own<T extends { dispose(): unknown }>(node: T) {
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
    const master = own(new Gain(amplitude(volume))).connect(gate)
    const channel = (gain: number) => own(new Gain(gain)).connect(master)
    const kick = own(new MembraneSynth({
      pitchDecay: .035, octaves: 3.3,
      envelope: { attack: .002, decay: .32, sustain: 0, release: .03 },
    })).connect(channel(.58))
    const hat = own(new NoiseSynth({
      envelope: { attack: .002, decay: .055, sustain: 0 },
    })).connect(own(new Filter(7200, 'highpass')).connect(channel(.13)))
    const backbeat = own(new NoiseSynth({
      envelope: { attack: .006, decay: .145, sustain: 0 },
    })).connect(own(new Filter(1850, 'bandpass')).connect(channel(.19)))

    return {
      play({ part, velocity }: Occurrence, time: number) {
        switch (part.instrument) {
          case 'kick': kick.triggerAttack(52, time, velocity); break
          case 'hat': hat.triggerAttack(time, velocity); break
          case 'backbeat': backbeat.triggerAttack(time, velocity); break
        }
      },
      level() {
        let peak = 0
        for (const sample of meter.getValue()) peak = Math.max(peak, Math.abs(sample))
        return peak
      },
      setVolume(db: number) {
        master.gain.linearRampTo(amplitude(db), .03, immediate())
      },
      async close() {
        try {
          if (gate.context.state === 'running') {
            gate.gain.linearRampTo(0, .015, immediate())
            // Only resource cleanup waits on a JS timer. The fade runs on the audio clock.
            await new Promise(resolve => setTimeout(resolve, 25))
          }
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
