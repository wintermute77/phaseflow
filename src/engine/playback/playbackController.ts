import type { Mode, Scheduler } from '../transport/scheduler'

type Status = 'idle' | 'preparing' | 'playing' | 'stopping' | 'error'
export type Settings = { tempo: number; volume: number; mode: Mode }
export type Reading = ReturnType<Scheduler['snapshot']> & {
  tick: number; context: string; sampleRate: number; lookAhead: number; level: number
}
export interface Session {
  start(settings: Settings, fail: (error: unknown) => void): void
  setVolume(db: number): void
  read(): Reading
  close(): Promise<void>
}
export type Prepare = () => Promise<Session>

export class PlaybackController {
  private status: Status = 'idle'
  private settings: Settings = { tempo: 124, volume: -24, mode: 'recurring' }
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
      ...this.settings, ...this.totals, status: this.status, message: this.message,
      log: this.log, sessionId: this.totals.starts, reading: this.session?.read() ?? this.previous,
    }
  }

  configure(tempo: number, mode: Mode) {
    if (this.disposed || !['idle', 'error'].includes(this.status)) return
    if (!Number.isInteger(tempo) || tempo < 100 || tempo > 150) return
    this.settings = { ...this.settings, tempo, mode }
    this.update()
  }

  setVolume(db: number) {
    if (this.disposed || !Number.isFinite(db)) return
    this.settings.volume = Math.max(-60, Math.min(-6, db))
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
