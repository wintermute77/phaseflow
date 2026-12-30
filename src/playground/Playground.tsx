import { Arrangement } from './Arrangement'
import { arrangementView } from '../engine/arrangement/study'
import { independentVersion, rhythmVersion } from '../engine/patterns/independentArpeggio'
import { arpeggioVersion } from '../engine/patterns/arpeggio'
import { useEffect, useRef, useState } from 'react'
import { BAR, STEP, position } from '../engine/core/musicalTime'
import { defaults, type GrooveOptions } from '../engine/patterns/percussion'
import { context, harmony, harmonyVersion } from '../engine/core/harmony'
import { chordLabel, chordVersion, voicingVersion } from '../engine/patterns/chords'
import { phraseVersion } from '../engine/patterns/phrasing'
import { version } from '../engine/patterns/bass'
import { Rack, pitch } from './Rack'
import { PlaybackController, type Prepare } from '../engine/playback/playbackController'
import { stopOnHotReload } from './hotReload'
import { presets } from '../presets/deepGroove'

const ms = (n?: number | null) => n == null ? '—' : n.toFixed(1) + ' ms'
const db = (n = 0) => n > 0 ? (20 * Math.log10(n)).toFixed(1) + ' dBFS' : '−∞ dBFS'

const drums = (v: string | null) => v === 'fixed' || v === 'euclidean' ? v : defaults.drums
const cycles = (v: string | null) => v === 'matched' || v === 'extended' ? v : defaults.cycles
const fills = (v: string | null) => v === 'isolated' || v === 'paired' ? v : defaults.fills
const phrasing = (v: string | null) => v === 'subtle' || v === 'pronounced' ? v : defaults.phrasing
const voicing = (v: string | null) => v === 'triads' || v === 'mixed' ? v : 'sevenths'
const arpRhythm = (v: string | null) => v === 'strict' || v === 'weighted' ? v : defaults.arpRhythm
const behaviour = (v: string | null) => v === 'independent' ? v : defaults.arp
const voice = (v: string | null) => v === 'pluck' ? v : defaults.voice
const shapes = { triad: 'Triad', seventh: 'Seventh', legacy7: 'Seventh reference' }
const material = (v: string | null) => v === 'chords' || v === 'full' ? v : 'authored'
function optionsFrom(params: URLSearchParams): GrooveOptions {
  return { drums: drums(params.get('drums')), cycles: cycles(params.get('cycles')), fills: fills(params.get('fills')),
    voicing: params.has('voicing') || params.get('harmony') === 'chords' ? voicing(params.get('voicing')) : defaults.voicing,
    arpRhythm: arpRhythm(params.get('arpRhythm')),
    arp: behaviour(params.get('arp')), voice: voice(params.get('voice')),
    harmony: material(params.get('harmony')),
    phrasing: phrasing(params.get('phrasing')) }
}

