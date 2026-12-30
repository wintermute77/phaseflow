import { BAR } from '../core/musicalTime'
import { occurrences, type Occurrence, type Part } from '../core/pattern'

export const TRIAL_START = 4 * BAR
export const TRIAL_END = TRIAL_START + 64 * BAR
const identity = (event: Occurrence) => [event.tick, event.instanceId ?? event.part.id, event.revision ?? 0, event.index].join('/')

// Close bars against the immediate audio clock, never against the lookahead cursor.
export class Diagnostics {
  private nextBar: number
  private seen = new Map<number, Set<string>>()
  private leads: number[] = []
  private sum = 0
  private minimum = Infinity
  private counts = {
    expected: 0, observed: 0, completedUnique: 0, missed: 0, duplicates: 0, late: 0, atRisk: 0,
    refills: 0, lateRefills: 0, mixPeak: 0, peak: 0, signalSamples: 0, completedBars: 0,
  }

  constructor(
    private parts: readonly Part[],
    private start = 0,
    private end = Infinity,
    private prepared?: (start: number, end: number) => readonly Occurrence[],
  ) {
    this.nextBar = start
  }

  record(event: Occurrence, leadMs: number) {
    if (event.tick < this.start || event.tick >= this.end) return false
    const bar = Math.floor(event.tick / BAR) * BAR
    const keys = this.seen.get(bar) ?? new Set<string>()
    const key = identity(event)
    const duplicate = keys.has(key)
    if (duplicate) this.counts.duplicates++
    if (bar >= this.nextBar) {
      keys.add(key)
      this.seen.set(bar, keys)
    }
    this.minimum = Math.min(this.minimum, leadMs)
    this.sum += leadMs
    this.leads[this.counts.observed++ % 1024] = leadMs
    if (leadMs <= 0) this.counts.late++
    else if (leadMs < 10) this.counts.atRisk++
    return !duplicate
  }

  refill(tick: number, late: boolean) {
    if (tick < this.start || tick >= this.end) return
    this.counts.refills++
    if (late) this.counts.lateRefills++
  }

  advance(tick: number, level: number, mix = 0) {
    if (tick >= this.start && tick < this.end) {
      this.counts.mixPeak = Math.max(this.counts.mixPeak, mix)
      this.counts.peak = Math.max(this.counts.peak, level)
      if (level > 0.00001) this.counts.signalSamples++
    }
    while (this.nextBar + BAR <= Math.min(tick, this.end)) {
      const keys = this.seen.get(this.nextBar)
      // Exclude lookahead callbacks for bars that have not finished sounding.
      this.counts.completedUnique += keys?.size ?? 0
      const expected = this.prepared?.(this.nextBar, this.nextBar + BAR) ??
        occurrences(this.parts, this.nextBar, this.nextBar + BAR)
      for (const event of expected) {
        this.counts.expected++
        if (!keys?.has(identity(event))) this.counts.missed++
      }
      this.seen.delete(this.nextBar)
      this.nextBar += BAR
      this.counts.completedBars++
    }
  }

  snapshot() {
    const samples = [...this.leads].sort((a, b) => a - b)
    const percentile = (p: number) => samples[Math.floor(samples.length * p)] ?? null
    return {
      ...this.counts, minMs: this.counts.observed ? this.minimum : null,
      meanMs: this.counts.observed ? this.sum / this.counts.observed : null,
      p05Ms: percentile(.05), medianMs: percentile(.5), sampleCount: samples.length,
    }
  }
}
