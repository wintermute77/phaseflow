import { reference } from '../../presets/percussionGroove'
import { expect, test, vi } from 'vitest'
import { PlaybackController, type Session } from './playbackController'
import { Scheduler, type Clock } from '../transport/scheduler'

function fake() {
  const clock: Clock = { repeat: vi.fn(), once: vi.fn(), clear: vi.fn(), ticksAt: vi.fn(), now: vi.fn() }
  const scheduler = new Scheduler(clock, reference, vi.fn())
  return {
    start: vi.fn<Session['start']>(),
    command: vi.fn(), setVolume: vi.fn(), setMix: vi.fn(),
    read: () => ({
      ...scheduler.snapshot(), context: 'running', sampleRate: 48000, lookAhead: .1, tick: 0, level: 0,
    }),
    close: vi.fn(async () => {}),
  }
}

test('preparation, playback and shutdown are idempotent and preserve settings', async () => {
  const audio = fake()
  const prepare = vi.fn(async () => audio)
  const player = new PlaybackController(prepare)
  expect(player.snapshot()).toMatchObject({status: 'idle', volume: -12, tempo: 124})
  player.configure(200, 'recurring')
  expect(player.snapshot().tempo).toBe(124)
  player.configure(132, 'windows')
  const pending = player.start()
  expect(player.snapshot().status).toBe('preparing')
  player.configure(140, 'recurring')
  await Promise.all([pending, player.start()])
  await player.start()
  expect(prepare).toHaveBeenCalledOnce()
  expect(audio.start).toHaveBeenCalledWith(expect.objectContaining({
    tempo: 132, volume: -12, mode: 'windows',
  }), expect.any(Function))
  player.setVolume(4)
  player.setVolume(-100)
  player.setVolume(NaN)
  expect(audio.setVolume.mock.calls).toEqual([[0], [-60]])
  await Promise.all([player.stop(), player.stop()])
  expect(audio.close).toHaveBeenCalledOnce()
  expect(player.snapshot()).toMatchObject({status: 'idle', stops: 1, reading: {tick: 0, active: 0}})
})

test.each(['stop', 'dispose'] as const)('%s invalidates late preparation', async command => {
  const stale = fake()
  const current = fake()
  let resolve!: (session: Session) => void
  const first = new Promise<Session>(done => { resolve = done })
  const player = new PlaybackController(vi.fn().mockReturnValueOnce(first).mockResolvedValue(current))
  const pending = player.start()
  await player[command]()
  await player.start()
  resolve(stale)
  await pending
  expect(stale.start).not.toHaveBeenCalled()
  expect(stale.close).toHaveBeenCalledOnce()
  expect(player.playing).toBe(command === 'stop')
  await player.dispose()
  expect(current.close).toHaveBeenCalledTimes(command === 'stop' ? 1 : 0)
})

test('failure, interruption, retry and stale error handling', async () => {
  const session = fake()
  const prepare = vi.fn().mockRejectedValueOnce(Error('denied')).mockResolvedValue(session)
  const player = new PlaybackController(prepare)
  await player.start()
  expect(player.snapshot()).toMatchObject({ status: 'error', errors: 1, message: 'Error: denied' })
  await player.start()
  const fail = session.start.mock.calls[0]?.[1]
  fail?.(Error('interrupted'))
  await vi.waitFor(() => expect(player.snapshot().status).toBe('error'))
  expect(session.close).toHaveBeenCalledOnce()
  await player.start()
  fail?.(Error('stale'))
  expect(player.playing).toBe(true)
  await player.dispose()
  await player.start()
  expect(player.playing).toBe(false)
})

test('bounds retained lifecycle messages and unsubscribes', async () => {
  const player = new PlaybackController(async () => fake())
  const observe = vi.fn()
  const off = player.subscribe(observe)
  for (let i = 0; i < 50; i++) {
    await player.start()
    await player.stop()
  }
  expect(player.snapshot().log).toHaveLength(100)
  off()
  observe.mockClear()
  await player.start()
  expect(observe).not.toHaveBeenCalled()
  await player.dispose()
})

test('a failed start closes its partially prepared session and permits retry', async () => {
  const broken = fake()
  broken.start.mockImplementation(() => { throw Error('cannot schedule') })
  const working = fake()
  const player = new PlaybackController(vi.fn().mockResolvedValueOnce(broken).mockResolvedValue(working))
  await player.start()
  expect(broken.close).toHaveBeenCalledOnce()
  expect(player.snapshot()).toMatchObject({status: 'error', errors: 1})
  await player.start()
  expect(working.start).toHaveBeenCalledOnce()
  await player.dispose()
})

test('ignores new start and stop requests while releasing a run', async () => {
  const audio = fake()
  let finish!: () => void
  audio.close.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve }))
  const player = new PlaybackController(async () => audio)
  await player.start()
  const shutdown = player.stop()
  await player.start()
  await player.stop()
  expect(audio.start).toHaveBeenCalledOnce()
  expect(audio.close).toHaveBeenCalledOnce()
  expect(player.snapshot().status).toBe('stopping')
  finish()
  await shutdown
  expect(player.snapshot().status).toBe('idle')
})

