import type { Preset } from '../core/pattern'

export type Channel = { mute: boolean; solo: boolean; trim: number }
export type Mix = { channels: Record<string, Channel>; ducking: boolean; echoes: boolean }

export function defaultMix(preset: Preset): Mix {
  return {
    channels: Object.fromEntries(preset.parts.map(part => [part.id, { mute: false, solo: false, trim: 0 }])),
    ducking: true, echoes: true,
  }
}

export function audible(mix: Mix, id: string) {
  const channel = mix.channels[id]
  return !!channel && !channel.mute && (channel.solo || !Object.values(mix.channels).some(c => c.solo))
}
