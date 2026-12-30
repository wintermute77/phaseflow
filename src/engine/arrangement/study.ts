import { BAR, BEAT, STEP, checkPosition } from '../core/musicalTime'
import type { Occurrence, PartInstanceId } from '../core/pattern'

export type SectionIntent = 'Establish' | 'Develop' | 'Reduce' | 'Breakdown' | 'Return' | 'Sustain'
export type Section = Readonly<{ intent: SectionIntent; start: number; end: number; purpose: string }>
export type Participation = 'absent' | 'entering' | 'present' | 'reduced' | 'withdrawing'
export type GainAutomation = Readonly<{
  instanceId: PartInstanceId; tick: number; duration: number; from: number; to: number
}>
export type ArrangementPlan = Readonly<{
  version: string
  sections: readonly Section[]
  initial: Readonly<Record<PartInstanceId, number>>
  ramps: readonly GainAutomation[]
}>

// IDs are session-local. Study retains one instance throughout each Part's absences.
export const instanceId = (part: string): PartInstanceId => `${part}:1`
const at = (bar: number) => (bar - 1) * BAR
const lighter = 10 ** (-6 / 20)
const ramp = (part: string, tick: number, duration: number, from: number, to: number): GainAutomation =>
  ({ instanceId: instanceId(part), tick, duration, from, to })

export function validatePlan(plan: ArrangementPlan) {
  let boundary = 0
  for (const section of plan.sections) {
    checkPosition(section.start)
    checkPosition(section.end)
    if (section.start !== boundary || section.end <= boundary) throw Error('Invalid Section boundary')
    boundary = section.end
  }
  if (plan.sections.at(-1)?.intent !== 'Sustain') throw Error('Missing Sustain')
  const validGain = (g: number) => g >= 0 && g <= 1
  if (!Object.values(plan.initial).every(validGain)) throw Error('Invalid initial gain')
  const gains = { ...plan.initial }
  const ends = new Map<PartInstanceId, number>()
  let previous = 0
  for (const { instanceId: id, tick, duration, from, to } of plan.ramps) {
    checkPosition(tick)
    checkPosition(duration)
    if (!duration || tick < previous || tick < (ends.get(id) ?? 0) || tick + duration > boundary ||
      gains[id] !== from || !validGain(to) || from === to) throw Error('Invalid gain instruction')
    gains[id] = to
    ends.set(id, tick + duration)
    previous = tick
  }
  if (!Object.values(gains).every(g => g === 1)) throw Error('Study must restore the complete groove')
  return plan
}

export const study = validatePlan({
  version: 'study-v1',
  sections: [
    { intent: 'Establish', start: 0, end: at(17), purpose: 'Introduce backbeat and pluck' },
    { intent: 'Develop', start: at(17), end: at(33), purpose: 'Let all six Parts settle' },
    { intent: 'Reduce', start: at(33), end: at(45), purpose: 'Make room around the chords' },
    { intent: 'Breakdown', start: at(45), end: at(49), purpose: 'Keep the pulse without bass' },
    { intent: 'Return', start: at(49), end: at(61), purpose: 'Restore bass, backbeat and pluck in stages' },
    { intent: 'Sustain', start: at(61), end: at(65), purpose: 'Keep the full groove evolving' },
  ],
  initial: { 'Kick:1': 1, 'Bass:1': 1, 'Hat:1': 1, 'Chords:1': 1, 'Arpeggio:1': 0, 'Backbeat:1': 0 },
  ramps: [
    ramp('Backbeat', at(9), STEP / 4, 0, 1),
    ramp('Arpeggio', at(13), 4 * BAR, 0, 1),
    ramp('Arpeggio', at(33), 4 * BAR, 1, 0),
    ramp('Backbeat', at(37) - STEP / 4, STEP / 4, 1, 0),
    ramp('Hat', at(41), 4 * BAR, 1, lighter),
    ramp('Bass', at(45) - BEAT, BEAT, 1, 0),
    ramp('Bass', at(49), STEP / 4, 0, 1),
    ramp('Hat', at(49), 4 * BAR, lighter, 1),
    ramp('Backbeat', at(53), STEP / 4, 0, 1),
    ramp('Arpeggio', at(57), 4 * BAR, 0, 1),
  ],
})

export function participation(plan: ArrangementPlan, id: PartInstanceId, tick: number) {
  let gain = plan.initial[id]
  if (gain === undefined) throw Error('Unknown Part Instance')
  let target = gain
  let state: Participation = gain === 0 ? 'absent' : 'present'
  for (const move of plan.ramps) {
    if (move.tick > tick) break
    if (move.instanceId !== id) continue
    target = move.to
    if (tick < move.tick + move.duration) {
      gain = move.from + (target - move.from) * (tick - move.tick) / move.duration
      state = target > move.from ? 'entering' : 'withdrawing'
      break
    }
    gain = target
    state = gain === 0 ? 'absent' : gain < 1 ? 'reduced' : 'present'
  }
  return { id, state, gain, target }
}

export function arrange(plan: ArrangementPlan, events: readonly Occurrence[]): Occurrence[] {
  const result: Occurrence[] = []
  for (const event of events) {
    const id = instanceId(event.part.id)
    if (participation(plan, id, event.tick).state !== 'absent') result.push({ ...event, instanceId: id })
  }
  return result
}

export function arrangementView(plan: ArrangementPlan, tick: number) {
  const index = plan.sections.findIndex(s => tick < s.end)
  const section = plan.sections[index] ?? plan.sections.at(-1)!
  const parts = Object.keys(plan.initial).map(id => participation(plan, id as PartInstanceId, tick))
  return {
    version: plan.version, section, next: index < 0 ? undefined : plan.sections[index + 1],
    plannedThrough: plan.sections.at(-1)!.end, parts,
  }
}
export type ArrangementView = ReturnType<typeof arrangementView>
