# M2b — Generated percussion

## Listening comparison

Open the playground in Chrome with `?seed=77&phrasing=subtle` appended to the address. Use 124 BPM, default mix and successive windows. Stop before changing generation settings. Restart clears live commands. Keep the seed fixed for the comparisons below.

1. Compare **Fixed · M2a** with **Weighted**. Listen for the effect of the extra soft hats and backbeat pickups on the pulse and on concentration.
2. Keep **Independent** lengths. Compare **Isolated** and **Paired with bass**. The bass fill begins in the cycle starting at bar 5. Listen especially to the end of bar 6, about 11 seconds in. In paired mode the hats answer the bass. Both resolve in bar 7. The same comparison recurs in bars 21–22.
3. Switch between **Weighted** and **Euclidean** with the other settings unchanged. Decide whether more evenly spaced ghost hits add useful movement.
4. Try the different cycle lengths, then Hold and Vary each generated Part independently. Check whether the changes retain a sense of phrasing.

Compare by ear before opening Composition decisions. Note any distracting event with seed, settings, bar and commands. The final assessment of cumulative movement remains in M2c.

## Musical choices

The M2a bass algorithm and sound palette are unchanged. The kick stays fixed. Each generated percussion Part uses its own seed-derived stream. Hat and backbeat edits preserve the primary accents. A temporary fill normally resolves at the next local cycle. Hold can prolong a fill. Explicit Vary takes priority over automatic fills.

| Setting | Behaviour |
|---|---|
| Weighted | Three ghost hats across eight offbeat slots, favouring answering positions. Move one hit or change its accent. |
| Euclidean | Three ghost hats spaced by two, three and three slots, rotated as a group. Fills can temporarily depart from this spacing. |
| Independent fills | Each Part chooses its own changes, including possible coincidences. |
| Isolated fills | Leave space for a bass ending and audition hat fills separately. |
| Paired fills | Add a hat ending to a bass fill while allowing normal movement elsewhere. |

Isolation and pairing are listening experiments. Neither imposes a general restriction on simultaneous changes. Hat decisions normally change material after 4–8 bars and backbeat decisions after 8–16 bars, with exceptions for fills, returns and overrides.

| Cycle comparison | Kick | Hat | Backbeat | Bass | Authored chord material |
|---|---:|---:|---:|---:|---|
| Matched | 1 | 2 | 2 | 2 | Deep Groove |
| Independent (default) | 1 | 2 | 4 | 2 | Deep Groove |
| Extended | 1 | 2 | 4 | 4 | First 8 bars of Deep Groove |

Lengths are in bars. Extended is a separate phrasing study. The first bass pair states the original motif without its last pickup, and the second pair contains the evolving answer. The default and matched modes preserve the accepted bass timeline exactly. Each command targets the first unprepared cycle of its own Part. The two-bar display window can show just half of a four-bar Pattern.

## Verification

For each percussion method, 100 seeds ran for 256 bars each. Tests checked backbeat anchors, ghost density, hit spacing, Euclidean rotation, bounded history and independent controls. Separate comparisons checked the unchanged kick, bass and chords across the drum and fill settings. Synthetic odd lengths remain timing tests only.

All six playback scenarios passed in Chrome, including the percussion control scenario on rerun after correcting its dropdown locator.

Three muted Chrome runs on 28 December 2026 used seed 77 at 124 BPM for 32 complete bars each.

| Configuration | Expected and confirmed Events | Minimum lead | Maximum active IDs |
|---|---:|---:|---:|
| Weighted, matched, isolated | 570 | 41.99 ms | 39 |
| Weighted, independent, paired | 564 | 42.45 ms | 39 |
| Euclidean, extended, independent | 558 | 41.99 ms | 37 |

All three sessions replenished 32 times with no late, missed or duplicate callbacks. The raw callback counts include one further lookahead downbeat per run.

## Listening sign-off

Ben slightly preferred Weighted rhythms. The occasional secondary hat or bass change left the combined groove feeling homogeneous, with insufficient movement between musical phrases. Keep Weighted as the default and Euclidean available. Retain this experiment as the Subtle reference for [M2b.1](m2b1-musical-phrasing.md). Ben subsequently approved Moderate phrasing in M2b.1.
