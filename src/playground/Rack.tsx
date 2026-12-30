import { instanceId, type ArrangementView } from '../engine/arrangement/study'
import { BAR, STEP } from '../engine/core/musicalTime'
import { occurrences, type Preset } from '../engine/core/pattern'
import { generatedPart, type CompositionView } from '../engine/patterns/composition'
import { audible, type Mix } from '../engine/playback/mix'
import type { PlaybackController } from '../engine/playback/playbackController'

const steps = Array.from({ length: 32 }, (_, i) => i)
const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const pitch = (midi: number) => names[midi % 12] + String(Math.floor(midi / 12) - 1)

type Props = {
  arrangement?: ArrangementView
  hidden: boolean
  composition?: CompositionView
  seed: number
  preset: Preset
  mix: Mix
  bar: number
  step: number
  player: () => PlaybackController | null
}

export function Rack({ arrangement, hidden, preset, mix, bar, step, player, composition, seed }: Props) {
  const bars = preset.length / BAR
  const current = (bar - 1) % bars
  const first = current - current % 2
  const offset = (bar - 1 - (bar - 1) % 2) * BAR
  const phrases = composition?.phrases.filter(d => d.end > (bar - 1 - current) * BAR && d.end <= (bar - 1 - current + bars) * BAR)
  const decision = phrases?.find(d => d.end === offset + 2 * BAR)
  return (
    <>
      <h2>Instrument rack {!hidden && <span>Phrase · bar {current + 1} of {bars}</span>}</h2>
      {!hidden && <div className="phrase" aria-label="Phrase progress">
        {Array.from({ length: bars }, (_, i) =>
          <span key={i} title={phrases?.find(d => (d.end / BAR - 1) % bars === i && Object.keys(d.edits).length)?.kind}
            aria-current={current === i ? 'step' : undefined}
            className={i >= first && i < first + 2 ? 'preview' : ''}>{i + 1}</span>)}
      </div>}
      <div className="rackHeader">
        {!hidden && <span>Bars {first + 1}–{first + 2} · 4/4
          {decision && Object.keys(decision.edits).length > 0 && ' · ' + decision.kind}</span>}
        {preset.id !== 'reference' && <>
          <label><input type="checkbox" checked={mix.ducking}
            onChange={e => player()?.setEffect('ducking', e.target.checked)} />Bass ducking</label>
          <label><input type="checkbox" checked={mix.echoes}
            onChange={e => player()?.setEffect('echoes', e.target.checked)} />Chord echoes</label>
        </>}
        {mix.channels.Arpeggio && <label><input type="checkbox" checked={mix.arpeggioEchoes}
          onChange={e => player()?.setEffect('arpeggioEchoes', e.target.checked)} />Arpeggio echoes</label>}
        <button onClick={() => player()?.resetMix()}>Reset mix</button>
      </div>
      {preset.parts.map(part => {
        const { id } = part
        const channel = mix.channels[id]
        if (!channel) return null
        const participation = arrangement?.parts.find(p => p.id === instanceId(id))
        const length = (part.sourceLength ?? part.pattern.length) / BAR
        const voice = generatedPart(id)
        const track = voice && composition?.tracks[voice]
        const pattern = voice && composition?.realised[voice] || track?.pattern || part.pattern
        const events = occurrences([{ ...part, pattern }], offset, offset + 2 * BAR)
        const pending = composition?.pending.filter(c => c.part === id) ?? []
        const next = composition?.upcoming.find(d => d.part === id)
        const age = bar - 1 - (track?.changed ?? 0) / BAR
        return (
          <div key={id} className="track" data-audible={audible(mix, id) && (hidden || participation?.state !== 'absent')}>
            <div className="identity">
              <strong>{id}</strong>{!hidden && participation && <small>{participation.state === 'absent' ? 'Absent · Pattern only' : participation.state}</small>} <span>{part.role}</span>
              <small>{part.instrument === 'pluck' ? 'Warm pluck' : part.instrument} · {length} {length === 1 ? 'bar' : 'bars'}</small>
            </div>
            {!hidden && <div className="sequence">
              <div className="steps" role="img" aria-label={id + ' on steps ' +
                events.map(h => (h.tick - offset) / STEP + 1).join(', ')}>
                {steps.map(i => {
                  const tick = offset + i * STEP
                  const hit = events.find(h => h.tick === tick)
                  const sustained = events.some(h => h.kind === 'note' && h.tick < tick && tick < h.tick + h.duration)
                  return <i key={i} data-gesture={voice && voice !== 'Chords' && voice !== 'Arpeggio' && decision?.edits[voice]?.includes((tick % pattern.length) / STEP)}
                    data-changed={track?.decision.changedSteps.includes((offset / STEP + i) % (length * BAR / STEP))} className={i === step ? 'cursor' : ''}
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
            </div>}
            <div className="audition">
              <button aria-label={'Mute ' + id} aria-pressed={channel.mute}
                onClick={() => player()?.setChannel(id, { mute: !channel.mute })}>M</button>
              <button aria-label={'Solo ' + id} aria-pressed={channel.solo}
                onClick={() => player()?.setChannel(id, { solo: !channel.solo })}>S</button>
              <input aria-label={id + ' trim'} type="range" min="-24" max="6" value={channel.trim}
                onChange={e => player()?.setChannel(id, { trim: e.target.valueAsNumber })} />
              <span>{channel.trim} dB</span>
            </div>
            {!hidden && voice && track && composition && <div className="evolution">
              <button aria-label={(track.held ? 'Release ' : 'Hold ') + id} aria-pressed={track.held}
                disabled={pending.some(c => c.action !== 'Vary') ||
                  next?.actions.some(a => a !== 'Vary')}
                onClick={() => player()?.command(track.held ? 'Release' : 'Hold', voice)}>
                {track.held ? 'Release' : 'Hold'}
              </button>
              <button aria-label={'Vary ' + id} disabled={pending.some(c => c.action === 'Vary')}
                onClick={() => player()?.command('Vary', voice)}>Vary</button>
              <span>{id} #{seed} · r{track.revision} · Cycle {Math.ceil(bar / length)}
                {' · '}Bar {(bar - 1) % length + 1}/{length}</span>
              {composition.harmony && (voice === 'Chords' || voice === 'Bass' || voice === 'Arpeggio') &&
                <span>{composition.harmony.chord} · bass {pitch(composition.harmony.anchor)}</span>}
              {voice === 'Arpeggio' && composition.arpeggio && <span>{composition.arpeggio.idea.contour}
                {' · '}{composition.arpeggio.outcome}
                {composition.arpeggio.mode === 'independent' && <> · {composition.arpeggio.rhythm}
                  {composition.arpeggio.ornament === 'pickup' && ' · Pickup'}</>}</span>}
              <span>{track.decision.reason} · {age} {age === 1 ? 'bar' : 'bars'} since change</span>
                <small>{next && 'Bar ' + (next.tick / BAR + 1) + ' · ' + next.change +
                  (next.actions.length ? ' (' + next.actions.join(', ') + ')' : '') + '   /   '}
                  {pending.length ? pending.map(c => c.action).join(' + ') : 'Next command'} · bar {(composition.boundaries[id] ?? 0) / BAR + 1}
                </small>
            </div>}
          </div>
        )
      })}
      {!hidden && <p className="legend">M mute · S solo · Notes show step, pitch × duration in sixteenths.
        {preset.id === 'generated' && ' Amber marks Pattern edits. Lilac marks temporary Phrase edits.'}</p>}
    </>
  )
}