export function Playground({ prepare }: { prepare: Prepare }) {
  const [hidden, setHidden] = useState(false)
  const [draft, setDraft] = useState('124')
  const controller = useRef<PlaybackController | null>(null)
  const [state, setState] = useState(() => new PlaybackController(prepare).snapshot())
  useEffect(() => {
    const player = new PlaybackController(prepare)
    controller.current = player
    const params = new URLSearchParams(window.location.search)
    const seed = params.get('seed')
    if (seed && /^\d+$/.test(seed) && Number(seed) <= 0xffffffff) {
      player.selectPreset('generated')
      player.configureGroove(optionsFrom(params))
      player.setSeed(Number(seed))
      setDraft(String(Number(seed)))
    }
    if (params.get('arrangement') === 'study') {
      player.selectPreset('generated')
      player.setStudy(true)
    }
    // The browser harness installs this observer before navigation. No hidden-tab UI polling.
    const observe = Reflect.get(window, '__phaseflowObserve')
    if (typeof observe === 'function') observe(() => structuredClone(player.snapshot().reading))
    const detachHotReload = import.meta.hot && stopOnHotReload(player)
    const sync = () => setState(player.snapshot())
    player.subscribe(sync)
    sync()
    const timer = window.setInterval(() => {
      if (!document.hidden && player.playing) sync()
    }, 100)
    document.addEventListener('visibilitychange', sync)
    return () => {
      if (typeof observe === 'function') observe(undefined)
      detachHotReload?.()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
      controller.current = null
      void player.dispose()
    }
  }, [prepare])

  const { status, reading: r, tempo, mode, volume } = state
  const configure = (patch: Partial<GrooveOptions>) => controller.current?.configureGroove({ ...state.options, ...patch })
  const generated = !!state.preset.initial
  const invalid = generated && (!/^\d+$/.test(draft) || Number(draft) > 0xffffffff)
  const composition = r?.composition
  const changeSeed = (text: string) => {
    setDraft(text)
    if (/^\d+$/.test(text)) controller.current?.setSeed(Number(text))
  }
  const busy = status !== 'idle' && status !== 'error'
  const study = state.arrangement
  const view = study && (r?.arrangement ?? arrangementView(study, 0))
  const locked = busy || !!study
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
    'Mix peak': db(r?.mixPeak), 'Output peak': db(r?.peak), 'Starts': state.starts, 'Stops': state.stops, 'Errors': state.errors,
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
      <p className="milestone">M3a / Arrangement study</p>
      <h1>Developer playground</h1>
      <section aria-label="Transport">
        <div className="transport">
          <button className="start" disabled={busy || invalid} onClick={() => void controller.current?.start()}>
            {status === 'error' ? 'Retry' : 'Start'}
          </button>
          <button disabled={status === 'idle' || status === 'stopping'} onClick={() => void controller.current?.stop()}>
            {status === 'error' ? 'Reset' : 'Stop'}
          </button>
          {generated && <button disabled={!playing} onClick={() => void controller.current?.restart()}>Restart</button>}
          {!hidden && <div className="position">Bar <b>{String(bar).padStart(3,'0')}</b> Beat <b>{beat}</b></div>}
        </div>
        {state.message && <p role="alert">{state.message}</p>}
        <div className="controls">
          <label>Preset
            <select value={state.preset.id} disabled={busy} onChange={e => {
              setDraft(String(state.seed))
              controller.current?.selectPreset(e.target.value)
            }}>
              <option value="generated">Generative Groove</option>
              {presets.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label>Tempo (BPM)
            <select disabled={busy} value={tempo}
              onChange={e => controller.current?.configure(Number(e.target.value), mode)}>
              {Array.from({length: 51}, (_, i) => <option key={i}>{100+i}</option>)}
            </select>
          </label>
          <label>Scheduling
            <select disabled={busy || generated} value={mode}
              onChange={e => controller.current?.configure(tempo, e.target.value === 'windows' ? 'windows' : 'recurring')}>
              <option value="recurring">Recurring registrations</option>
              <option value="windows">Successive windows</option>
            </select>
          </label>
          <label>Volume · {volume === -60 ? 'Muted' : volume + ' dB'}
            <input type="range" aria-label="Volume" min="-60" max="0" value={volume}
              onChange={e => controller.current?.setVolume(e.target.valueAsNumber)} />
          </label>
        </div>
        {generated && <div className="seed">
          <label>Seed
            <input disabled={busy} inputMode="numeric" value={draft} aria-invalid={invalid}
              onChange={e => changeSeed(e.target.value)} />
          </label>
          <button disabled={busy} onClick={() => changeSeed(String(crypto.getRandomValues(new Uint32Array(1))[0]))}>
            New seed
          </button>
          <span>{harmony.name} · {version}{state.preset.percussion && ' + drums-v1'}{state.options.phrasing !== 'subtle' && ' + ' + phraseVersion}
            {state.preset.chords && ' + ' + harmonyVersion + ' + ' + chordVersion + ' + ' + voicingVersion}
            {state.preset.arpeggio && ' + ' + (state.preset.arpeggio.mode === 'independent' ? independentVersion + ' + ' + rhythmVersion : arpeggioVersion)}
            {!hidden && ' · Phrase ' + (Math.floor((bar - 1) / 16) + 1)}</span>
          {invalid && <span role="alert">Enter a whole number from 0 to 4294967295.</span>}
        </div>}
        {generated && <div className="variants">
          <label>Arrangement
            <select disabled={busy} value={study ? 'study' : 'off'}
              onChange={e => controller.current?.setStudy(e.target.value === 'study')}>
              <option value="off">Off · M2</option>
              <option value="study">Study · 64 bars</option>
            </select>
          </label>
          <label>Percussion
            <select disabled={locked} value={state.options.drums} onChange={e => configure({ drums: drums(e.target.value) })}>
              <option value="fixed">Fixed · M2a</option>
              <option value="weighted">Weighted</option>
              <option value="euclidean">Euclidean</option>
            </select>
          </label>
          <label>Pattern lengths
            <select disabled={locked || state.options.drums === 'fixed'} value={state.options.cycles}
              onChange={e => configure({ cycles: cycles(e.target.value) })}>
              <option value="matched">Matched · 2 bars</option>
              <option value="independent">Independent · 2 / 4 bars</option>
              <option value="extended">Extended · 2 / 4 / 8 bars</option>
            </select>
          </label>
          <label>Phrasing
            <select disabled={locked || state.options.drums === 'fixed'} value={state.options.phrasing}
              onChange={e => configure({ phrasing: phrasing(e.target.value), fills: 'independent' })}>
              <option value="subtle">Subtle · M2b</option>
              <option value="moderate">Moderate</option>
              <option value="pronounced">Pronounced</option>
            </select>
          </label>
          <label>Harmonic material
            <select disabled={locked || state.options.drums === 'fixed'} value={state.options.harmony}
              onChange={e => configure({ harmony: material(e.target.value) })}>
              <option value="authored">Authored · M2b.1</option>
              <option value="chords">Generated chords</option>
              <option value="full">Chords + arpeggio</option>
            </select>
          </label>
          <label>Chord voicing
            <select disabled={locked || !state.preset.chords} value={state.options.voicing}
              onChange={e => configure({ voicing: voicing(e.target.value) })}>
              <option value="triads">Triads</option>
              <option value="sevenths">Sevenths</option>
              <option value="mixed">Mixed</option>
            </select>
          </label>
          {state.preset.arpeggio && <>
            <label>Arpeggio behaviour
              <select disabled={locked} value={state.options.arp} onChange={e => configure({ arp: behaviour(e.target.value) })}>
                <option value="response">Response</option>
                <option value="independent">Independent</option>
              </select>
            </label>
            {state.options.arp === 'independent' && <label>Arpeggio rhythm
              <select disabled={locked} value={state.options.arpRhythm}
                onChange={e => configure({ arpRhythm: arpRhythm(e.target.value) })}>
                <option value="current">Current</option>
                <option value="strict">Strict</option>
                <option value="weighted">Weighted</option>
              </select>
            </label>}
            <label>Arpeggio voice
              <select disabled={locked} value={state.options.voice} onChange={e => configure({ voice: voice(e.target.value) })}>
                <option value="chord">Chord</option>
                <option value="pluck">Warm pluck</option>
              </select>
            </label>
          </>}
          <label>Fills
            <select disabled={locked || state.options.drums === 'fixed' || state.options.phrasing !== 'subtle'} value={state.options.fills}
              onChange={e => configure({ fills: fills(e.target.value) })}>
              <option value="independent">Independent</option>
              <option value="isolated">Isolated</option>
              <option value="paired">Paired with bass</option>
            </select>
          </label>
        </div>}
      </section>
      {view && !hidden && <Arrangement view={view} reading={playing ? r : undefined} />}
      <section aria-label="Instrument rack">
        <label className="hideCues"><input type="checkbox" checked={hidden}
          onChange={e => setHidden(e.target.checked)} />Hide musical cues</label>
        {state.preset.chords && !hidden && <div className="progression" aria-label="Harmonic progression">
          <span>A minor · bar {(bar - 1) % 8 + 1}/8</span>
          {context.progression.map((chord, i) => <span key={chord.name}
            aria-current={Math.floor((bar - 1) % 8 / 2) === i ? 'step' : undefined}>{chordLabel(chord, state.options.voicing)}</span>)}
        </div>}
        {!hidden && composition?.harmony && <p className="stabs">
          {composition.harmony.stabs.map(s => <span key={s.tick}>
            Step {(s.tick - composition.start) / STEP + 1} · {shapes[s.shape]} · {s.notes.map(pitch).join(' ')}
          </span>)}
        </p>}
        <Rack arrangement={view} hidden={hidden} composition={composition} seed={state.seed} preset={state.preset} mix={state.mix} bar={bar} step={playing ? step : -1}
          player={() => controller.current} />
        <div className="signal">
          Output <meter aria-label="Output level" value={r?.level ?? 0} max={1} /> {db(r?.level)}
        </div>
      </section>
      {generated && !hidden && <details>
        <summary>Composition decisions</summary>
        <p>Changes are labelled by the bar where they take effect. Drift counts edited sixteenth positions against the original hook.</p>
        {composition?.arpeggio && <p>Arpeggio · {composition.arpeggio.idea.contour} ·
          {composition.arpeggio.mode === 'response'
            ? <> {composition.arpeggio.idea.gaps.length + 1} notes · Response bars {composition.arpeggio.idea.spans.map(i => (i*2+1) + '–' + (i*2+2)).join(', ')}</>
            : <> {composition.arpeggio.rhythm} · {composition.realised.Arpeggio?.events.length} of {composition.arpeggio.idea.steps.length} notes
              {' · Steps '}{composition.realised.Arpeggio?.events.map(e => 1 + e.tick / STEP).join(', ')}
              {composition.arpeggio.ornament === 'pickup' && ' · Temporary pickup'}
              {composition.arpeggio.ornament === 'fallback' && ' · No room for pickup'}
              {composition.arpeggio.outcome !== 'Played' && ' · ' + composition.tracks.Arpeggio?.decision.reason}</>}
          {' · '}{composition.arpeggio.outcome} · {composition.arpeggio.reason}
          {composition.arpeggio.mode === 'response' && composition.arpeggio.stab !== undefined && ' · Stab on step ' + (1 + (composition.arpeggio.stab - composition.start) / STEP)}
          {' · '}{composition.realised.Arpeggio?.events.map(e => e.kind === 'note' && pitch(e.midi)).join(' ')}
        </p>}
        {composition?.harmony && <p>{composition.harmony.chord} · {composition.harmony.treatment} · Held ideas follow the progression.
          {composition.harmony.omitted && ' Leave space by omitting the final reply.'}
          {composition.harmony.fallbacks > 0 && ' Fallback voicings · ' + composition.harmony.fallbacks}</p>}
        {composition?.harmony && <ol>{composition.harmony.stabs.map(s => <li key={s.tick}>
          Bar {Math.floor(s.tick / BAR) + 1} · step {(s.tick % BAR) / STEP + 1} · {shapes[s.shape]}
          {' · '}{s.notes.map(pitch).join(' ')} · {s.lowestDegree} lowest in stab
          {s.suppressed && ' · Reference voicing overridden'}
          {s.fallback && ' · Fallback'}
        </li>)}</ol>}
        <ol>{composition?.phrases.slice().reverse().map(d => <li key={d.end}>
          Ending bar {d.end / BAR} · {d.strong && 'Strong · '}{d.kind} · {d.parts.join(' + ')}
          {Object.entries(d.edits).map(([part, steps]) => <span key={part}> · {part} steps {steps.map(s => s + 1).join(', ')}</span>)}
          {d.skipped.length > 0 && ' · Command override ' + d.skipped.join(', ')}
          {d.fallback.length > 0 && ' · Validation fallback ' + d.fallback.join(', ')}
          {Object.keys(d.edits).length > 0 && ((r?.tick ?? 0) < d.tick ? ' · Prepared' :
            (r?.tick ?? 0) < d.end ? ' · Sounding' : ' · Resolved at bar ' + (d.end / BAR + 1))}
        </li>)}</ol>
        <ol>{composition?.history.slice().reverse().map(d => <li key={d.tick + d.part}>
          Bar {1 + d.tick / BAR} · {d.part} r{d.revision} · {d.actions.length ? d.actions.join(' → ') + ' · ' : ''}
          {d.change} · {d.reason} · Drift {d.drift}
        </li>)}</ol>
      </details>}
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
