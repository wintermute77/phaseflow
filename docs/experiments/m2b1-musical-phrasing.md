# M2b.1 — Musical phrasing

## Listening comparison

Can you hear the groove answer itself and settle back into familiar material without watching the rack? Does it stay comfortable for focused work?

Use Chrome, 124 BPM, the default mix, Weighted percussion and Independent Pattern lengths. Select **Hide musical cues** before starting. Keep the chords audible for the first pass. Stop between settings. Each 32-bar pass lasts about 62 seconds.

| Pass | Append to the local address | Listen for |
|---|---|---|
| 1 | `?seed=77&phrasing=subtle` | Original M2b variation |
| 2 | `?seed=77&phrasing=moderate` | A sense of phrasing without losing the hook |
| 3 | `?seed=77&phrasing=pronounced` | Whether stronger answers improve the flow or become distracting |
| 4 | Seed 124, preferred strength | Whether the result holds up with a different hook |
| 5 | Seed 6, preferred strength | Whether the result still feels natural |

Changing the selector or seed while stopped keeps the cue preference. Restart clears live commands. After the first comparison, try muting Chords if the rhythmic changes are difficult to distinguish.

Record the preferred strength, any distracting moments and whether you could feel endings without counting bars. For a specific moment, include the seed, settings, approximate time and any live commands.

## Listening sign-off

Ben approved **Moderate** on 29 December 2026. The phrasing and punctuation made the groove feel composed. Pronounced felt too busy for background listening during focused work.

Keep Moderate as the default for M2c. Retain Subtle and Pronounced for comparison. The integrated five-minute M2 check remains with M2c.

## Inspecting a passage after listening

Restore cues and restart. Lilac marks temporary edits and amber marks underlying revisions. Hover over a marked bar for its gesture. Composition decisions show ending bars, affected steps within each Part's Pattern (one-based), command overrides, validation fallbacks and resolution. The rack shows only the current two-bar slice.

Seed 77 reinforces the ending at bar 16. Seed 6 leaves space at that boundary. Listen through bar 17 for the return. Hold a Part to exclude it from subsequent gestures or Vary to give a manual edit priority for one local cycle.

## Experimental choices

The underlying bass and percussion streams run independently. Subtle preserves M2b. Moderate and Pronounced share opportunities, intentions and participating Parts. Each realised figure replaces temporary ending material once. It expires without changing the underlying revision or drift. The kick and authored chords continue throughout.

| Ending bar | Persist | Light answer | Strong ending |
|---|---:|---:|---:|
| 4 | 65% | 35% | 0% |
| 8 | 25% | 75% | 0% |
| 12 | 65% | 35% | 0% |
| 16 | 20% | 20% | 60% |

These weights precede constraints. Skip the third intermediate answer if both earlier ones occurred. Allow a whole Phrase to persist. Avoid repeating a strong gesture on consecutive Phrases. Light answers choose between a single Part and a coordinated figure. Strong endings choose between reinforcement, anticipation and deliberate space.

Moderate uses the last two beats for a light answer and the final bar for a strong ending. Pronounced allows a full bar and two bars respectively. Deliberate gaps cover the final half beat or beat in bass and hats. These are maximum editing windows. Actual changes depend on the underlying Events.

## Verification on 29 December 2026

The headless comparison covered 100 seeds × 256 bars × two percussion methods × three cycle configurations × three strengths. The 38,400 shared opportunities included 17,598 decisions to persist, 7,548 answers, 9,234 reinforcements, 1,992 anticipations and 2,028 deliberate gaps. The cycle and percussion comparisons reuse the same seed decisions.

Across 20,802 gestures, Moderate edited 145,315 Part step positions (6.99 per gesture) and Pronounced edited 192,841 (9.27). No validation fallbacks occurred. The peak underlying bass drift was six edited positions. Underlying revisions matched across strengths. A separate 10,000-bar run checked bounded history and retained playback blocks.

The Chrome trials used seed 77, 124 BPM, Weighted percussion, Independent lengths, successive scheduling windows and muted browser output. Counts cover 32 complete bars per strength.

| Strength | Expected and confirmed Events | Minimum lead | Maximum active IDs |
|---|---:|---:|---:|
| Subtle | 564 | 42.27 ms | 38 |
| Moderate | 569 | 42.17 ms | 39 |
| Pronounced | 580 | 41.90 ms | 43 |

All three runs had zero missed, duplicate or late callbacks and zero late refills. The full suite passed 61 Vitest tests and seven Chrome scenarios, including restart, hidden cues and agreement between the displayed bass and realised Pattern. The listening assessment is recorded separately above.
