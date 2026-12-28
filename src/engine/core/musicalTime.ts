export const BEAT = 96
export const BAR = 4 * BEAT
export const STEP = BEAT / 4

export function checkPosition(tick: number) {
  if (!Number.isSafeInteger(tick) || tick < 0) throw new RangeError('Invalid musical position')
}

export function position(tick: number) {
  checkPosition(tick)
  return {
    bar: Math.floor(tick / BAR) + 1,
    beat: Math.floor((tick % BAR) / BEAT) + 1,
    step: Math.floor((tick % (2 * BAR)) / STEP),
  }
}

export function seconds(ticks: number, bpm: number) {
  return ticks * 60 / (BEAT * bpm)
}