test('mix changes are live, survive restart and reset on a stopped preset change', async () => {
  const audio = fake()
  const player = new PlaybackController(async () => audio)
  player.configure(100, 'windows')
  player.setVolume(-20)
  await player.start()
  player.selectPreset('reference')
  expect(player.snapshot().preset.id).toBe('deep')
  player.setChannel('Hat', { trim: -50 })
  player.setChannel('Bass', { solo: true, trim: 50 })
  player.setChannel('Bass', { trim: NaN })
  player.setChannel('Unknown', { mute: true })
  player.setEffect('echoes', false)
  player.setEffect('ducking', false)
  const { mix } = player.snapshot()
  expect(mix.channels.Hat?.trim).toBe(-24)
  expect(mix.channels.Bass).toEqual({ mute: false, solo: true, trim: 6 })
  expect(mix.channels.Unknown).toBeUndefined()
  expect(audio.setMix).toHaveBeenLastCalledWith(mix)
  expect(mix).toMatchObject({ ducking: false, echoes: false })
  await player.stop()
  await player.start()
  expect(audio.start.mock.calls[1]?.[0].mix).toEqual(mix)
  player.resetMix()
  expect(player.snapshot().mix).toMatchObject({ ducking: true, echoes: true, channels: { Bass: { solo: false, trim: 0 } } })
  player.setChannel('Hat', { mute: true })
  await player.stop()
  player.selectPreset('reference')
  expect(player.snapshot()).toMatchObject({
    preset: { id: 'reference' }, tempo: 100, mode: 'windows', volume: -20,
    mix: { channels: { Hat: { mute: false } } },
  })
  expect(player.snapshot().mix.channels.Bass).toBeUndefined()
})

test('seed, mode, mix and command ownership across a generated restart', async () => {
  const audio = fake()
  const player = new PlaybackController(async () => audio)
  player.selectPreset('generated')
  player.configure(120, 'recurring')
  player.setSeed(0)
  player.setSeed(-1)
  player.command('Hold')
  expect(audio.command).not.toHaveBeenCalled()
  await player.start()
  player.setSeed(99)
  player.command('Hold')
  player.setChannel('Bass', { mute: true })
  await player.restart()
  expect(player.snapshot()).toMatchObject({
    mode: 'windows', seed: 0, tempo: 120, mix: { channels: { Bass: { mute: true } } },
  })
  expect(audio.command.mock.calls).toEqual([['Hold', 'Bass']])
  expect(audio.start.mock.calls[0]?.[0].preset.initial).toEqual(audio.start.mock.calls[1]?.[0].preset.initial)
  await player.stop()
  player.selectPreset('deep')
  player.configure(124, 'recurring')
  expect(player.snapshot().mode).toBe('recurring')
})

test('generated material reconciles channels without retaining an absent solo or resetting shared controls', () => {
  const player = new PlaybackController(async () => fake())
  player.selectPreset('generated')
  expect(player.snapshot().options).toMatchObject({
    harmony: 'full', voicing: 'mixed', arp: 'independent', voice: 'pluck', arpRhythm: 'strict',
  })
  const full = player.snapshot().options
  player.setEffect('arpeggioEchoes', false)
  player.setEffect('echoes', false)
  player.setChannel('Arpeggio', { solo: true, trim: -4 })
  player.setChannel('Chords', { trim: -2 })
  player.setVolume(-18)
  player.configure(130, 'windows')
  player.setSeed(6)
  expect(player.snapshot().mix.arpeggioEchoes).toBe(false)
  expect(player.snapshot().mix.channels.Arpeggio?.solo).toBe(true)
  player.configureGroove({ ...full, harmony: 'chords' })
  expect(player.snapshot().mix.channels.Arpeggio).toBeUndefined()
  player.configureGroove(full)
  expect(player.snapshot()).toMatchObject({
    volume: -18, tempo: 130,
    mix: { echoes: false, arpeggioEchoes: true, channels: {
      Arpeggio: { trim: 0, mute: false, solo: false }, Chords: { trim: -2 },
    } },
  })
})

test('Study takes the approved configuration and retains session controls across restarts', async () => {
  const first = fake(), second = fake()
  const player = new PlaybackController(vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second))
  player.selectPreset('generated')
  const original = player.snapshot().options
  const experimental = { ...original, harmony: 'authored' as const, phrasing: 'subtle' as const }
  player.configureGroove(experimental)
  player.setSeed(77)
  player.setChannel('Bass', { trim: -2 })
  player.setStudy(true)
  player.configureGroove(experimental)
  expect(player.snapshot()).toMatchObject({ options: original, seed: 77, arrangement: { version: 'study-v1' } })
  await player.start()
  player.setStudy(false)
  expect(player.snapshot().arrangement).toBeDefined()
  await player.restart()
  expect(second.start.mock.calls[0]![0]).toEqual(first.start.mock.calls[0]![0])
  await player.stop()
  player.setStudy(false)
  expect(player.snapshot().arrangement).toBeUndefined()
  expect(player.snapshot().mix.channels.Bass?.trim).toBe(-2)
  player.configureGroove(experimental)
  expect(player.snapshot().options).toEqual(experimental)
})
