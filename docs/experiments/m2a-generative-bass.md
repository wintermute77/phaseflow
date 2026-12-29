# M2a — Generative bass

## Listening protocol

Run `pnpm dev` and open the Vite address in Chrome. Select **Generative Groove** with **Fixed · M2a** percussion, or append `?seed=124&drums=fixed` to the local URL. Keep the default mix and 124 BPM for the first comparison. The accepted Deep Groove kick, hats, backbeat, chord stabs and synthesis stay fixed. Only bass Event content evolves.

Listen for one to two minutes per seed. A two-bar hook lasts about 3.87 seconds at this tempo. Use Stop between seeds. For an unprompted listening pass, leave Composition decisions closed.

| Seed | What to listen for |
|---|---|
| 124 | An offbeat A1 opening close to the reference, with a shifted pickup at bar 5 |
| 77 | An upper G and E response, a fill in bars 5–6 and a return at bar 7 |
| 6 | A later first attack with shorter articulation, then rhythmic and pitch changes |

Compare recognisability, bass and kick balance, the second bar’s answer, the frequency of meaningful changes and whether the line feels too busy or too static. Note any distracting turn with the seed, bar and commands used. Restart repeats the seed from bar one. Compare the opening with an earlier pass. Try holding a revision, requesting Vary while held and releasing it.

## Technical checks

The fixed corpus of seeds 0–99 produced 99 distinct opening Patterns. Different seeds can converge on the same musical choices. Across 256 bars per seed, 12,700 subsequent decisions included 7,614 repeats, 985 rhythmic edits, 1,519 pitch edits, 479 accents, 574 fills and 1,529 returns. No generation or variation fallbacks occurred. The largest difference from the source involved six sixteenth positions, counting both removal and insertion when a note moves.

An additional 10,000-bar simulation checked retained cycles and decision history. The normal one-bar refill simulation retained at most two cycles and 100 decisions. The test suite covers stable anchors, validation at loop seams, effective commands, deterministic replay, independent streams and invariant Event content under different window subdivisions. See [ADR 0004](../decisions/0004-seeded-pattern-evolution.md).

On 28 December 2026 five Chrome integration tests passed, including the fixed presets, Hold, Vary, Release, same-seed restart, mix persistence, silence and reload. Three additional muted Chrome checks ran concurrently at 124 BPM with default trim. The following figures cover the first 32 complete bars per seed.

| Seed | Expected and confirmed Events | Minimum lead | Peak active registrations |
|---|---:|---:|---:|
| 124 | 510 | 41.99 ms | 35 |
| 77 | 512 | 42.04 ms | 35 |
| 6 | 510 | 42.31 ms | 35 |

No missed, duplicate or late callbacks occurred. The raw callback count included one additional lookahead downbeat per run. The two extra Events for seed 77 come from fills beginning at bars 5 and 21. These checks cover technical playback only.

## Listening sign-off

Ben accepted the hooks and their musical identity through variation. Changes were subtle enough to be difficult to recognise without visual cues. Keep bass-v1 unchanged as the reference for M2b. Reassess whether multiple evolving Parts create enough perceptible movement at M2c. These edits develop material within a Scene. A transition between Scenes is a later, wider change of identity.
