import { expect, test as standard, type Page } from '@playwright/test'
import { execFile, execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { arch, cpus, platform, release, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import type { Reading } from '../src/engine/playback/playbackController'
import { launchNativeChrome } from './nativeVisibility'

const background = standard.extend({
  browser: [async ({}, use) => {
    const { browser, cleanup } = await launchNativeChrome()
    try { await use(browser) } finally { await cleanup() }
  }, { scope: 'worker' }],
})

const run = promisify(execFile)
const ignored = ['--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding', '--mute-audio']
standard.use({ headless: false, launchOptions: { args: ['--enable-automation'], ignoreDefaultArgs: ignored } })
standard.describe.configure({ timeout: 180_000 })

function workload() {
  const cwd = mkdtempSync(join(tmpdir(), 'phaseflow-load-'))
  const iterations: number[] = []
  const failures: string[] = []
  let stopped = false
  async function build() {
    try {
      for (const path of ['package.json', 'index.html', 'tsconfig.json', 'vite.config.ts',
        'playwright.config.ts', 'src', 'tests']) cpSync(path, join(cwd, path), { recursive: true })
      symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'), 'dir')
      while (!stopped) {
        iterations.push(Date.now())
        await run(resolve('node_modules/.bin/tsc'), ['--noEmit'], { cwd, timeout: 20000 })
        await run(resolve('node_modules/.bin/vite'), ['build'], { cwd, timeout: 20000 })
      }
    } catch (error) {
      failures.push(String(error))
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  }
  const task = build()
  return { iterations, failures, stop: () => { stopped = true; return task } }
}

async function read(page: Page): Promise<Reading> {
  return JSON.parse(await page.getByTestId('reading').textContent() ?? 'null')
}

function baseRevision() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return 'unversioned'
  }
}
const revision = baseRevision()
const hash = createHash('sha256')
for (const file of readdirSync('dist/assets').sort()) hash.update(readFileSync(join('dist/assets', file)))
const assets = hash.digest('hex')
const folder = resolve('test-results-history')
const deep = process.env.M1B === '1'
const preset = deep ? 'deep' : 'reference'
const bars = deep ? 32 : 64
const count = deep ? 526 : 672
const registrations = deep ? 263 : 21
const barMs = 240000 / 124

for (const mode of ['recurring', 'windows']) {
  for (const condition of ['foreground', 'background', 'load']) {
    const test = condition === 'background' ? background : standard
    test(mode + ' / ' + condition, async ({ page, browser, context }) => {
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      const cdp = await browser.newBrowserCDPSession()
      const flags = (await cdp.send('Browser.getBrowserCommandLine')).arguments
      expect(flags.filter(flag => ignored.includes(flag))).toEqual([])
      const visibility: { at: number; state: string }[] = []
      await page.exposeFunction('reportVisibility', (state: string, at: number) => visibility.push({ at, state }))
      await page.addInitScript(() => {
        const record = () => Reflect.get(window, 'reportVisibility')(document.visibilityState, Date.now())
        document.addEventListener('visibilitychange', record)
        document.addEventListener('DOMContentLoaded', record)
      })
      await page.goto('/')
      await page.bringToFront()
      const status = page.getByRole('status')
      const start = page.getByRole('button', { name: 'Start' })
      const stop = page.getByRole('button', { name: 'Stop' })
      await page.getByLabel('Preset').selectOption(preset)
      // Keep the measurement level consistent with the original trials.
      await page.getByRole('slider', { name: 'Volume' }).fill('-24')
      await page.getByLabel('Scheduling').selectOption(mode)
      await start.click()
      await expect(status).toHaveText('playing')
      const started = Date.now()
      const cover = condition === 'background' ? await context.newPage() : undefined
      if (cover) {
        await cover.setContent('<title>Phaseflow background trial</title><h1>Keep this tab active</h1>')
        await cover.bringToFront()
      }
      const required = cover ? 'hidden' : 'visible'
      const load = condition === 'load' ? workload() : undefined
      let finished = 0
      try {
        await expect.poll(() => visibility.at(-1)?.state).toBe(required)
        // Do not poll the hidden page. The application collects the trial after four warm-up bars on the audio clock.
        await delay(started + (bars + 5) * barMs - Date.now())
        finished = Date.now()
      } finally {
        await load?.stop()
        await cover?.close()
      }
      await page.bringToFront()
      await expect.poll(async () => (await read(page)).trial.completedBars, { timeout: 4000 }).toBe(bars)
      const before = await read(page)
      await stop.click()
      await expect(status).toHaveText('idle')
      const stopped = await read(page)
      await start.click()
      await expect.poll(async () => (await read(page))?.peak).toBeGreaterThan(0)
      const restart = await read(page)
      await stop.click()
      await expect(status).toHaveText('idle')
      const after = await read(page)
      const result = {
        revision, assets, preset, mode, condition, machine: cpus()[0]?.model, platform: [platform(), release(), arch()],
        browser: browser.version(), ignored, started, finished, visibility, tempo: 124, volume: -24,
        measuredSeconds: bars * barMs / 1000, iterations: load?.iterations, failures: load?.failures,
        before, stopped, restart, after, errors, listening: 'Pending',
      }
      mkdirSync(folder, { recursive: true })
      writeFileSync(join(folder, [started, mode, condition].join('-') + '.json'), JSON.stringify(result, null, 2))
      console.log(mode, condition, before.trial, 'max active', before.maximum, 'builds', load?.iterations.length)
      const transitions = visibility.filter(e => e.at <= finished)
      expect(transitions.filter(e => e.at <= started + 3 * barMs).at(-1)?.state).toBe(required)
      expect(transitions.at(-1)?.state).toBe(required)
      expect(transitions.filter(e => e.at > started + 3 * barMs && e.state !== required)).toEqual([])
      expect(finished - started).toBeLessThan((bars + 6) * barMs)
      expect(errors).toEqual([])
      if (load) {
        expect(load.failures).toEqual([])
        expect(load.iterations.length).toBeGreaterThan(1)
      }
      expect(before.trial).toMatchObject({
        expected: count, observed: count, late: 0, missed: 0, duplicates: 0,
        refills: mode === 'windows' ? bars : 0, lateRefills: 0,
      })
      expect(before.trial.minMs).toBeGreaterThan(0)
      expect(before.trial.mixPeak).toBeGreaterThan(0)
      if (deep) expect(before.trial.mixPeak).toBeLessThan(.6)
      expect(before.trial.peak).toBeGreaterThan(0)
      expect(before.trial.peak).toBeLessThan(.5012)
      if (mode === 'recurring') expect(before.active).toBe(registrations)
      expect(before.maximum).toBeLessThanOrEqual(mode === 'recurring' ? registrations : (deep ? 60 : 33))
      expect(stopped).toMatchObject({ active: 0, tick: 0, level: 0 })
      expect(restart.tick).toBeLessThan(384)
      expect(after.active).toBe(0)
    })
  }
}
