# Phaseflow — technical architecture

**Version:** 0.1  
**Status:** Proposed implementation direction; living document

Related: [Vision](vision.md) · [Musical domain model](musical-model.md) · [Roadmap](roadmap.md)

## 1. Purpose

Translate the agreed musical model into a practical, incremental technical architecture. The immediate objective is a robust audio foundation and developer playground, not a complete autonomous music system.

M0 establishes a silent shell and local tooling. The first playback contracts belong to M1. The eventual responsibilities below do not require separate classes, packages or threads.

The implementation is the source of truth for actual behaviour. These documents guide intent and constraints; significant divergences should be discussed and documented.

## 2. Technology choices

| Concern | Initial direction | Status |
|---|---|---|
| Language | TypeScript, strict mode | Agreed |
| Application | React + Vite | Agreed |
| Audio | Tone.js over Web Audio | Agreed initial candidate; validate in M1 |
| Composition | Custom TypeScript engines | Agreed |
| Music theory | Tonal, where it actually simplifies harmony | Proposed; defer until needed |
| Pattern libraries | Strudel as inspiration, not a dependency | Agreed |
| Instrument palette | Licensed one-shots and native synthesis | Proposed; test sound quality and provenance |
| Development runtime | Node.js 24 LTS via nvm, exact project pin in `.nvmrc` | Agreed |
| Package management | pnpm pinned in `packageManager`, version-controlled lockfile | Agreed |
| Testing | Vitest from M0, Playwright for browser playback integration from M1a | Agreed |
| UI state | React state and a small engine-facing controller initially | Proposed; adopt a store only if justified |
| Repository | Single Git repository, wintermute77/phaseflow | Agreed |
| Hosting | Cloudflare Workers Static Assets | Agreed |
| Build/deploy | Local build, explicit manual Wrangler deployment | Agreed |
| Backend, authentication, CI | None initially | Agreed |
| Licence | Product/repository licence undecided | Open |

Verify compatible releases during bootstrap, preserve the user's effective default Node version and document the exact setup. Generate the lockfile in M0 and include it in the next authorised commit.

## 3. System boundaries

Phaseflow is a static client-side browser application. Playback and compositional decisions occur on the listener's device. Cloudflare serves the application and assets; it does not compose, stream or process the music.

```mermaid
flowchart TD
    UI["React playground / listener UI"] <-->|Commands and snapshots| S["Session controller"]
    S --> D["Set director"]
    S --> A["Arrangement engine"]
    S --> H["Harmony engine"]
    S --> P["Pattern engine"]
    S --> T["Transport / scheduler adapter"]
    T --> R["Audio renderer: Tone.js"]
    R --> O["Audio output"]
    R -. Audio status .-> S
    T -. Musical position .-> S
    S -. Observations .-> UI
```

The playback controller coordinates lifecycle, commands and observation. Keep musical policy, including conflict resolution, in testable domain functions. The transport adapter and instrument rack are separate. The controller consumes a prepared session and publishes snapshots. React subscribes to lifecycle changes and samples position at 10 Hz when visible. Extract further interfaces when a real use case requires them.

The arrows represent information flow, not required module imports or independent execution threads. Initially, a single browser main-thread controller and a browser-managed audio graph are sufficient. Workers or AudioWorklets should be introduced only to solve demonstrated scheduling or DSP problems.

### Dependency direction

- Domain types and pure musical logic must not depend on React, browser globals, Tone.js or concrete audio resources.
- Composition consumes musical state and emits decisions, patterns and plans in musical time.
- Transport and audio adapters translate musical instructions into timed rendering operations. Tone.js-specific concepts stop at those adapters.
- The session controller integrates these components and exposes a small command/snapshot boundary to the UI.
- React presents the engine state and issues commands. It does not own the transport, generate notes, manage audio nodes or implement arrangement decisions.

A headless simulation must be possible without constructing an AudioContext or mounting React. Initially this can be a small test harness, not a second application.

