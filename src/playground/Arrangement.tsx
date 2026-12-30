import { BAR } from '../engine/core/musicalTime'
import { participation, study, type ArrangementView } from '../engine/arrangement/study'
import type { Reading } from '../engine/playback/playbackController'

const bars = Array.from({ length: 64 }, (_, i) => i)
const level = (gain: number) => gain === 0 ? '−∞' : (20 * Math.log10(gain)).toFixed(1)
const timeline = Object.keys(study.initial).map(id => {
  const part = id.split(':')[0]
  const cells = bars.map(i => participation(study, id as keyof typeof study.initial, (i + .5) * BAR))
  return { part, id, cells }
})

export function Arrangement({ view, reading }: { view: ArrangementView; reading?: Reading }) {
  const { section, next, plannedThrough } = view
  const tick = reading?.tick ?? 0
  const local = Math.floor((tick - section.start) / BAR) + 1
  const bar = reading ? Math.floor(tick / BAR) : -1
  return <section className="study" aria-label="Arrangement study">
    <h2>{section.intent} · bar {local}{next && ' / ' + (section.end - section.start) / BAR}
      <span>{next ? 'Next · ' + next.intent + ' at bar ' + (next.start / BAR + 1) : 'Continues beyond bar 64'}</span>
    </h2>
    <p>{section.purpose}</p>
    <div className="studyRow" aria-hidden="true">
      <span>Part</span><div className="studyScale">{[1,17,33,49].map(n => <span key={n}>{n}</span>)}</div>
      <span>Gain → target</span>
    </div>
    {timeline.map(({ part, id, cells }) => {
      const now = view.parts.find(p => p.id === id)!
      return <div className="studyRow" key={id}>
        <span>{part}<small>{now.state}</small></span>
        <div className="studyStrip" aria-label={part + ' participation'}>
          {cells.map((cell, i) => <i key={i} title={'Bar ' + (i+1) + ' · ' + cell.state}
            aria-current={i === bar ? 'step' : undefined} data-state={cell.state}
            style={{ opacity: .12 + .88 * cell.gain }} />)}
        </div>
        <span>{level(now.gain)} → {level(now.target)} dB</span>
      </div>
    })}
    <p>Brighter bars indicate higher arrangement gain. Amber marks fades.{bar >= 0 && bar < 64 && ' The outlined bar is playing.'}</p>
    <p>Committed through bar {(reading?.committedThrough ?? 0) / BAR} · Prepared through bar {(reading?.preparedThrough ?? 0) / BAR}
      {' · '}Study through bar {plannedThrough / BAR} · Fades completed {reading?.automation?.completed ?? 0}/{study.ramps.length}</p>
  </section>
}
