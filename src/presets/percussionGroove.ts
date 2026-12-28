import { BAR, STEP } from '../engine/core/musicalTime'
import { definePreset, type Part } from '../engine/core/pattern'

const hit = (step: number, velocity: number) => ({ kind: 'hit' as const, tick: step * STEP, velocity })

export const groove: readonly Part[] = [
  {
    id: 'Kick', role: 'Rhythmic anchor', instrument: 'kick',
    pattern: { length: BAR, events: [hit(0, 1), hit(4, .92), hit(8, .96), hit(12, .92)] },
  },
  {
    id: 'Hat', role: 'Subdivision', instrument: 'hat',
    pattern: {
      length: 2 * BAR,
      events: [
        hit(2, .68), hit(6, .86), hit(10, .72), hit(14, .9),
        hit(18, .66), hit(22, .82), hit(26, .74), hit(30, .88), hit(31, .32),
      ],
    },
  },
  {
    id: 'Backbeat', role: 'Backbeat', instrument: 'backbeat',
    pattern: { length: BAR, events: [hit(4, .75), hit(12, .85)] },
  },
]

export const reference = definePreset({
  id: 'reference', name: 'Percussion Reference', length: 2 * BAR, parts: groove,
})
