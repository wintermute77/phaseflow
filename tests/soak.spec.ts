import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { arch, cpus, platform, release } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { launchNativeChrome } from './nativeVisibility'
import { monitorOutput } from './outputMonitor'
import { assets, folder, ignored, observeSession, read, revision, workload } from './trial'

// Only aggregate the disposable browser tree. Do not retain unrelated process data.
function resources(pid: number) {
  const rows = execFileSync('ps', ['-axo', 'pid=,ppid=,%cpu=,rss='], { encoding: 'utf8' })
    .trim().split('\n').map(line => line.trim().split(/\s+/).map(Number))
  const tree = new Set([pid])
  let size
  do {
    size = tree.size
    for (const [id, parent] of rows) if (id && parent && tree.has(parent)) tree.add(id)
  } while (size !== tree.size)
  let cpu = 0
  let rss = 0
  for (const [id, , usage, kib] of rows) {
    if (!id || !tree.has(id)) continue
    cpu += usage ?? 0
    rss += kib ?? 0
  }
  if (!rss || !Number.isFinite(cpu)) throw Error('Chrome resource sample unavailable')
  return { at: Date.now(), processes: tree.size, cpu, rssMiB: rss / 1024 }
}

const preflight = process.env.SOAK_PREFLIGHT === '1'
const phrases = preflight ? 1 : 31
const duration = phrases * 16 * 240000 / 124
const [hide, load, restore] = preflight ? [4000, 12000, 24000] as const : [180000, 540000, 900000] as const
const period = preflight ? 3000 : 30000

