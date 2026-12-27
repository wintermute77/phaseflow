import { useEffect, useRef, useState } from 'react'
import { BAR, position, STEP } from '../engine/core/musicalTime'
import { occurrences } from '../engine/core/pattern'
import { PlaybackController, type Prepare } from '../engine/playback/playbackController'
import { stopOnHotReload } from './hotReload'
import { groove } from '../presets/percussionGroove'

const hits = occurrences(groove, 0, BAR * 2)
const steps = Array.from({ length: 32 }, (_, i) => i)
const ms = (n?: number | null) => n == null ? '—' : n.toFixed(1) + ' ms'
const db = (n = 0) => n > 0 ? (20 * Math.log10(n)).toFixed(1) + ' dBFS' : '−∞ dBFS'

export function Playground({ prepare }: { prepare: Prepare }) {
  const controller = useRef<PlaybackController | null>(null)
  const [state, setState] = useState(() => new PlaybackController(prepare).snapshot())
  useEffect(() => {
    const player = new PlaybackController(prepare)
    controller.current = player
    const detachHotReload = import.meta.hot && stopOnHotReload(player)
    const sync = () => setState(player.snapshot())
    player.subscribe(sync)
    sync()
    const timer = window.setInterval(() => {
      if (!document.hidden && player.playing) sync()
    }, 100)
    document.addEventListener('visibilitychange', sync)
    return () => {
      detachHotReload?.()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
      controller.current = null
      void player.dispose()
    }
  }, [prepare])

  const { status, reading: r, tempo, mode, volume } = state
  const busy = status !== 'idle' && status !== 'error'
  const playing = status === 'playing'
  const { bar, beat, step } = position(r?.tick ?? 0)
  const metrics = {
    'Session': state.sessionId, 'Audio context': r?.context ?? 'Inactive',
    'Sample rate': r ? r.sampleRate + ' Hz' : '—', 'Lookahead': ms(r && r.lookAhead * 1000),
    'Registered': r?.registered ?? 0, 'Active': r?.active ?? 0, 'Max active': r?.maximum ?? 0,
    'Callbacks': r?.observed ?? 0, 'Expected (full bars)': r?.expected ?? 0,
    'Late': r?.late ?? 0, 'At risk': r?.atRisk ?? 0, 'Missed': r?.missed ?? 0,
    'Duplicates': r?.duplicates ?? 0, 'Min lead': ms(r?.minMs), 'Mean lead': ms(r?.meanMs),
    'Median lead': ms(r?.medianMs), 'P05 lead': ms(r?.p05Ms),
    'Refills': r?.refills ?? 0, 'Late refills': r?.lateRefills ?? 0,
    'Scheduled through bar': r?.through ? r.through / BAR : '—',
    'Peak': db(r?.peak), 'Starts': state.starts, 'Stops': state.stops, 'Errors': state.errors,
  }

  return (
    <main>
      <header>
        <div className="brand">
          <svg width="36" height="32" viewBox="0 0 36 32" aria-hidden="true">
            <path d="M2 21 10 5m0 22L21 5m-3 22L29 5m-3 22 8-16" />
          </svg>
          Phaseflow
        </div>
        <span role="status" className={'status ' + status}>{status}</span>
      </header>
      <p className="milestone">M1a / Transport and playback</p>
      <h1>Developer playground</h1>
      <section aria-label="Transport">
        <div className="transport">
          <button className="start" disabled={busy} onClick={() => void controller.current?.start()}>
            {status === 'error' ? 'Retry' : 'Start'}
          </button>
          <button disabled={status === 'idle' || status === 'stopping'} onClick={() => void controller.current?.stop()}>
            {status === 'error' ? 'Reset' : 'Stop'}
          </button>
          <div className="position">Bar <b>{String(bar).padStart(3,'0')}</b> Beat <b>{beat}</b></div>
        </div>
        {state.message && <p role="alert">{state.message}</p>}
        <div className="controls">
          <label>Tempo (BPM)
            <select disabled={busy} value={tempo}
              onChange={e => controller.current?.configure(Number(e.target.value), mode)}>
              {Array.from({length: 51}, (_, i) => <option key={i}>{100+i}</option>)}
            </select>
          </label>
          <label>Scheduling
            <select disabled={busy} value={mode}
              onChange={e => controller.current?.configure(tempo, e.target.value === 'windows' ? 'windows' : 'recurring')}>
              <option value="recurring">Recurring registrations</option>
              <option value="windows">Successive windows</option>
            </select>
          </label>
          <label>Volume · {volume === -60 ? 'Muted' : volume + ' dB'}
            <input type="range" aria-label="Volume" min="-60" max="-6" value={volume}
              onChange={e => controller.current?.setVolume(e.target.valueAsNumber)} />
          </label>
        </div>
      </section>
      <section aria-label="Percussion">
        <h2>Percussion <span>2 bars · 4/4</span></h2>
        {groove.map(part => (
          <div className="pattern" key={part.id}>
            <span>{part.id}</span>
            <div className="steps" role="img" aria-label={part.id + ' on steps ' +
              hits.filter(h => h.part === part).map(h => h.tick / STEP + 1).join(', ')}>
              {steps.map(i => {
                const hit = hits.find(h => h.part === part && h.tick === i * STEP)
                return <i key={i} className={playing && i === step ? 'cursor' : ''}
                  style={hit ? {backgroundColor: 'rgb(161 243 207 / ' + hit.velocity + ')'} : undefined} />
              })}
            </div>
          </div>
        ))}
        <div className="signal">
          Output <meter aria-label="Output level" value={r?.level ?? 0} max={1} /> {db(r?.level)}
        </div>
      </section>
      <details>
        <summary>Diagnostics {r && !busy && '· Previous run'}</summary>
        <dl>{Object.entries(metrics).map(([key, value]) =>
          <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
        <p>Percentiles use the last 1,024 callbacks. Integrity checks cover completed bars.</p>
        <details><summary>Run data</summary><pre data-testid="reading">{JSON.stringify(r ?? null, null, 2)}</pre></details>
      </details>
      <details>
        <summary>Event log</summary>
        <ol>{state.log.map((entry, i) => <li key={i}>{entry}</li>)}</ol>
      </details>
    </main>
  )
}
