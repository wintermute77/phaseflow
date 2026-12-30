# Phaseflow — development roadmap

**Version:** 0.1  
**Status:** Initial planning baseline

Related: [Vision](vision.md) · [Musical domain model](musical-model.md) · [Architecture](architecture.md)

## Approach

Each milestone should answer a distinct technical or musical question. M0 provides a silent developer playground. From M1 onward, deliver small increments that can be auditioned in it.

Automated tests establish correctness and reproducibility; human listening evaluation establishes musical quality. Do not mark a milestone complete merely because its code compiles. If an experiment fails musically, refine it or document the outcome before adding complexity.

The timeline is intentionally undated. M3–M5 in particular involve research and musical experimentation, not just predictable implementation work.

## M0 — Project foundation

**Question:** Can we establish a minimal, repeatable local development and deployment workflow?

- [x] Product vision and musical domain model reviewed by human.
- [x] Verify the README and design guidance against the working setup.
- [x] Scaffold a strict TypeScript React/Vite application with a minimal silent playground shell.
- [x] Pin Node.js 24 LTS via nvm and pnpm via the package manifest, preserve the effective default Node version and generate the lockfile for the next authorised commit.
- [x] Add typechecking, a Vitest shell test, a static build and preview commands.
- [x] Configure Cloudflare Workers Static Assets and verify the build with local Wrangler serving and a deployment dry run.
- [x] Verify a clean frozen-lockfile install, local development and production preview.
- [ ] Separately, with owner approval, manually deploy the static shell and verify the hosted files. This may remain pending at local acceptance.

**Exit criteria:** a clean copy can install dependencies, run the application, pass typechecking and tests, and build and serve the static distribution using the documented steps. Record local Wrangler results and explicitly identify any pending owner-side verification. No CI or backend.

## M1 — Audio foundation

**Question:** Can Phaseflow produce a genuinely good-sounding, accurately timed electronic groove in a browser?

### M1a — Transport and playback

- [x] Implement the narrow domain/event, transport, renderer and controller boundaries needed for a fixed groove.
- [x] Start audio from an explicit user action; make start, stop, restart, cancellation and disposal reliable.
- [x] Schedule a four-on-the-floor kick and basic percussion against a shared audio clock.
- [x] Expose playback state, tempo, position and volume through the playground.
- [x] Unit-test musical position/range semantics and controller lifecycle.
- [x] Introduce Playwright for user-initiated start, stop, restart and reload checks.

**Early reliability experiment.** Play the same fixed percussion material in two modes. Register recurring events once, then separately schedule fresh events in successive bounded windows as playback advances. Run each mode in the foreground, in a background tab and under a representative local build workload for multiple window boundaries. Confirm that new registrations continue beyond the initially queued material.

Record browser, machine, duration, scheduling lead time, late or missed events, duplicates, active registration counts and audible glitches separately for each mode and condition. Stop and restart during each mode to check cleanup. Investigate failures and retest before relying on either approach for M1b. Defer the full soak to M1c and rolling musical planning to M3.

**Local technical evidence — 27 December 2026.** The [six Chrome trials](experiments/m1a-playback-reliability.md) passed after correcting background visibility in the test harness. The playback suite verified output, silence, restarts, interruption recovery and reload. Separate Vite testing confirmed that consecutive hot updates stop playback. See [ADR 0002](decisions/0002-musical-time-and-transport.md) for the provisional choices.

