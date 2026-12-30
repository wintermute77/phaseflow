import { getContext, getTransport, start } from 'tone'
import { Composition } from '../patterns/composition'
import { BAR, BEAT } from '../core/musicalTime'
import { createRenderer } from '../audio/instrumentRack'
import type { Session } from '../playback/playbackController'
import { Scheduler, toTransportTicks, type Clock } from './scheduler'

export async function prepareTone(): Promise<Session> {
  const context = getContext()
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([start(), new Promise<never>((_, reject) => {
      timeout = setTimeout(() => reject(new Error('Audio activation timed out. Check browser permissions.')), 10000)
    })])
  } finally {
    clearTimeout(timeout)
  }
  if (context.state !== 'running') throw new Error('Audio activation failed. Check browser permissions.')

  const transport = getTransport()
  function guard(callback: (time: number) => void) {
    return (time: number) => {
      if (!running) return
      try {
        callback(time)
      } catch (error) {
        queueMicrotask(() => report(error))
      }
    }
  }
  const ticks = (tick: number) => toTransportTicks(tick, transport.PPQ) + 'i'
  const clock: Clock = {
    once: (tick, callback) => transport.scheduleOnce(guard(callback), ticks(tick)),
    repeat: (tick, interval, callback) => transport.scheduleRepeat(guard(callback), ticks(interval), ticks(tick)),
    clear: id => transport.clear(id),
    ticksAt: time => transport.getTicksAtTime(time) * BEAT / transport.PPQ,
    now: () => context.immediate(),
  }
  let renderer: ReturnType<typeof createRenderer> | undefined
  let running = false
  let level = 0
  let report: (error: unknown) => void
  let composition: Composition | undefined
  let scheduler: Scheduler | undefined
  const position = () => running ? Math.max(0, Math.floor(clock.ticksAt(clock.now()))) : 0
  function sample() {
    if (!running || !renderer) return
    try {
      level = renderer.level()
      scheduler?.advance(position(), level, renderer.mixLevel())
    } catch (error) {
      report(error)
    }
  }
  function onState() {
    if (running && context.state !== 'running') report(new Error('Audio interrupted. Press Retry to resume.'))
  }

  return {
    start(settings, fail) {
      report = fail
      if (settings.preset.initial) composition = new Composition(settings.preset, settings.preset.initial)
      scheduler = new Scheduler(clock, settings.preset, (event, time) => renderer?.play(event, time),
        settings.preset.id === 'deep' ? 36 * BAR : undefined, composition,
        settings.arrangement && { plan: settings.arrangement, automate: (move, time) => renderer?.automate(move, time) })
      renderer = createRenderer(settings)
      transport.bpm.value = settings.tempo
      running = true
      context.on('statechange', onState)
      scheduler.start(settings.mode)
      context.on('tick', sample)
      transport.start(context.now() + .05, 0)
    },
    command(action, part) { composition?.command(action, part) },
    setMix(mix) { renderer?.setMix(mix) },
    setVolume(db) { renderer?.setVolume(db) },
    read() {
      if (!scheduler) throw new Error('Session not initialised')
      const tick = position()
      return {
        ...scheduler.snapshot(tick), composition: running ? composition?.snapshot(tick) : undefined, tick, context: context.state,
        sampleRate: context.sampleRate, lookAhead: context.lookAhead, level,
      }
    },
    async close() {
      // A cancelled activation has no ownership of a later run's shared transport.
      if (!running) return
      running = false
      context.off('statechange', onState)
      context.off('tick', sample)
      scheduler?.dispose()
      transport.stop(clock.now())
      await renderer?.close()
      renderer = undefined
      level = 0
    },
  }
}
