import { expect, test, type Page } from '@playwright/test'
import { setTimeout as delay } from 'node:timers/promises'
import { launchNativeChrome } from './nativeVisibility'
import { monitorOutput } from './outputMonitor'
import { observeSession, read } from './trial'
import { study } from '../src/engine/arrangement/study'
import { BAR } from '../src/engine/core/musicalTime'

test('64-bar arrangement, including hidden playback', async ({ baseURL }) => {
  test.setTimeout(165000)
  const { browser, cleanup } = await launchNativeChrome(true)
  const errors: string[] = []
  try {
    const context = await browser.newContext()
    const players: { seed: number; page: Page }[] = []
    for (const seed of [696873512, 77, 124]) {
      const page = await context.newPage()
      page.on('pageerror', e => errors.push(e.message))
      await observeSession(page)
      await monitorOutput(page)
      await page.goto(baseURL + '/?arrangement=study&seed=' + seed)
      await page.bringToFront()
      await expect(page.getByLabel('Arpeggio rhythm')).toHaveValue('strict')
      await expect(page.getByLabel('Tempo (BPM)')).toHaveValue('124')
      await page.getByRole('button', { name: 'Start', exact: true }).click()
      await expect(page.getByRole('status')).toHaveText('playing')
      players.push({ seed, page })
    }
    // Chrome can open more than one window. Require a real hidden player, regardless of tab order.
    const visibility = () => Promise.all(players.map(p => p.page.evaluate(() => document.hidden)))
    await expect.poll(visibility).toContain(true)
    await Promise.all(players.map(async ({ page, seed }) => {
      const hidden = await page.evaluate(() => document.hidden)
      const sections = new Set<string>()
      const started = Date.now()
      let previous = 0, previousSignal = 0
      while (Date.now() - started < 135000) {
        const r = await read(page)
        expect(r.context).toBe('running')
        const section = r.arrangement!.section
        sections.add(section.intent)
        expect(section.intent).toBe(study.sections.find(s => r.tick < s.end)?.intent ?? 'Sustain')
        expect(r.committedThrough).toBeLessThanOrEqual(r.preparedThrough!)
        expect(r.composition!.retained).toBeLessThanOrEqual(3)
        if (r.completedBars > previous) {
          expect(r.signalSamples).toBeGreaterThan(previousSignal)
          previousSignal = r.signalSamples
          previous = r.completedBars
        }
        if (r.completedBars >= 64) {
          if (hidden) expect(await page.evaluate(() => document.hidden)).toBe(true)
          console.log({ seed, hidden, bars: r.completedBars, events: r.completedUnique,
            minimumLead: r.minMs, maxActive: r.maximum, peak: r.peak, mixPeak: r.mixPeak, automation: r.automation })
          expect(r.completedBars).toBe(64)
          expect(r.expected).toBe(r.completedUnique)
          expect(r.missed + r.late + r.duplicates + r.lateRefills).toBe(0)
          expect(r.automation).toMatchObject({ registered: 10, delivered: 10, completed: 10, late: 0, missed: 0 })
          expect(r.maximum).toBeLessThan(60)
          expect(r.mixPeak).toBeLessThan(.8)
          expect(r.peak).toBeLessThan(1)
          expect(r.peak).toBeGreaterThan(0)
          expect([...sections]).toEqual(study.sections.map(s => s.intent))
          expect(r.through).toBeGreaterThanOrEqual(64 * BAR)
          return
        }
        await delay(450)
      }
      throw Error('Study did not reach 64 complete bars')
    }))
    // Hidden tabs may have no animation frames. Activate the same Stop handler
    // without waiting for a visibility change or pointer actionability checks.
    await Promise.all(players.map(async ({ page, seed }) => {
      await page.getByRole('button', { name: 'Stop', exact: true }).dispatchEvent('click', {}, { timeout: 5000 })
      await expect(page.getByRole('status')).toHaveText('idle')
      await expect.poll(() => page.evaluate(() => window.outputPeak())).toBe(0)
      expect((await read(page)).active).toBe(0)
      console.log('Stopped and silent', seed)
    }))
    expect(errors).toEqual([])
  } finally {
    await cleanup()
  }
})
