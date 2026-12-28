import { useMemo } from 'react'
import { BAR, STEP } from '../engine/core/musicalTime'
import { occurrences, type Preset } from '../engine/core/pattern'
import { audible, type Mix } from '../engine/playback/mix'
import type { PlaybackController } from '../engine/playback/playbackController'

const steps = Array.from({ length: 32 }, (_, i) => i)
const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const pitch = (midi: number) => names[midi % 12] + String(Math.floor(midi / 12) - 1)

type Props = {
  preset: Preset
  mix: Mix
  bar: number
  step: number
  player: () => PlaybackController | null
}

export function Rack({ preset, mix, bar, step, player }: Props) {
  const bars = preset.length / BAR
  const current = (bar - 1) % bars
  const first = current - current % 2
  const hits = useMemo(() => occurrences(preset.parts, first * BAR, (first + 2) * BAR), [preset, first])
  return (
    <>
      <h2>Instrument rack <span>Phrase · bar {current + 1} of {bars}</span></h2>
      <div className="phrase" aria-label="Phrase progress">
        {Array.from({ length: bars }, (_, i) =>
          <span key={i} aria-current={current === i ? 'step' : undefined}
            className={i >= first && i < first + 2 ? 'preview' : ''}>{i + 1}</span>)}
      </div>
      <div className="rackHeader">
        <span>Bars {first + 1}–{first + 2} · 4/4</span>
        {preset.id === 'deep' && <>
          <label><input type="checkbox" checked={mix.ducking}
            onChange={e => player()?.setEffect('ducking', e.target.checked)} />Bass ducking</label>
          <label><input type="checkbox" checked={mix.echoes}
            onChange={e => player()?.setEffect('echoes', e.target.checked)} />Chord echoes</label>
        </>}
        <button onClick={() => player()?.resetMix()}>Reset mix</button>
      </div>
      {preset.parts.map(part => {
        const { id } = part
        const channel = mix.channels[id]
        if (!channel) return null
        const length = (part.sourceLength ?? part.pattern.length) / BAR
        const events = hits.filter(h => h.part === part)
        const offset = first * BAR
        return (
          <div key={id} className="track" data-audible={audible(mix, id)}>
            <div className="identity">
              <strong>{id}</strong> <span>{part.role}</span>
              <small>{part.instrument} · {length} {length === 1 ? 'bar' : 'bars'}</small>
            </div>
            <div className="sequence">
              <div className="steps" role="img" aria-label={id + ' on steps ' +
                events.map(h => (h.tick - offset) / STEP + 1).join(', ')}>
                {steps.map(i => {
                  const tick = offset + i * STEP
                  const hit = events.find(h => h.tick === tick)
                  const sustained = events.some(h => h.kind === 'note' && h.tick < tick && tick < h.tick + h.duration)
                  return <i key={i} className={i === step ? 'cursor' : ''}
                    style={hit || sustained ? { backgroundColor: 'rgb(161 243 207 / ' + (hit?.velocity ?? .23) + ')' } : undefined} />
                })}
              </div>
              {events.some(h => h.kind === 'note') && <div className="notes">
                {steps.map(i => {
                  const notes = events.filter(h => h.tick === offset + i * STEP && h.kind === 'note')
                  return notes.length > 0 && <span key={i}>{i+1} · {notes.map(n =>
                    n.kind === 'note' && pitch(n.midi) + '×' + n.duration / STEP).join(' ')}</span>
                })}
              </div>}
            </div>
            <div className="audition">
              <button aria-label={'Mute ' + id} aria-pressed={channel.mute}
                onClick={() => player()?.setChannel(id, { mute: !channel.mute })}>M</button>
              <button aria-label={'Solo ' + id} aria-pressed={channel.solo}
                onClick={() => player()?.setChannel(id, { solo: !channel.solo })}>S</button>
              <input aria-label={id + ' trim'} type="range" min="-24" max="6" value={channel.trim}
                onChange={e => player()?.setChannel(id, { trim: e.target.valueAsNumber })} />
              <span>{channel.trim} dB</span>
            </div>
          </div>
        )
      })}
      <p className="legend">M mute · S solo · Notes show step, pitch × duration in sixteenths.</p>
    </>
  )
}
