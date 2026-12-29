import type { Preset } from '../core/pattern'

export type Channel = { mute: boolean; solo: boolean; trim: number }
export type Mix = { channels: Record<string, Channel>; ducking: boolean; echoes: boolean; arpeggioEchoes: boolean }

export function defaultMix(preset: Preset): Mix {
  return {
    channels: Object.fromEntries(preset.parts.map(part => [part.id, { mute: false, solo: false, trim: 0 }])),
    ducking: true, echoes: true, arpeggioEchoes: true,
  }
}

export function audible(mix: Mix, id: string) {
  const channel = mix.channels[id]
  return !!channel && !channel.mute && (channel.solo || !Object.values(mix.channels).some(c => c.solo))
}

export function reconcileMix(previous: Mix, preset: Preset): Mix {
  const next = defaultMix(preset)
  for (const id of Object.keys(next.channels)) {
    const channel = previous.channels[id]
    if (channel) next.channels[id] = channel
  }
  next.ducking = previous.ducking
  next.echoes = previous.echoes
  if (next.channels.Arpeggio && previous.channels.Arpeggio) next.arpeggioEchoes = previous.arpeggioEchoes
  return next
}
