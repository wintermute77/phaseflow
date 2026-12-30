import { execFile, execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import type { Page } from '@playwright/test'
import type { Reading } from '../src/engine/playback/playbackController'

const run = promisify(execFile)
export const ignored = ['--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding', '--mute-audio']

export function workload(periodMs = 0, limit = Infinity) {
  const cwd = mkdtempSync(join(tmpdir(), 'phaseflow-load-'))
  const iterations: number[] = []
  const failures: string[] = []
  const durations: number[] = []
  const abort = new AbortController()
  let stopped = false
  async function build() {
    try {
      for (const path of ['package.json', 'index.html', 'tsconfig.json', 'vite.config.ts',
        'playwright.config.ts', 'src', 'tests']) cpSync(path, join(cwd, path), { recursive: true })
      symlinkSync(resolve('node_modules'), join(cwd, 'node_modules'), 'dir')
      while (!stopped && iterations.length < limit) {
        const started = Date.now()
        iterations.push(started)
        await run(resolve('node_modules/.bin/tsc'), ['--noEmit'], { cwd, timeout: 20000 })
        await run(resolve('node_modules/.bin/vite'), ['build'], { cwd, timeout: 20000 })
        durations.push(Date.now() - started)
        if (periodMs && iterations.length < limit) {
          await delay(started + periodMs - Date.now(), undefined, { signal: abort.signal })
        }
      }
    } catch (error) {
      if (stopped && error instanceof Error && error.name === 'AbortError') return
      failures.push(String(error))
    } finally {
      rmSync(cwd, { recursive: true, force: true })
    }
  }
  const task = build()
  return { iterations, durations, failures, stop: () => { stopped = true; abort.abort(); return task } }
}

// Read on demand from the bounded session snapshot even when React suspends hidden-tab refresh.
export async function observeSession(page: Page) {
  await page.addInitScript(() => {
    Reflect.set(window, '__phaseflowObserve', (read?: () => Reading) => Reflect.set(window, '__phaseflowRead', read))
  })
}

export async function read(page: Page): Promise<Reading> {
  const live = await page.evaluate(() => Reflect.get(window, '__phaseflowRead')?.())
  if (live) return live
  return JSON.parse(await page.getByTestId('reading').textContent() ?? 'null')
}

function baseRevision() {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return 'unversioned'
  }
}
export const revision = baseRevision()
const hash = createHash('sha256')
for (const file of readdirSync('dist/assets').sort()) hash.update(readFileSync(join('dist/assets', file)))
export const assets = hash.digest('hex')
export const folder = resolve('test-results-history')