## 4. Proposed repository structure

```text
/
├── AGENTS.md
├── README.md
├── docs/
│   ├── vision.md
│   ├── musical-model.md
│   ├── architecture.md
│   ├── roadmap.md
│   └── decisions/                # Add ADRs as decisions arise
├── public/
│   └── samples/                  # Only if approved samples are used
├── src/
│   ├── engine/
│   │   ├── core/                 # Domain types, musical time, coordination
│   │   ├── patterns/             # Generation and transformation
│   │   ├── harmony/              # Harmonic context and compatibility
│   │   ├── arrangement/          # Sections and part-instance lifecycle
│   │   ├── director/             # Musical identity and long-term direction
│   │   ├── transport/            # Musical scheduling abstraction and adapter
│   │   └── audio/                # Renderer contract and Tone.js implementation
│   ├── instruments/              # Instrument definitions and presets
│   ├── presets/                  # Musical configurations and test material
│   ├── playground/               # Development controls and visualisation
│   └── app/                      # React shell and future listener experience
├── tests/                        # Integration / browser tests
├── package.json
├── pnpm-lock.yaml
└── wrangler.jsonc
```

This is a target structure, not a scaffolding checklist. Add directories with real responsibilities as milestones require them. Colocate unit tests where helpful. Avoid a monorepo, a plugin system or a large generic framework at this stage.

## 5. Initial implementation contracts (M1)

These semantic contracts span M1. M1a implements percussion hits, playback lifecycle and timing. M1b adds pitched notes, the [instrument rack](decisions/0003-instrument-rack.md) and per-Part audition controls.

| Boundary | Minimum capability |
|---|---|
| Musical time | Represent musical positions and durations in a common, unambiguous unit. |
| Pattern / event | A bounded repeatable sequence of relative musical events; support pitched notes, percussive hits, velocity and durations where relevant. |
| Part | Associate musical content, role and instrument definition without binding to a live synth. |
| Transport | Start and stop a single musical timeline; translate event positions to accurately scheduled playback; report position. |
| Renderer | Prepare instruments and assets, trigger timed events, apply gain/parameter changes, release and dispose resources. |
| Session controller | Manage the playback lifecycle; own the fixed-groove configuration and expose commands and snapshots. |
| Playground | Start/stop, show status and musical position, adjust volume, inspect the programmed groove and audition individual parts. |

A part instance can initially be represented by one runtime reference per active part. Do not implement a full scene lifecycle or versioning framework until there is a real need.

### Musical time

M1 uses 4/4, a constant tempo for each run and integer ticks at 96 ticks per quarter note. A sixteenth note is 24 ticks and a bar is 384. See [ADR 0002](decisions/0002-musical-time-and-transport.md) for conversion and trade-offs.

Regardless of representation:

- Position zero is the first downbeat; user-facing bar/beat display is one-based.
- Pattern positions are relative to the pattern start. Playback positions are absolute on the shared session timeline.
- Use half-open ranges [start, end) for event selection, so adjacent windows and loop boundaries do not double-trigger.
- Durations are musical durations; do not accumulate fractional wall-clock delays to place notes.
- Keep Tone-specific time notation and audio-clock seconds out of the compositional domain.
- Tempo may be configured before playback. Live tempo changes, tempo maps, swing and microtiming are deferred until needed and tested.

For M1, a manually authored 16-bar phrase can be composed of several shorter repeating patterns with deliberate variations. The material should repeat continuously, including over the phrase boundary; it is not an audio file loop.

### Minimal runtime lifecycle

A session can be idle, preparing, playing, stopping or in an error state. Exact state names are implementation choices.

Starting is explicit and initiated by a user action, accommodating browser audio activation. Await preparation (including asset loading, where relevant) and audio-context activation before starting the transport. Surface errors rather than silently playing an incomplete instrument rack.

Make start/stop idempotent. Repeated playback requests, React remounts, hot reload and asynchronous preparation must not create duplicate schedulers or audio graphs. An in-flight preparation must not restart playback after the user has stopped it.

