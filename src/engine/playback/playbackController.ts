import { study, type ArrangementPlan } from '../arrangement/study'
import type { Action } from '../patterns/bass'
import type { CompositionView, GeneratedPart, GeneratedPreset } from '../patterns/composition'
import { deepGroove, generatedPreset, presets } from '../../presets/deepGroove'
import { defaultMix, reconcileMix, type Mix, type Channel } from './mix'
import { defaults, type GrooveOptions } from '../patterns/percussion'
import type { Mode, Scheduler } from '../transport/scheduler'

type Status = 'idle' | 'preparing' | 'playing' | 'stopping' | 'error'
export type Settings = {
  tempo: number
  volume: number
  mode: Mode
  arrangement?: ArrangementPlan
  preset: GeneratedPreset
  mix: Mix
  seed: number
}
export type Reading = ReturnType<Scheduler['snapshot']> & {
  composition?: CompositionView
  tick: number; context: string; sampleRate: number; lookAhead: number; level: number
}
export interface Session {
  start(settings: Settings, fail: (error: unknown) => void): void
  command(action: Action, part?: GeneratedPart): void
  setMix(mix: Mix): void
  setVolume(db: number): void
  read(): Reading
  close(): Promise<void>
}
export type Prepare = () => Promise<Session>

const accepted: GrooveOptions = {
  ...defaults, harmony: 'full', arp: 'independent', voice: 'pluck', arpRhythm: 'strict',
}

export class PlaybackController {
  private options = accepted
  private status: Status = 'idle'
  private settings: Settings = {
    seed: 124, tempo: 124, volume: -12, mode: 'recurring',
    preset: deepGroove, mix: defaultMix(deepGroove),
  }
  private session?: Session
  private previous?: Reading
  private generation = 0
  private disposed = false
  private message = ''
  private log: string[] = []
  private totals = { starts: 0, stops: 0, errors: 0 }
  private listeners = new Set<() => void>()

  constructor(private prepare: Prepare) {}

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private update(entry?: string) {
    if (entry) this.log = [new Date().toISOString().slice(11, 23) + '  ' + entry, ...this.log].slice(0, 100)
    for (const listener of this.listeners) listener()
  }

  get playing() { return this.status === 'playing' }

  snapshot() {
    return {
      ...this.settings, options: this.options, ...this.totals, status: this.status, message: this.message,
      log: this.log, sessionId: this.totals.starts, reading: this.session?.read() ?? this.previous,
    }
  }

  configure(tempo: number, mode: Mode) {
    if (this.disposed || !['idle', 'error'].includes(this.status)) return
    if (!Number.isInteger(tempo) || tempo < 100 || tempo > 150) return
    this.settings = { ...this.settings, tempo, mode: this.settings.preset.initial ? 'windows' : mode }
    this.update()
  }

  selectPreset(id: string) {
    if (id === this.settings.preset.id || this.disposed || !['idle', 'error'].includes(this.status)) return
    const preset = id === 'generated' ? generatedPreset(this.settings.seed, this.options) : presets.find(p => p.id === id)
    if (!preset) return
    this.settings = { ...this.settings, preset, arrangement: undefined, mix: defaultMix(preset),
      mode: id === 'generated' ? 'windows' : this.settings.mode }
    this.previous = undefined
    this.update('Selected ' + preset.name)
  }

  setSeed(seed: number) {
    if (this.disposed || !['idle', 'error'].includes(this.status) || !this.settings.preset.initial) return
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return
    const preset = generatedPreset(seed, this.options)
    this.settings = { ...this.settings, seed, preset, mix: reconcileMix(this.settings.mix, preset) }
    this.previous = undefined
    this.update()
  }

  setStudy(enabled: boolean) {
    if (this.disposed || !['idle', 'error'].includes(this.status) || !this.settings.preset.initial) return
    if (enabled) this.options = accepted
    this.settings = { ...this.settings, arrangement: enabled ? study : undefined }
    this.setSeed(this.settings.seed)
  }

  configureGroove(options: GrooveOptions) {
    if (this.settings.arrangement) return
    if (this.disposed || !['idle', 'error'].includes(this.status) || !this.settings.preset.initial) return
    this.options = options.drums === 'fixed'
      ? { ...defaults, drums: 'fixed', phrasing: 'subtle' }
      : options.fills === 'independent' ? options : { ...options, phrasing: 'subtle' }
    this.setSeed(this.settings.seed)
  }

  command(action: Action, part: GeneratedPart = 'Bass') {
    if (!this.playing || !this.settings.preset.initial) return
    this.session?.command(action, part)
    this.update()
  }

  async restart() {
    if (!this.playing) return
    await this.stop()
    if (this.status === 'idle') await this.start()
  }

  private apply(mix: Mix) {
    if (this.disposed) return
    this.settings = { ...this.settings, mix }
    this.session?.setMix(mix)
    this.update()
  }

  setChannel(id: string, patch: Partial<Channel>) {
    const { mix } = this.settings
    if (!Object.hasOwn(mix.channels, id)) return
    const next = { ...mix.channels[id], ...patch }
    if (next.trim === undefined || !Number.isFinite(next.trim)) return
    const channel = { mute: !!next.mute, solo: !!next.solo, trim: Math.max(-24, Math.min(6, next.trim)) }
    this.apply({ ...mix, channels: { ...mix.channels, [id]: channel } })
  }

  setEffect(effect: 'ducking' | 'echoes' | 'arpeggioEchoes', enabled: boolean) {
    this.apply({ ...this.settings.mix, [effect]: enabled })
  }

  resetMix() {
    this.apply(defaultMix(this.settings.preset))
  }

  setVolume(db: number) {
    if (this.disposed || !Number.isFinite(db)) return
    this.settings.volume = Math.max(-60, Math.min(0, db))
    this.session?.setVolume(this.settings.volume)
    this.update()
  }

  async start() {
    if (this.disposed || !['idle', 'error'].includes(this.status)) return
    const generation = ++this.generation
    this.status = 'preparing'
    this.message = ''
    this.previous = undefined
    this.totals.starts++
    this.update('Preparing audio')
    try {
      const session = await this.prepare()
      if (generation !== this.generation) return await session.close()
      this.session = session
      session.start({ ...this.settings }, error => {
        if (generation === this.generation) void this.finish(error)
      })
      if (generation !== this.generation) return
      this.status = 'playing'
      this.update('Playing · ' + this.settings.mode + ' · ' + this.settings.tempo + ' BPM')
    } catch (error) {
      if (generation === this.generation) await this.finish(error ?? 'Audio preparation failed')
    }
  }

  stop() {
    return this.finish()
  }

  private async finish(error?: unknown) {
    if (this.status === 'idle' || this.status === 'stopping') return
    this.generation++
    this.status = 'stopping'
    this.totals.stops++
    const session = this.session
    this.session = undefined
    this.update('Stopping')
    if (session) {
      try {
        await session.close()
        this.previous = session.read()
      } catch (failure) {
        error = failure
      }
    }
    this.status = error === undefined ? 'idle' : 'error'
    this.message = error === undefined ? '' : String(error)
    if (this.message) this.totals.errors++
    this.update(this.message || 'Stopped')
  }

  dispose() {
    this.disposed = true
    this.listeners.clear()
    return this.stop()
  }
}
