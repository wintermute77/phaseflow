# M1a playback reliability

## Reproduction

Use the [local setup](../../README.md#local-development), installed Chrome and `pnpm test:reliability`. For a targeted repeat after building, run `pnpm exec playwright test reliability.spec --grep background`. Avoid switching the test tabs. JSON results remain local in `test-results-history/`. Each file records the base Git revision and the hash of the actual built assets, including uncommitted changes.

The two-bar percussion has 21 hits. Each trial warms up for four bars, scores bars 5 through 68 (672 expected callbacks, 123.871 seconds at 124 BPM) and leaves a final bar to collect the result. The harness then stops, restarts and stops again. Volume is −24 dB.

Recurring mode registers all 21 hits at two-bar intervals. Window mode queues two bars and adds the next bar with fresh one-shots on each bar boundary. Registration counts cover application-owned IDs, including the refill callback. Tone manages further internal events. A late callback has no positive scheduling lead. A positive lead below 10 ms is at risk. Missing and duplicate identities are checked against the score by absolute tick, Part and Event index.

## Experimental controls

- Headed Google Chrome, one trial at a time. Check the launch arguments for audio muting and the three background exemptions. Under load, repeatedly typecheck and build an isolated project copy while playing the preview. The build count covers the full trial, including warm-up.
- The first preflight could not read Chrome's launch arguments without explicit automation mode. The initial two background attempts then failed the visibility gate because Playwright 1.66 enabled focus emulation. Both attempts were excluded before measurement.
- For background trials, run the installed Chrome executable with a temporary profile and private pipes. The Playwright connection disables focus emulation on the session that would otherwise enable it. Verify an actual visibility change when a second tab covers the player, log transitions and reject any return to visible during measurement. No hidden-page polling drives timing.

## Results

27 December 2026 · Apple M3 · macOS 15.6 arm64 · Chrome 153.0.8010.53 · Playwright 1.66.1 · Tone.js 15.1.22 · 48 kHz · 100 ms lookahead. Local M1a changes on base `d8edf67`. All six trials used the same production assets (SHA-256 `730312a5c903c023770ecbe335d1387e2bb16987779f79f4067e6388fabf013f` over the sorted asset contents).

| Strategy | Condition | Min ms | P05 ms | Median ms | Mean ms | Max IDs | Refills | Peak dBFS | Builds |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Recurring | Foreground | 41.35 | 47.76 | 73.23 | 73.77 | 21 | 0 | -28.73 | — |
| Recurring | Background | 41.40 | 49.61 | 73.10 | 72.64 | 21 | 0 | -28.74 | — |
| Recurring | Load | 41.35 | 48.92 | 73.87 | 73.21 | 21 | 0 | -28.74 | 464 |
| Windows | Foreground | 41.70 | 49.57 | 73.18 | 73.05 | 22 | 64 | -28.74 | — |
| Windows | Background | 42.22 | 47.78 | 71.85 | 72.97 | 22 | 64 | -28.74 | — |
| Windows | Load | 41.48 | 48.58 | 74.43 | 73.61 | 22 | 64 | -28.73 | 479 |

The four foreground/load runs and two corrected background reruns each delivered 672 of 672 callbacks. No duplicates, missing events, late or at-risk callbacks, late refills, build failures or page errors were recorded. Both background traces stayed hidden across the measured range. All six runs showed signal activity, returned to zero owned registrations on Stop, restarted within bar one and stopped again. Lead is callback time remaining before scheduled rendering. Peak is a sampled post-gate level, not a continuous true-peak measurement.

## Additional checks

Three short Chrome tests exercise both modes and audio interruption. A separate analyser watches the browser destination to verify silence after Stop independently of the UI meter. The maximum-volume test at 150 BPM requires a sampled peak below 0.5012 linear amplitude (approximately −6 dBFS).

React Fast Refresh initially preserved playback after a component edit. Registering a Vite listener inside the refreshed module stopped only the first update. Moving the subscription into a stable development-only module allowed consecutive edits to stop playback. The isolated Chrome check observed 21 active registrations, zero after the update, 21 after restart and idle again when the edit was reverted. This change leaves the production assets unchanged.

## Interpretation

Use recurring registrations as the reference for the fixed M1b phrase. Keep windows available to test the evolving arrangement path. With 64 new refills in each measured run and a maximum of 22 outstanding registrations, one-bar replenishment is viable for this fixture. No evidence here justifies increasing lookahead or moving scheduling to another thread.

These runs do not establish long-session reliability, behaviour during computer sleep or audio quality. Test the larger M1b graph again, including the M1c soak.

## Listening sign-off

Ben accepted M1a on 27 December 2026 after a separate listening test of the two-bar percussion groove. He heard clear percussion, steady rhythm and no unwanted artefacts. Switching tabs or applications had no audible effect, and he could hear no difference between the two scheduling strategies.