for (const mode of ['recurring', 'windows']) {
  test(mode + ' Deep Groove soak', async ({ baseURL }) => {
    test.setTimeout(duration + 90000)
    const { browser, cleanup, pid } = await launchNativeChrome()
    const visibility: { state: string; at: number }[] = []
    const samples: ReturnType<typeof resources>[] = []
    const errors: string[] = []
    const phases: { name: string; at: number }[] = []
    const result: Record<string, unknown> = {
      mode, preflight, revision, assets, preset: 'deep', tempo: 124, volume: -12,
      browser: browser.version(), machine: cpus()[0]?.model, platform: [platform(), release(), arch()],
      duration, samples, errors, phases, visibility, listening: 'Pending',
    }
    const file = join(folder, [Date.now(), mode, preflight ? 'preflight' : 'soak'].join('-') + '.json')
    mkdirSync(folder, { recursive: true })
    const save = () => writeFileSync(file, JSON.stringify(result, null, 2))
    let builds: ReturnType<typeof workload> | undefined
    try {
      if (!pid || !baseURL) throw Error('Missing Chrome PID or preview URL')
      const cdp = await browser.newBrowserCDPSession()
      const flags = (await cdp.send('Browser.getBrowserCommandLine')).arguments
      expect(flags.filter(flag => ignored.includes(flag))).toEqual([])
      const context = await browser.newContext()
      const page = await context.newPage()
      page.on('pageerror', err => errors.push(err.message))
      page.on('crash', () => errors.push('Chrome renderer crashed'))
      await monitorOutput(page)
      await observeSession(page)
      await page.exposeFunction('reportVisibility', (state: string, at: number) => visibility.push({ state, at }))
      await page.addInitScript(() => {
        const record = () => Reflect.get(window, 'reportVisibility')(document.visibilityState, Date.now())
        document.addEventListener('visibilitychange', record)
        document.addEventListener('DOMContentLoaded', record)
      })
      await page.goto(baseURL)
      await page.bringToFront()
      const start = page.getByRole('button', { name: 'Start' })
      const status = page.getByRole('status')
      const output = () => page.evaluate(() => window.outputPeak())
      const stop = async () => {
        await page.getByRole('button', { name: 'Stop' }).click()
        await expect(status).toHaveText('idle')
        await expect.poll(output).toBe(0)
        const stopped = await read(page)
        expect(stopped).toMatchObject({ active: 0, tick: 0, level: 0 })
        return stopped
      }
      await expect(page.getByLabel('Preset')).toHaveValue('deep')
      await expect(page.getByLabel('Tempo (BPM)')).toHaveValue('124')
      await expect(page.getByLabel('Volume', { exact: true })).toHaveValue('-12')
      await page.getByLabel('Scheduling').selectOption(mode)
      await start.click()
      await expect(status).toHaveText('playing')
      const started = Date.now()
      result.started = started
      const phase = (name: string) => {
        phases.push({ name, at: Date.now() })
        console.log(mode, name, new Date().toISOString())
        save()
      }
      // Node owns workload timing. No hidden-page polling or UI-driven audio clock.
      let next = 0
      async function until(end: number) {
        while (next < end) {
          await delay(Math.max(0, started + next - Date.now()))
          const sample = resources(Number(pid))
          if (Math.abs(sample.at - started - next) > 5000) throw Error('Sampling interrupted')
          samples.push(sample)
          save()
          next += period
        }
        await delay(Math.max(0, started + end - Date.now()))
      }
      phase('foreground')
      await expect.poll(output).toBeGreaterThan(0)
      await until(hide)
      result.baseline = await read(page)
      const cover = await context.newPage()
      await cover.setContent('<title>Phaseflow soak</title><h1>Deep Groove · ' + mode + '</h1><p>Keep this tab selected during background playback.</p>')
      await cover.bringToFront()
      await expect.poll(() => visibility.at(-1)?.state).toBe('hidden')
      phase('background')
      await until(load)
      phase('background with builds')
      const cycles = (restore - load) / period
      builds = workload(period, cycles)
      result.builds = builds
      await until(restore)
      await builds.stop()
      await cover.close()
      await page.bringToFront()
      await expect.poll(() => visibility.at(-1)?.state).toBe('visible')
      phase('foreground recovery')
      await expect(status).toHaveText('playing')
      await expect.poll(async () => (await read(page)).completedBars).toBeGreaterThan(Math.floor(restore * 124 / 240000) - 3)
      result.recovery = await read(page)
      await until(duration)
      await expect.poll(async () => (await read(page)).completedBars, { intervals: [50] }).toBeGreaterThanOrEqual(phrases * 16)
      const before = await read(page)
      const finished = Date.now()
      Object.assign(result, { before, finished })
      await expect.poll(output).toBeGreaterThan(0)
      result.stopped = await stop()
      await start.click()
      await expect.poll(output).toBeGreaterThan(0)
      const restart = await read(page)
      result.restart = restart
      result.after = await stop()
      const changes = visibility.filter(v => v.at > started && v.at <= finished)
      expect(visibility.filter(v => v.at <= started).at(-1)?.state).toBe('visible')
      expect(changes.map(e => e.state)).toEqual(['hidden', 'visible'])
      expect(Math.abs((changes[0]?.at ?? 0) - started - hide)).toBeLessThan(3000)
      expect(Math.abs((changes[1]?.at ?? 0) - started - restore)).toBeLessThan(3000)
      expect(Math.abs(finished - started - duration)).toBeLessThan(2000)
      expect(builds.failures).toEqual([])
      expect(builds.durations).toHaveLength(cycles)
      expect(errors).toEqual([])
      expect(before).toMatchObject({
        context: 'running', expected: phrases * 263, completedUnique: phrases * 263,
        missed: 0, late: 0, duplicates: 0, lateRefills: 0, completedBars: phrases * 16,
        refills: mode === 'windows' ? phrases * 16 : 0,
      })
      expect(before.minMs).toBeGreaterThan(0)
      expect(before.peak).toBeGreaterThan(0)
      expect(before.peak).toBeLessThan(1)
      expect(before.maximum).toBeLessThanOrEqual(mode === 'windows' ? 60 : 263)
      if (mode === 'recurring') expect(before.active).toBe(263)
      expect(restart.tick).toBeLessThan(384)
      result.passed = true
      console.log(mode, before.completedUnique, 'events, min lead', before.minMs, 'ms, at risk', before.atRisk)
    } catch (error) {
      result.failure = String(error)
      throw error
    } finally {
      await builds?.stop()
      try { save() } finally { await cleanup() }
    }
  })
}