- [x] Ben accepted M1a after [comparing both modes by ear](experiments/m1a-playback-reliability.md#listening-sign-off). The percussion stayed clear and steady across tab and application switches, with no audible difference between strategies.

### M1b — Instrument rack and groove

- Establish an original percussion palette and document provenance of any redistributed samples. Start with one active Part Instance and independently controlled signal path per Part.
- Add bass synthesis, optional sparse pitched accompaniment, channel gain and filtering.
- Experiment with kick/bass balance and ducking, gain staging, effects and master peak protection.
- Program an original 16-bar phrase with shorter repeated patterns, deliberate variation and seamless repetition.
- Expose part inspection and basic mute/solo or audition controls.

**Implementation** — [Deep Groove](experiments/m1b-groove.md) is an original, sample-free 16-bar Phrase with independent kick, hat, backbeat, bass and chord channels. The playground offers mute, solo, gain trim, bass ducking and chord echoes. The stopped-only preset selector retains the M1a percussion for comparison. See [ADR 0003](decisions/0003-instrument-rack.md) for ownership and routing.

- [x] Before the listening adjustments, both scheduling modes passed the six short Chrome trials with 526 of 526 callbacks each, including verified hidden tabs and local build workloads.
- [x] Ben [accepted Deep Groove](experiments/m1b-groove.md#listening-sign-off) on 28 December 2026 after listening to the revised bass phrasing and playback level.

### M1c — Reliability spike

**M1 complete — 28 December 2026.** Both [16-minute Chrome sessions](experiments/m1c-playback-reliability.md) delivered all 8,153 Events each with no late, missed or duplicate callbacks. Both passed verified hidden-tab playback, periodic builds and restart checks. No sustained resource growth was evident. Ben confirmed clean, continuous playback with no noticeable difference between strategies.

- Exercise a repeated phrase for at least 15–30 minutes on the owner's desktop.
- Test repeated stop/start and reload/hot-reload behaviour.
- Listen while the tab is backgrounded and while running a representative local build or other coding workload.
- Record timing failures, audible glitches, CPU/resource issues and mitigation attempts.

**Exit criteria:**

- The original 16-bar groove sounds convincing to a human listener; its loop boundary is unobtrusive.
- Timing stays coherent and the playback controls behave predictably.
- There are no obvious accumulating callbacks/resources, stuck notes or uncontrolled audio after stop.
- Known audio quality and browser reliability issues are recorded, with critical ones addressed before scaling up.

No autonomous scene director, advanced harmony, product UI or complex pattern-generation framework is required yet.

## M2 — Generative composition

**Complete — 30 December 2026.** Ben accepted the [M2c.3 integrated passage](experiments/m2c-harmonic-colour.md#m2c3-integrated-acceptance). Local variation gave the groove enough punctuation for the five-minute test. Longer-term development remains the focus of M3 and M4.

**Question:** Can the engine invent and evolve musical material without sounding random or aimless?

- Introduce a deterministic seed and explicit pseudorandom state.
- First replace one element of the accepted groove with generated material. Expand to persistent rhythmic, bass and sparse melodic patterns within a stable harmonic context.
- Experiment with weighted selection, Euclidean rhythms where useful, arpeggiation and constrained variation.
- Retain pattern identity while introducing controlled mutations at musically appropriate boundaries.
- Display seed, generated patterns, harmonic context and mutation decisions in the playground.
- Test reproducibility using finite input histories, including commands at different musical positions and multiple commands at one position. Test timing, pitch, pattern invariants and bounded diagnostics independently. Defer persistent session capture.

**Exit criteria:** at least five minutes of coherent generated music with recognisable recurring ideas and meaningful variations. The same algorithm version, seed, effective configuration and ordered inputs at the same effective musical positions reproduce the same decisions. Listening feedback identifies where keeping material unchanged or varying it served the groove.

### M2 listening checkpoints

- **M2a — Generative bass.** [Seeded two-bar hooks](experiments/m2a-generative-bass.md) over the accepted accompaniment. Listen for identifiable anchors and evolving responses. Hold and Vary use [effective musical positions](decisions/0004-seeded-pattern-evolution.md). Ben accepted the bass baseline. M2c assessed the combined mutations in the full groove.
- **M2b — Generative percussion.** The [M2b comparison](experiments/m2b-generative-percussion.md) covers generated hats and backbeat variation with independent, isolated and coincident fills. Ben slightly preferred Weighted. Local changes alone gave too little sense of movement. Use conventional 1-, 2-, 4-, 8- and occasionally 16-bar Patterns with independent mutation rates. Preserve local phase across Phrase boundaries. Reserve odd lengths for separate optional experiments.
- **M2b.1 — Musical phrasing.** Ben [approved Moderate phrasing](experiments/m2b1-musical-phrasing.md#listening-sign-off) for its clear punctuation and sense of musical structure. Keep it as the default for M2c. Pronounced felt too busy for focus listening.
- **M2c — Harmonic colour and integration.** [M2c.1](experiments/m2c-harmonic-colour.md) compares authored material against a short A minor progression with adaptive bass and generated chord voicings. Initial feedback prompted a Triads, Sevenths and Mixed comparison to assess harmonic clarity. Ben selected Mixed for clearer harmony with occasional sevenths and requested removal of ninths. [M2c.2](experiments/m2c-harmonic-colour.md#m2c2-listening-comparison) compares sparse responses to chord stabs with an independent two-bar motif. Ben heard the original response as a chord embellishment. Warm pluck worked for both behaviours in this groove. Ben selected [Strict eighth-note timing](experiments/m2c-harmonic-colour.md#m2c2-rhythm-comparison) for the independent pluck. M2c.3 verified 160 bars with background playback and build load. Ben assessed the same seed on a separate listening run.

## M3 — Autonomous arrangement

**Question:** Can Phaseflow develop musical ideas over time like an electronic music producer?

- Introduce explicit section intent and phrase-aware arrangement decisions.
- Model part-instance participation and lifecycle; distinguish temporary absence from retirement.
- Add controlled introductions, fades, modulation, arrangement-directed percussion fills, breakdowns, builds and returns.
- Use a rolling plan with a scheduler-reported commitment boundary. Test revisions against already scheduled events and sounding voices.
- Overlap two Part Instances sharing an Instrument definition and verify that fading, muting or retiring one leaves the other unaffected.
- Establish constraints for rhythmic anchors, low-frequency occupancy, density and automation ownership.
- Add playground inspection and forced arrangement actions for fast experimentation.

**Exit criteria:** a convincing autonomously arranged passage with several perceptible but coherent stages. Entries, exits, fills and returns make musical sense, and even a forced transition cannot corrupt scheduling or leave stale instances. A human judges that the arrangement enhances rather than interrupts concentration.

### M3 listening checkpoints

- **M3a — [Controlled participation](experiments/m3a-arrangement-study.md).** Ben [approved the 64-bar study](experiments/m3a-arrangement-study.md#listening-sign-off) on both listening seeds. The exposed chord stabs worked once the progression was familiar.
- **M3b — Autonomous Section planning.** Seeded choices, rolling revisions, directed fills and forced actions.
- **M3c — Timbral development.** Explore gradual changes in brightness and effects with explicit automation ownership.
- **M3d — Sustained harmony and lifecycle.** Try a soft pad, overlapping instances and retirement.
- **M3e — Integrated arrangement.** Target 15 minutes of autonomous listening with background playback and build load.

Refine M3b–M3e after each listening checkpoint. Scene generation and inheritance remain in M4.

## M4 — Continuous set generation

**Question:** Can Phaseflow move between musical identities without sounding like separate tracks?

- Introduce explicit Scene targets using the simplest description that supports intentional movement. Test how to adapt or replace persistently unreachable targets.
- Generate new musical identities using inheritance, mutation and selective replacement.
- Plan overlapping part-level transitions; keep compatible anchors where appropriate.
- Start within one tonal centre. Validate harmonic overlap, including sustained material and tails, and allow changes to be deferred. Changing tonal centre is an optional experiment.
- Observe target versus realised musical identity and the reasons for major decisions.
- Simulate longer sessions and verify bounded history, resource lifecycle and structural constraints.

**Exit criteria:** at least one hour of uninterrupted listening with several meaningful identity changes. Rhythm, timbre, density and instrumentation can establish a new identity while the tonal centre stays fixed. Transitions feel continuous and some Parts outlive their original Scenes. No persistent musical clashes, competing bass foundations, unintended gaps, scheduling duplication or unbounded resource growth. Explicit human listening sign-off is essential.

## M5 — Musical character

**Question:** Can a small number of high-level controls steer the experience in recognisably different directions?

- Experiment with independent character dimensions (e.g. warmth, darkness, hardness, energy, melodic prominence, complexity and variation).
- Translate character into coherent targets and constraints for instrument choice, harmony, patterns and arrangement.
- Keep perceived energy separate from output volume and tempo.
- Apply character changes gradually at appropriate musical boundaries; handle rapid adjustments without thrashing.
- Develop a small, musically validated preset collection; record reproducible seeds and listening comparisons.

**Exit criteria:** configurations produce distinct but internally coherent musical experiences. The controls have intelligible effects and live changes preserve the set's continuity. Avoid exposing dimensions that are redundant, arbitrary or not useful for listening.

## M6 — Listener product and extended validation

**Question:** Is Phaseflow something we would actually use for everyday coding sessions?

- Build a distraction-free listener UI distinct from the developer playground.
- Provide simple playback, volume, tempo/character controls and presets; choose useful persistence.
- Handle audio permission, readiness, loading and recoverable errors clearly.
- Test desktop browsers, accessibility, background playback and representative coding workloads.
- Perform multi-hour listening and soak tests, tune mixing and resource usage, and document known limitations.
- Confirm asset licences, static deployment workflow and any product/privacy/licensing decisions before wider distribution.

**Exit criteria:** A human chooses to use Phaseflow regularly; multi-hour sessions remain musically engaging, unobtrusive and technically reliable. The experience is easy to start and leave running.

## Cross-cutting acceptance

- Preserve the domain boundaries and vocabulary in the approved documents.
- Build only the minimum required for the next testable musical result.
- Keep tests and documentation aligned with the actual implementation.
- Capture noteworthy listening feedback with preset/seed, build or commit, browser, duration and observed issue.
- Evaluate persistence alongside change. Record how often changes are heard, their magnitude and how far the identity drifts across the session. Note effects on concentration. These observations do not prescribe a quota of changes or a set of sliders.
- Record decisions and experiments; distinguish failures, technical verification and subjective judgements.
- Avoid assigning equal priority to every future feature. Sound quality and reliable timing are foundational.

## M0 verification and handoff

Local checks on 27 December 2026 used macOS 15.6, Node 24.24.0 and pnpm 12.31.0. A clean temporary copy passed the frozen install, typecheck, Vitest shell test, production build and Wrangler dry run. Chrome rendered the development shell, applied and reverted a hot update, and reloaded the production preview and locally served Wrangler assets. The default shell retained Node 22.1.0. Live deployment remains pending owner approval.

The M1a experiment above informs M1b sound design and M1c extended testing.
