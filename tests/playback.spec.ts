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
    const volume = page.getByRole('slider', { name: 'Volume' })
    await expect(status).toHaveText('idle')
    expect(await reading(page)).toBeNull()
    await page.getByLabel('Scheduling').selectOption(mode)
    await tempo.selectOption('150')
    await expect(volume).toHaveValue('-12')
    await volume.fill('0')
    await start.click()
    await expect(status).toHaveText('playing')
    await expect(tempo).toBeDisabled()
    await expect.poll(async () => (await reading(page))?.completedBars, { timeout: 10000 }).toBeGreaterThanOrEqual(3)
    const run = await reading(page)
    expect(run?.peak).toBeGreaterThan(0)
    expect(run?.peak).toBeLessThan(.8)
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

test('audition gates silence dry and wet output, reset live and switch presets when stopped', async ({ page }) => {
  test.setTimeout(45000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await monitorOutput(page)
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const output = () => page.evaluate(() => window.outputPeak())
  const preset = page.getByLabel('Preset')
  const trim = page.getByLabel('Bass trim')
  await expect(preset).toHaveValue('deep')
  await page.getByLabel('Tempo (BPM)').selectOption('100')
  await button('Solo Bass').click()
  await button('Start').click()
  await expect(preset).toBeDisabled()
  await expect.poll(output).toBeGreaterThan(.0001)
  await trim.fill('-12')
  await button('Solo Chords').click()
  await button('Mute Bass').click()
  await page.getByLabel('Bass ducking').uncheck()
  await page.getByLabel('Chord echoes').uncheck()
  await expect(page.getByLabel('Chord echoes')).not.toBeChecked()
  await page.getByLabel('Chord echoes').check()
  // Wait for a fresh chord attack after the old bass has left the analyser.
  await expect.poll(async () => (await reading(page))?.tick).toBeGreaterThan(420)
  await expect.poll(output, { timeout: 8000, intervals: [50] }).toBeGreaterThan(.0001)
  await button('Mute Chords').click()
  await expect.poll(output).toBe(0)
  await button('Reset mix').click()
  await expect(trim).toHaveValue('0')
  await expect(page.getByLabel('Bass ducking')).toBeChecked()
  await expect.poll(output).toBeGreaterThan(.0001)
  await button('Stop').click()
  await expect.poll(output).toBe(0)
  // Stop with a chord and its delay still sounding, then verify silence
  // past the next dotted-eighth echo using the independent destination tap.
  await button('Solo Chords').click()
  await button('Start').click()
  await expect.poll(output, { intervals: [50] }).toBeGreaterThan(.0001)
  await button('Stop').click()
  await expect.poll(output).toBe(0)
  await page.waitForTimeout(550)
  expect(await output()).toBe(0)
  await preset.selectOption('reference')
  await expect(trim).toHaveCount(0)
  await expect(page.getByLabel('Tempo (BPM)')).toHaveValue('100')
  await button('Start').click()
  await expect.poll(output).toBeGreaterThan(.0001)
  expect((await reading(page))?.active).toBe(21)
  await button('Stop').click()
  await expect.poll(output).toBe(0)
  await preset.selectOption('deep')
  await expect(trim).toHaveValue('0')
  expect(errors).toEqual([])
})
