# M1b — Deep Groove

## Musical material

The original 16-bar A minor Phrase uses Tone.js synthesis only. There are no redistributed samples or third-party recordings. The two-bar Percussion Reference retains the M1a score and voice settings. Both use the [session rack](../decisions/0003-instrument-rack.md).

The kick anchors every beat. A two-bar bass figure changes in bars 5–8, and a four-bar chord figure changes its last voicing and timing in bars 9–12. Quiet hat variations occur in bars 4, 14 and 16. The final bar leaves space for the return to bar one. No random generator, restart or audio file loop is involved.

The starting mix uses a 50 Hz kick, a filtered triangle bass, three-note chord stabs and a low-pass filtered dotted-eighth echo. The kick ducks bass by 5 dB over 6 ms with 150 ms recovery. The limiter threshold is −2 dB. The original audition started at −24 dB. The revised playground starts at −12 dB and allows 0 dB. The instrumented trials explicitly select −24 dB for comparison. These values are open to listening adjustments.

## Chrome protocol

Run `caffeinate -i pnpm test:groove` on macOS. This uses the [M1a protocol](m1a-playback-reliability.md) with Deep Groove at 124 BPM. Four warm-up bars precede 32 measured bars (61.94 seconds), crossing two Phrase boundaries. Each 16 bars contains 263 Events, counting each chord note separately. Both strategies must deliver 526 callbacks per trial. Successive windows must replenish 32 times during measurement.

The harness checks actual tab visibility, uses disposable Chrome profiles and runs repeated typechecks and production builds in temporary copies for the load condition. Each trial checks Stop, restart in bar one and Stop again. Local JSON summaries remain in the ignored `test-results-history/` directory.

## Results before listening adjustments

27 December 2026 · Apple M3 · macOS 15.6 arm64 · Chrome 153.0.8010.53 · Playwright 1.66.1 · Tone.js 15.1.22 · 48 kHz · 100 ms lookahead. Local changes on base `7cbf9e2`. All six trials used the same production assets (SHA-256 `55af4ee31ef4ebf26ae243b5ba116b8dbd0aee3254989c488f4cbda3197d1b8f` over sorted asset contents).

| Strategy | Condition | Min ms | P05 ms | Median ms | Max IDs | Refills | Mix dBFS | Output dBFS | Builds |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Recurring | Background | 41.61 | 48.02 | 71.48 | 263 | 0 | -5.45 | -29.43 | — |
| Recurring | Foreground | 43.78 | 48.47 | 72.8 | 263 | 0 | -5.51 | -29.51 | — |
| Recurring | Load | 41.74 | 46.84 | 72.62 | 263 | 0 | -5.41 | -29.39 | 247 |
| Windows | Background | 43.94 | 48.28 | 73.01 | 36 | 32 | -5.52 | -29.5 | — |
| Windows | Foreground | 41.44 | 47.03 | 71.63 | 36 | 32 | -5.46 | -29.44 | — |
| Windows | Load | 41.44 | 49.27 | 74.39 | 36 | 32 | -5.51 | -29.45 | 252 |

Each trial delivered 526 of 526 expected callbacks. Zero missed, duplicate, late or at-risk callbacks and zero late refills. The hidden-tab trials stayed hidden throughout measurement. Both load runs completed without build failures. Each Stop returned application-owned registration counts to zero.

Lead measures time remaining before scheduled playback. At risk means a positive lead below 10 ms. Registration counts exclude Tone internals. Builds include warm-up. The mix and output columns are sampled peaks before the limiter and after the output gate respectively. Neither is a continuous true-peak measurement.

The four headless Chrome playback tests passed, covering 100 and 150 BPM, independent destination monitoring, mix controls, delayed chord cleanup, preset changes, restarts, interruption recovery and reload. In a separate Vite development copy, two consecutive hot updates returned the player to idle. Each start registered 263 Events.

Keep recurring playback as the fixed reference. The windowed strategy delivered the same event counts with fewer active registrations. These short runs establish local scheduling behaviour. They cannot establish perceived groove, absence of audible glitches, performance during sleep or long-session stability.

## Listening sign-off

On 28 December 2026 Ben found the original groove convincing and comfortable, the balance good and the 16-bar seam unobtrusive. Ducking was subtle. Echo added warmth and depth to this chord voice. Assess echo per voice in future. Overall level was low, and the first bar’s step-14 C2 made the bass sound displaced by a bar.

The revision leaves beat four of the first bar open and moves the accent to step 30 in the two-bar preview. Bass variations still fall in bars 6 and 8. Prefer the last bar of a repeating unit for fills when the intent is to signal its ending. The new default adds 12 dB and the maximum adds 6 dB relative to the old slider. The authored balance, ducking and echoes are unchanged.

Two muted headless Chrome checks covered 17 bars each at 124 BPM with the revised bass and default Part trims. Sampled output peaked at −17.55 dBFS in recurring mode at −12 dB and −5.49 dBFS in windows mode at 0 dB. Neither run reported missed, duplicate or late events. All four playback tests passed. The six-condition comparison above remains evidence for the original revision.

**Accepted by Ben on 28 December 2026.** After listening again, Ben approved Deep Groove with the revised two-bar bass phrasing and master volume range. This version is the musical reference for subsequent work.

### Listening checklist for future comparisons

Lower system volume before restarting. Check the two-bar bass phrasing and playback level.

1. Does the full mix feel steady and worth leaving on while coding? Can you hear where bar 16 wraps?
2. Solo kick and bass together. Compare ducking on and off for clarity, weight and conspicuous pumping.
3. Solo the chords and compare echoes on and off. Reset the mix and check whether the chords sit comfortably behind the groove.
4. Compare Percussion Reference and Deep Groove while stopped between selections. Check both scheduling modes. Listen for harshness, gaps, double attacks, clicks or lingering audio after Stop.
5. Record the preset, tempo, browser, listening duration, perceived changes and any distracting moments. Include the bar or control action if known.

M1c covers the longer desktop soak and resource assessment.