For the first spike, stopping resets musical position. User Stop must silence output promptly with a short click-free fade, cancel future work and prevent old audio returning on restart. Musical retirement during playback may allow intentional tails. Dispose owned resources while preserving a shared browser audio context. Defer pause/resume.

## 6. Playback, scheduling and audio rendering

### Timing

Use a shared Tone.js transport and the audio context's clock via an adapter. Do not use UI frame callbacks, setInterval or setTimeout as the source of musical timing.

The scheduler may use a short lookahead to prepare events, but playback must use the precise audio time supplied by the scheduling mechanism. Passing a callback's wall-clock invocation time to a synth is not equivalent to scheduling against the audio clock.

M1a compares 21 recurring registrations with one-shot events initially queued for two bars, then replenished one bar at a time by a transport callback. The application counts its own registrations. Tone can create additional internal callbacks. Late hits are counted and skipped to avoid catch-up bursts. A session gate fades out over 15 ms on Stop.

M1b uses the selected preset’s Phrase length for recurring registrations (263 Events for Deep Groove) and retains the same two-bar rolling horizon in windows mode. Pitched notes carry MIDI pitch and tick duration. The renderer samples pre-limiter and post-gate levels on context updates. The scheduler checks Part and Event identities after each complete bar. Timing percentiles use the most recent 1,024 callbacks. A separate finite sample covers the trial range. See [M1a results](experiments/m1a-playback-reliability.md) for limitations.

For later milestones, separate planning from scheduling:

1. The domain produces a tentative plan for upcoming musical positions.
2. A commitment boundary identifies instructions that are ready for playback.
3. The scheduler translates those instructions into audio-time events.
4. Once events are committed, future plan revisions must not duplicate or contradict them. Cancellation and replacement must follow a defined policy.

In M3 the scheduler reports the commitment boundary and arrangement revises only eligible material. Distinguish an accepted plan, a committed instruction, a scheduled callback and sounding audio. Clearing a callback may leave already issued audio operations or sounding voices. The renderer handles physical cancellation, release and automation cleanup. Measure lookahead in M1a and defer precise commitment and revision policies to M3. Short lookahead risks missed deadlines, while long commitment slows responses.

[M3a](decisions/0006-arrangement-study.md) projects the generated score through a fixed Section plan for scheduling and Event accounting. The scheduler exposes separate commitment and preparation boundaries. Gain instructions have their own callbacks and immutable endpoints. Part Instance gain precedes the trim and delay send. The test harness observes live bounded snapshots even when the hidden playground skips rendering.

### Audio graph

Illustrative initial signal flow:

```mermaid
flowchart LR
    K["Kick"] --> KM["Drum mix"]
    H["Clap / hats"] --> KM
    B["Bass synth"] --> BC["Bass channel / ducking"]
    M["Optional pitched parts"] --> MC["Melodic mix"]
    BC --> MX["Master mix"]
    KM --> MX
    MC --> MX
    MC --> FX["Optional shared effects"]
    FX --> MX
    MX --> L["Master dynamics / peak protection"]
    L --> V["Output volume"]
    V --> O["Audio output"]
```

The precise graph is experimental. In M1 use one active Part Instance per Part with its own instrument voice or player and controllable signal path. When instances overlap in M3, fading, muting or releasing one must leave the other unaffected, even with a shared Instrument definition. Share buses or resources only where this independence holds. Defer the routing and voice allocation strategy until overlap is tested.

Prioritise kick and bass interaction. Use appropriate envelopes, filtering, gain staging and rhythmic ducking. A simple scheduled gain envelope is acceptable initially.

Keep adequate headroom. Peak protection is a final safeguard, not a replacement for proper gain staging. Default to conservative listening volume and smooth gain changes to avoid clicks or unexpected loudness.

