# M3a — Arrangement study

## Listening sign-off

Ben accepted M3a on 30 December 2026. The arrangement sounded musically composed on both seed 696873512 and seed 77. During the four bars without bass, the chord stabs worked on their own because the earlier groove had established the progression. Ben could mentally fill in the missing foundation.

For M3b, listen for whether the harmony stays clear if a breakdown comes earlier. This study left that question open.

## Listen in Chrome

Run `pnpm build` and `pnpm preview --host 127.0.0.1 --port 4173`. Enable **Hide musical cues** for each pass and keep the default mix at 124 BPM. Use Stop before changing Arrangement. Restart returns to bar 1 with the same seed.

| Pass | Local preview | Listen for |
|---|---|---|
| A | [M2 reference](http://127.0.0.1:4173/?seed=696873512&harmony=full&voicing=mixed&arp=independent&voice=pluck&arpRhythm=strict) | Revisit the complete groove for 16–32 bars. |
| B | [Study, same seed](http://127.0.0.1:4173/?seed=696873512&arrangement=study) | Listen through 64 bars, about 2 minutes 4 seconds. |
| C | [Study, seed 77](http://127.0.0.1:4173/?seed=77&arrangement=study) | Check whether the same trajectory suits a different hook. |

The Study selector restores Weighted percussion, Independent Pattern lengths and fills, Moderate phrasing, Mixed voicing and Independent Warm pluck with Strict rhythm. Switching back to Off keeps that configuration for comparison. Normal preset and seed links default to Off.

Does the opening feel intentional? Can the pluck enter without drawing attention? Do the chords hold together when the bass drops out? Does the return feel satisfying? Note any distracting gesture, awkward handoff or unwanted silence with seed and bar.

## Inspect the study

Restore cues for the Section display. Each strip shows 64 bars sampled at their midpoints. Brightness represents arrangement gain. Amber shows a fade in progress. The gain readout follows the current tick, including short changes that fall between samples. An absent Part retains a dimmed Pattern. Its generator still responds to Hold, Release and Vary.

| Bars | Intent | Participation |
|---|---|---|
| 1–16 | Establish | Open with kick, bass, hats and chords. Add backbeat at 9 and fade in the pluck over 13–16. |
| 17–32 | Develop | Let the six Parts evolve together. |
| 33–44 | Reduce | Fade the pluck out over 33–36. Withdraw backbeat at 37. Reduce hats by 6 dB over 41–44. Fade the bass over bar 44’s last beat. |
| 45–48 | Breakdown | Leave kick, lighter hats and chords exposed for four bars. |
| 49–60 | Return | Restore bass before its first attack at 49. Restore hats over 49–52. Add backbeat at 53 and fade the pluck in over 57–60. |
| 61 onward | Sustain | The full groove continues past bar 64 without repeating the arrangement. |

The bass absence starts around 1:25 and the return around 1:33. The kick remains continuous. Backbeat edges and bass re-entry use six ticks of smoothing, about 30 ms at 124 BPM. Previous echoes can decay after a withdrawal. No automatic change to master volume or chord voicing is applied.

## Verification

Run `pnpm test`, `pnpm test:e2e` and `pnpm test:study` with the local preview stopped. The study harness opens three muted players in an isolated Chrome profile. It checks actual tab visibility and reads bounded session snapshots independently of React refreshes. Keep the machine awake and leave the test windows alone. Use the M1c Chrome path override if needed.

The headless comparison covers seeds 0–99 across 256 bars each. It checks the arranged stream against an independently generated M2 reference with the intended absences removed. Additional checks cover 10,000 bars of bounded state, exact transitions, split reads, commands during absence, stale callbacks, failure handling and automation cleanup. See [ADR 0006](../decisions/0006-arrangement-study.md).

### Results · 30 December 2026

All 119 unit tests and 13 Chrome playback scenarios passed, including restart during the first pluck fade. The initial three-player harness timed out during shutdown after all players reached bar 64. The revised harness invokes the Stop handler without waiting for foreground pointer interaction. The repeat passed, including zero active registrations and silent output after Stop for all players.

| Seed | Visibility at first and final check | Expected and confirmed Events | Minimum lead | Maximum active IDs | Mix peak | Output peak |
|---|---|---:|---:|---:|---:|---:|
| 696873512 | Hidden | 1,124 | 32.23 ms | 44 | 0.515 | 0.128 |
| 77 | Visible | 1,172 | 36.46 ms | 46 | 0.501 | 0.126 |
| 124 | Visible | 1,246 | 36.19 ms | 47 | 0.532 | 0.134 |

All three concurrent muted Chrome players completed 64 bars and all ten gain instructions each. No missed, duplicate or late note callbacks, late refills or missed or late fades were reported. Nonzero signal samples increased at each completed-bar check.
