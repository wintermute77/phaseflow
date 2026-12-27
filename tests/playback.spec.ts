import { expect, test, type Page } from '@playwright/test'
import type { Reading } from '../src/engine/playback/playbackController'

// Observe the browser's destination independently of the session snapshot, including
// after the controller has disposed the renderer and reset its own level to zero.
declare global {
  interface Window {
    outputPeak: () => number
    interruptAudio: () => Promise<void>
  }
}

async function monitorOutput(page: Page) {
  await page.addInitScript(() => {
    const taps = new Map<BaseAudioContext, AnalyserNode>()
    AudioNode.prototype.connect = new Proxy(AudioNode.prototype.connect, {
      apply(connect, source: AudioNode, args: unknown[]) {
        const result = Reflect.apply(connect, source, args)
        if (args[0] === source.context.destination && source.context instanceof AudioContext) {
          const context = source.context
          const analyser = taps.get(context) ?? context.createAnalyser()
          analyser.fftSize = 8192
          taps.set(context, analyser)
          Reflect.apply(connect, source, [analyser])
          window.interruptAudio = () => context.suspend()
        }
        return result
      },
    })
    window.outputPeak = () => {
      let peak = 0
      for (const analyser of taps.values()) {
        const samples = new Float32Array(analyser.fftSize)
        analyser.getFloatTimeDomainData(samples)
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
      }
      return peak
    }
  })
}

async function reading(page: Page): Promise<Reading | null> {
  return JSON.parse(await page.getByTestId('reading').textContent() ?? 'null')
}

for (const mode of ['recurring', 'windows']) {
  test(mode + ' plays, silences, restarts and reloads idle', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await monitorOutput(page)
    await page.goto('/')
    const status = page.getByRole('status')
    const start = page.getByRole('button', { name: 'Start' })
    const stop = page.getByRole('button', { name: 'Stop' })
    const tempo = page.getByLabel('Tempo (BPM)')
    const volume = page.getByRole('slider')
    await expect(status).toHaveText('idle')
    expect(await reading(page)).toBeNull()
    await page.getByLabel('Scheduling').selectOption(mode)
    await tempo.selectOption('150')
    await volume.fill('-6')
    await start.click()
    await expect(status).toHaveText('playing')
    await expect(tempo).toBeDisabled()
    await expect.poll(async () => (await reading(page))?.completedBars, { timeout: 10000 }).toBeGreaterThanOrEqual(3)
    const run = await reading(page)
    expect(run?.peak).toBeGreaterThan(0)
    expect(run?.peak).toBeLessThan(.5012)
    expect(run?.missed).toBe(0)
    expect(run?.duplicates).toBe(0)
    expect(run?.observed).toBeGreaterThan(30)
    if (mode === 'windows') expect(run?.refills).toBeGreaterThanOrEqual(3)
    await expect.poll(() => page.evaluate(() => window.outputPeak())).toBeGreaterThan(0)
    await volume.fill('-60')
    await expect.poll(async () => (await reading(page))?.level).toBe(0)
    await volume.fill('-24')
    for (let i = 0; i < 3; i++) {
      await stop.click()
      await expect(status).toHaveText('idle')
      expect(await reading(page)).toMatchObject({ active: 0, tick: 0, level: 0 })
      await expect.poll(() => page.evaluate(() => window.outputPeak())).toBe(0)
      await start.click()
      await expect.poll(async () => (await reading(page))?.peak).toBeGreaterThan(0)
      expect((await reading(page))?.tick).toBeLessThan(384)
    }
    await page.reload()
    await expect(status).toHaveText('idle')
    expect(await reading(page)).toBeNull()
    expect(errors).toEqual([])
  })
}

test('a suspended context requires a new gesture and recovers on retry', async ({ page }) => {
  await monitorOutput(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Start' }).click()
  await expect.poll(() => page.evaluate(() => window.outputPeak())).toBeGreaterThan(0)
  await page.evaluate(() => window.interruptAudio())
  await expect(page.getByRole('status')).toHaveText('error')
  await expect(page.getByRole('alert')).toContainText('interrupted')
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('status')).toHaveText('playing')
  await expect.poll(async () => (await reading(page))?.completedBars).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.getByRole('status')).toHaveText('idle')
})