Synthesise or use appropriately licensed original one-shots for drums. Record provenance and redistribution terms alongside any assets (source, author, licence, attribution and modifications). Do not depend on remote copyrighted tracks, streaming services or undocumented sample URLs. Static bundled assets should work without contacting external servers after the application loads.

Instrument definitions are serialisable musical configurations where practical. The audio adapter owns physical voices, players, nodes, routing and disposal. Do not place live audio objects in domain snapshots or React state.

## 7. Composition, state and determinism (M2 onward)

Maintain one authoritative logical session state, with explicit ownership:

| Concern | Owner |
|---|---|
| Desired scene, character, overall energy direction | Set director |
| Effective harmonic context | Harmony engine |
| Musical patterns and transformations | Pattern engine |
| Section, active part instances and arrangement intent | Arrangement engine |
| Musical position, scheduling commitment | Transport/scheduler |
| Physical audio resources, execution status | Renderer |
| Coordination and immutable observation snapshots | Session controller |

For the first generative milestones, a synchronous coordinator invoking small, testable functions at musical decision boundaries is preferable to an event bus, actors or independently racing engines.

A proposed decision cycle is to observe the current state, establish direction and applicable harmonic constraints, plan arrangement changes, generate or adapt content, validate the resulting plan, and commit only eligible upcoming events. A harmony change remains a proposal until arrangement can realise it safely. The final order and representation should follow the needs of M2–M4.

M2a implements a [seeded bass source](decisions/0004-seeded-pattern-evolution.md) alongside the fixed reference presets. A two-bar bass cycle is the first listening experiment. The fixed accompaniment continues in absolute musical time. Pattern length, scheduling lookahead and Phrase length are separate. Conventional musical lengths are 1, 2, 4, 8 and occasionally 16 bars. M2b extends this to generated hats and backbeats with independent or simultaneous fills. The current two-bar inspection window can show part of a longer Pattern. Its boundary does not automatically trigger a mutation.

M2b.1 adds a short-lived [Phrase plan](decisions/0004-seeded-pattern-evolution.md) inside Composition. It describes opportunities for local punctuation. Prepared Events and the rack share the realised material, while the underlying generators advance independently. The playback commitment boundary is unchanged.

M2c.1 resolves [harmonic context by absolute tick](decisions/0005-harmonic-realisation.md). Composition retains chord ideas and the preceding voicing. It maps the bass after Phrase edits and passes realised pitches to the existing renderer. The harmonic context has no transport or audio resources.

M2c.2 compares two behaviours for a single Arpeggio Part. Response resolves each two-bar slice of an eight-bar idea against actual stabs and the Phrase window. Independent realises a two-bar motif from the harmonic timeline and Phrase endings alone. Arpeggio can use the chord Instrument or a dedicated pluck. Changing the Instrument leaves composition untouched. Each has a separate synth, filter, trim, delay return and gate. Stopped changes to generated material reconcile mix channels by Part ID.

From M2 pass seeded randomness explicitly and exclude wall-clock time, ambient randomness and unstable iteration order from composition. Separate three requirements:

- **Reproducibility.** Given the same algorithm version, initial seed, effective configuration and ordered inputs at their effective musical positions, reproduce the same musical decisions. Preserve order at equal positions. Include any external outcomes that influence composition. Audio samples may differ across browsers.
- **Diagnostics.** Bound recent events, decisions and reasons, planned buffers and retained musical history. Eviction must leave ongoing composition correct.
- **Optional replay capture.** A complete replay needs the starting conditions and a separate complete record of decision-affecting inputs. M2 can exercise this with finite test fixtures. Defer persistent recording, export and storage until a use case requires them.

## 8. Developer playground

The playground is the first application UI and a development instrument.

### M1 scope

- Start/stop, readiness and error states; tempo selection before playback and master volume.
- Current bar/beat and 16-bar phrase progress, with a clear indication of what is actually playing.
- Active instrument/part list and original pattern preview; mute/solo or equivalent audition controls where practical.
- Visible master level or other simple signal diagnostic if useful.
- A bounded event log for playback state changes and errors.

