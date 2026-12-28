# M1c — Desktop playback reliability

## Protocol

Use the [accepted Deep Groove](m1b-groove.md#listening-sign-off) at 124 BPM and −12 dB with the default mix. On macOS run `caffeinate -i pnpm test:soak` in the configured project shell with port 4173 free. Each strategy plays continuously for 496 bars (31 Phrases, 8,153 Events, 16 minutes) in a fresh Chrome profile. A brief restart follows each Stop. The harness leaves system volume untouched.

| Minutes | Player visibility | Workload |
|---|---|---|
| 0–3 | Visible | Foreground baseline |
| 3–9 | Hidden | Normal desktop activity |
| 9–15 | Hidden | Typecheck and production build every 30 seconds in a temporary copy |
| 15–16 | Visible | Foreground recovery |

The harness records document visibility changes and checks Chrome launch flags. It leaves the hidden player unpolled. An external Node process schedules the workload and collects macOS process statistics. The audio clock drives playback and closes bars. Sleep, missing samples, an unexpected visibility transition or a harness failure requires repeating the affected session. Record an engine interruption separately and investigate it before retesting.

Local JSON files in `test-results-history/` include the base revision, production asset digest, timestamps, visibility, build durations, resource samples and playback snapshots. Preflights are labelled separately. To investigate a particular incident, compare its wall time with phase transitions, builds and resource samples. Playback counters are cumulative, so they cannot locate every incident in time.

## Interpreting the measurements

- Compare expected Events against unique identities in completed bars. The raw callback counter can include lookahead into the following bar. Inspect misses, duplicates, non-positive lead, positive lead below 10 ms and late refills separately.
- Use the top-level session snapshot. Its minimum and mean cover all callbacks. P05 and median use the most recent 1,024. The nested M1b trial covers only bars 5–36.
- Registration counts cover application-owned IDs. Cumulative registrations increase normally in windows mode. Check maximum concurrent IDs, successful replenishment, zero registrations and independent destination silence after each Stop.
- Sample the disposable Chrome process tree every 30 seconds. Sum CPU percentages (100% represents one logical core) and resident memory across the tree. Shared pages may be counted multiple times. Samples include browser overhead and the covering tab, exclude separate build processes and can miss short spikes. Compare like phases and check recovery before attributing growth to the player.
- Meter peaks are sampled. Assess musical continuity and glitches separately by ear.

## Results — 28 December 2026

Apple M3 · macOS arm64 (Darwin 24.6.0) · Chrome 153.0.8010.53 · Tone.js 15.1.22 · 44.1 kHz · 100 ms lookahead. Both runs used local changes on base `4f937c6` with identical production assets (SHA-256 `ddf63cfac90c09a84c9e721015d83d27699dcd3d95cb74e5f0bfb1c7e6153edf` over sorted asset contents).

| Strategy | Start UTC | Seconds | Events | Min lead ms | Mean ms | Recent P05 ms | Recent median ms | Max IDs | Refills | Output peak dBFS |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Recurring | 16:14:04 | 960.259 | 8,153 | 36.55 | 72.53 | 48.50 | 73.75 | 263 | 0 | −17.42 |
| Windows | 16:30:08 | 960.274 | 8,153 | 35.83 | 72.11 | 46.97 | 71.17 | 36 | 496 | −17.40 |

Each session completed 496 bars with 8,153 unique Events and 8,154 raw callbacks including the next downbeat. No missed, duplicate, late or at-risk callbacks, late refills, browser errors or interruptions were recorded. Both tabs stayed hidden for the full background interval. All 24 build cycles succeeded, taking 397–599 ms each. These spaced builds represent a light intermittent workload.

### Chrome process tree

Each cell reports CPU percentage and summed resident memory in MiB. The first three columns use medians of samples strictly inside each phase, excluding startup and phase transitions. Recovery has just one interior sample at 15:30.

| Strategy | Foreground | Background | Background with builds | Recovery |
|---|---:|---:|---:|---:|
| Recurring | 24.4% / 787 | 12.5% / 396 | 14.9% / 415 | 28.6% / 542 |
| Windows | 26.4% / 1,096 | 15.4% / 837 | 15.5% / 812 | 29.8% / 705 |

CPU reached 53.9% and 100.2% respectively at foreground restoration and fell by the next sample. Neither tree showed sustained growth. The windows run used more resident memory for much of the session, but the two profiles already differed during startup. One run per strategy cannot attribute that difference to scheduling. Recheck memory over longer sessions as the engine grows.

The windowed scheduler registered 8,188 IDs over the session, held 34 at the last snapshot and cleared all on Stop. Both runs passed the independent output silence check, restarted in bar one and stopped cleanly again. The four short Chrome tests also passed, covering repeated starts, interruption recovery, release tails and reload. In a separate Vite development copy, two hot updates returned playback to idle. Each Start registered one set of 263 recurring Events.

## Listening sign-off

Ben listened to both sessions on 28 December 2026 and reported continuous, clean playback with no noticeable difference between strategies. No audible playback faults were reported.

Ben found the same 16 bars tiring over 32 minutes. For M2, compare the fixed reference with a version that varies one Part while keeping the other Parts recognisable.

## Recommendation

Keep recurring scheduling as the reference for fixed M2 material. Retain successive windows for ongoing scheduling as M3 introduces rolling plans. No change to the transport, lookahead or audio graph is warranted by this experiment. Reassess under actual generation and overlapping Part Instances. Computer sleep, multi-hour stability, other browsers and other hardware remain untested here.