The UI observes engine snapshots at a modest rate; do not re-render React for every audio sample or scheduled event. Transport position display must never drive playback.

### Later incremental capabilities

Seed and configuration inspection, pattern regeneration/freezing, current harmonic context, section intent, current and target scenes, planned transitions, part-instance lifecycles, automation, decision reasons and forced musical actions.

These controls pass through the engine's command boundary. Developer overrides should not directly mutate audio nodes or bypass musical state in a way that invalidates replay.

The eventual listener UI should be independent of playground layout and instrumentation. No elaborate product styling is required to pass M1.

## 9. Testing and operational quality

| Test type | What it establishes |
|---|---|
| Pure unit tests | Musical time, wrapping and range boundaries; event validation; deterministic algorithms as introduced. |
| Adapter/controller tests | Command sequencing, repeated start/stop, cancelled preparation, event cancellation, cleanup and no duplicated playback registrations. |
| Headless simulation | Long-run structural validity, bounded state, reproducible decisions, phrase boundaries and musical compatibility as features emerge. |
| Browser tests | User-initiated playback controls, status/error feedback, reload and restart behaviour; build smoke checks. |
| Manual audio audition | Groove quality, kick/bass interaction, timbral balance, transition quality, clicks, drift and distraction. |
| Desktop soak/load tests | Playback in an unfocused tab, under representative IDE/build CPU load and over extended periods; resource growth and failures. |

Mocked audio tests are not evidence that music actually sounds good. A successful browser test is not proof of glitch-free sound. Record browser, machine, seed/preset where applicable, duration and relevant observations for manual tests.

Early performance targets are exploratory, not unmeasured claims. Investigate scheduling latency, memory growth and audio glitches before introducing more complex threading or DSP infrastructure.

## 10. Local build and Cloudflare deployment

The application is built locally as a static Vite distribution, normally dist/. A repository-owned Wrangler config should target Workers Static Assets with that output directory. Confirm the exact options against the installed Wrangler version during M0.

No server entry point, database, paid service, CI workflow or build-on-push integration is required. Keep credentials in the user's normal authenticated Wrangler workflow and never in Git. Do not provision Cloudflare resources or deploy to production without the owner's explicit authorisation.

Local package scripts:

| Script | Intended behaviour |
|---|---|
| pnpm dev | Start Vite's local development server. |
| pnpm build | Type-check/build the production static application. |
| pnpm preview | Serve the locally built distribution for inspection. |
| pnpm typecheck | Type-check without emitting files. |
| pnpm test | Run the unit tests once. |
| pnpm test:e2e | Build and run playback integration tests in Chrome. |
| pnpm test:reliability | Run the six headed Chrome scheduling trials. |
| pnpm run deploy:check | Build locally and run the pinned Wrangler deployment dry run. |
| pnpm run deploy:cloudflare | Build locally and invoke the pinned Wrangler deployment command with explicit owner approval. |

M0 verified local Vite preview and Wrangler serving. Live delivery remains unverified. For a separately authorised deployment, the owner confirms the account and Worker name and initiates deployment locally. Check the hosted shell, static files and playback from the deployed origin.

## 11. Architectural decisions and unresolved risks

Record durable decisions in short numbered ADRs under docs/decisions/ as justified (context, options, decision, consequences, status). An ADR should document an actual choice, not make a conjecture look settled.

Investigate in priority order:

1. Tone.js sound quality, timing, channel routing and safe resource lifecycle (M1).
2. Scheduling reliability under background-tab and CPU load (early M1, revisit through M6).
3. Pattern representation, seeded randomness and safe variation (M2).
4. Arrangement coordination and automation ownership (M3).
5. Scene generation, inheritance, harmonic overlap and transition policies (M4).
6. Character and energy mappings, long-term novelty and focus suitability (M5–M6).

Open issues in the musical model remain open until evidence or discussion resolves them. Do not design a general engine for hypothetical future features before producing the first convincing groove.
