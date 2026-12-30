# M2c — Harmonic colour and integration

## M2c.3 integrated acceptance

**Ben accepted M2 on 30 December 2026.** He heard clean playback and enough musical punctuation to give the groove shape. He expects a half-hour session to feel repetitive while the progression, Instrument palette and Part functions stay fixed. Moderate phrasing provides local contrast. Longer changes in participation and modulation belong to M3, with changes of musical identity in M4.

### Reproduce the passage

Open the [local Chrome preview](http://127.0.0.1:4173/?seed=696873512&harmony=full&voicing=mixed&arp=independent&voice=pluck&arpRhythm=strict) at revision `efc26c7`. Both runs used the same production assets and Chrome 153.0.8010.53. Use seed 696873512, 124 BPM, successive scheduling windows, Weighted percussion, Independent lengths and fills, Moderate phrasing, Mixed voicing, Independent Warm pluck with Strict timing and the default mix (−12 dB, both echoes enabled). Hide musical cues and play without composition commands.

Target 160 bars, about 5 minutes 10 seconds. Switch away from the player after 50 seconds. Run local typechecks and production builds in a temporary copy at 90, 130, 170 and 210 seconds. Return to the player at 255 seconds and keep it visible until the completed-bar counter reaches 160.

### Evidence

- **29 December, instrumented run.** Chrome reported about 205 seconds hidden. All four builds succeeded. All 3,149 expected Events arrived exactly once across 160 completed bars. One additional callback belonged to the next bar under lookahead. No late or at-risk callbacks and no late refills occurred. Minimum lead was 36.59 ms. Sampled mix and output peaks were 0.519 and 0.131. Active scheduling IDs peaked at 44 and fell to zero on stop. The output monitor confirmed silence.
- **Replay.** The same seed and configuration reproduced the saved composition snapshots and Event counts at 25, 132 and 160 completed bars. Preparing the entire passage and preparing it one bar at a time produced identical Events across all 160 bars.
- **30 December, listening repeat.** Ben heard the passage on the repeat. All four builds succeeded. The last visible reading confirmed 488 of 488 Events over 25 bars. Chrome continued reporting the player as hidden after the cover tab closed, so the counter stopped refreshing and the final read timed out. The full timing results above come from the first run.

## M2c.2 rhythm comparison

In Chrome, enable **Hide musical cues**. Keep seed 77, 124 BPM, Weighted percussion, Independent lengths, Moderate phrasing, Mixed voicing, Independent arpeggio, Warm pluck, default mix and both echoes. Listen for 32 bars (about a minute) per pass. Stop before changing **Arpeggio rhythm**. The local preview links select each treatment.

| Pass | Timing | Listen for |
|---|---|---|
| [A · Current](http://127.0.0.1:4173/?seed=77&harmony=full&arp=independent&voice=pluck&arpRhythm=current) | Original sixteenth positions | Does the opening pluck feel detached from the kick? |
| [B · Strict](http://127.0.0.1:4173/?seed=77&harmony=full&arp=independent&voice=pluck&arpRhythm=strict) | Eighth-note grid | Is the line easier to follow? Does it feel too regular? |
| [C · Weighted](http://127.0.0.1:4173/?seed=77&harmony=full&arp=independent&voice=pluck&arpRhythm=weighted) | Strict with occasional pickups | Do the quick pairs help the phrase along? |

After listening, try the preferred setting with seeds 6 and 124. Briefly turn off **Arpeggio echoes** to hear the underlying rhythm. Check whether the groove remains comfortable and the line stays in the background.

**Listening decision.** Ben selected Strict. The sixteenth-note pickups in Weighted sounded awkward even when connected to a beat. M2c.3 used Independent with Warm pluck and Strict, keeping Weighted percussion and the dotted-eighth delay.

### Timing details

For seed 77 the first pluck moves from rack step 2 to step 3 under Strict and Weighted. Weighted differs from Strict in bars 14 and 22 (25.5 and 41 seconds from the start). For an earlier comparison, seed 124 introduces its first pickup at 3.3 seconds in bar 2, and seed 6 at 10.5 seconds in bar 6. Restore cues to see actual steps and the temporary Pickup label. The grid affects note attacks alone. The unchanged dotted-eighth delay can still land between eighth notes.

The two-bar opening pair keeps its Strict timing. A pickup moves the closing pair together so the first pluck leads directly into a quarter-note beat. It never follows another ornamented cycle and is suppressed during Hold, thinning and strong Phrase endings. The unchanged Response behaviour still follows actual stabs.

### Rhythm verification

Across seeds 0–99 and 256 bars per seed, each treatment played 59,052 notes (4.61 per two bars). Pitches, velocities, durations, underlying motif decisions and the other five Parts matched across treatments. These counts exclude echoes.

| Treatment | On beat | Second sixteenth | Eighth offbeat | Fourth sixteenth |
|---|---:|---:|---:|---:|
| Current | 1,543 | 21,928 | 23,376 | 12,205 |
| Strict | 13,748 | 0 | 45,304 | 0 |
| Weighted | 15,089 | 0 | 40,896 | 3,067 |

Weighted introduced 3,067 connected pickups in 9,009 full repetitions outside strong endings (34.0%). No placement required fallback to Strict. A separate crowded-pattern test checks fallback.

Three muted 32-bar Chrome runs on seed 77 each delivered 662 of 662 Events. There were no missed, late or duplicate callbacks and no late refills.

| Rhythm | Minimum lead | Sampled mix peak | Sampled output peak |
|---|---:|---:|---:|
| Current | 42.08 ms | 0.499 | 0.126 |
| Strict | 42.59 ms | 0.496 | 0.125 |
| Weighted | 41.99 ms | 0.503 | 0.127 |

All 100 unit tests passed. Eleven Chrome scenarios passed in the full run. The new rhythm selector scenario passed on rerun after correcting its test locator to use the accessible combobox name.

## M2c.2 listening comparison

Ben heard the sparse response as an extension of the chord stabs. This comparison tests whether a recurring motif can be followed independently while staying in the background.

In Chrome, enable **Hide musical cues**. Use 124 BPM, Weighted percussion, Independent lengths, Moderate phrasing, Mixed voicing, both echoes and the default mix. Allow 32 bars (about a minute) per pass. Stop before switching behaviour or voice. Each link below assumes the local preview on port 4173.

| Pass | Behaviour | Voice | Listen for |
|---|---|---|---|
| [A](http://127.0.0.1:4173/?seed=77&harmony=full&arp=response&voice=chord) | Response | Chord | Original reference |
| [B](http://127.0.0.1:4173/?seed=77&harmony=full&arp=response&voice=pluck) | Response | Warm pluck | Does timbre alone separate the reply? |
| [C](http://127.0.0.1:4173/?seed=77&harmony=full&arp=independent&voice=chord) | Independent | Chord | Compare with A for rhythmic identity |
| [D](http://127.0.0.1:4173/?seed=77&harmony=full&arp=independent&voice=pluck) | Independent | Warm pluck | Can the motif sit comfortably behind the groove? |

Repeat the preferred combination with seeds 6 and 124. Try muting and restoring Arpeggio, then turn off Arpeggio echoes. Is its absence noticeable? Can you follow the line without it demanding attention? Listen for repetitive accents, crowded echoes, loss of harmonic clarity or interference with the bass and Phrase endings. Record the seed, bar and controls for any awkward moment.

**Listening feedback.** Ben found B and D convincing. In C, the independent line and chord stabs were difficult to distinguish with the shared voice. Warm pluck suits both behaviours in this groove. Instrument choice remains contextual. Isolated plucks immediately after the kick prompted the rhythm comparison above.

### Inspecting the independent motif

Restore cues and open Composition decisions. The first two notes anchor a syncopated four-to-six-note motif. It repeats every two bars, adapting to the prevailing triad even under Hold. Automatic changes occur after 16–32 bars. Vary can edit a held motif at the next unprepared two-bar boundary. Thinned means one or two closing notes were dropped for this repetition. Phrase ending reserves the last beat for other Parts by clearing attacks and first echoes. Neither temporary edit increments the revision.

Both Instruments use the same dotted-eighth echo settings. The pluck uses a modified triangle waveform with a short envelope and a 2.2 kHz low-pass filter. Both independent treatments receive a 3 dB reduction before the user trim and echo send.

### Independent motif verification

Across 100 seeds and 256 bars each, ordinary thinning affected 3,025 of 12,800 repetitions (23.6%). The generator recalled the original idea 283 times. The simulation checked each repetition both with and without strong ending clearance. Separate checks covered 10,000 bars of bounded state, unchanged response scores, Hold across strong endings and deterministic replay under different preparation windows.

In muted Chrome, eight bars of solo Independent on seed 77 measured approximately −64.0 dBFS RMS with Chord and −64.9 with Warm pluck. Sampled peaks were −45.1 and −42.1 dBFS respectively. These measurements informed initial level matching.

Each muted Chrome pass completed 32 bars with no missed, duplicate or late callbacks and no late refills. Sampled mix peaks stayed below 0.51 and output peaks below 0.13. All 92 unit tests and 11 Chrome scenarios passed. The comparison scenario also passed after the final diagnostic label changes.

| Pass | Expected and confirmed Events | Minimum lead | Maximum active IDs |
|---|---:|---:|---:|
| A | 611 | 42.36 ms | 44 |
| B | 611 | 42.91 ms | 44 |
| C | 662 | 34.31 ms | 46 |
| D | 662 | 40.44 ms | 46 |

### Inspecting the responses

Restore cues and open Composition decisions. Each eight-bar motif selects one or two two-bar spans. The rack displays the realised slice. Rest means no response was planned. Omitted means a planned response could not fit. Shortened indicates fewer notes or a shorter final note. Changes to underlying ideas use the next unprepared eight-bar boundary. A held idea still adapts to chord timing and harmony.

Each figure has two to four notes, one or two sixteenths long, spaced two to four steps apart in C4–E5. The independent synth starts 6 dB below the chord voice and uses the same filtered dotted-eighth delay settings. The melodic line can use one interior seventh after a matching seventh stab. No ninths are permitted.

### Original response verification

For 100 seeds × 256 bars × three voicings × two percussion methods × three cycle settings, the original five Parts retained their Events. The 57,600 eight-bar cycles averaged 1.53 planned and 1.39 realised figures. Of 87,966 planned figures, 7,956 were omitted (9.04%) and 16,992 shortened. The 80,010 realised figures averaged 2.78 notes. Among 222,180 notes, 7,302 were sevenths. Mean within-figure movement was 3.80 semitones, with a maximum of nine. Estimated peak demand was three of four available voices including release at 150 BPM.

Cycle contours comprised 20,448 ascending, 18,486 descending, 10,998 arch and 7,668 valley. Decisions comprised 1,800 initial generations, 35,982 repetitions, 3,024 recalls, 3,024 placements, 2,916 density changes, 2,844 endings, 2,772 length changes, 2,772 contour changes and 2,466 rhythmic changes.

An early simulation exposed repeated misses leaving gaps of up to 104 bars. After tuning, seed 17 had one gap of just under 35 bars across each of the 18 configurations. No run repeatedly exceeded 32 bars. A separate 10,000-bar simulation verified bounded state.

Three muted Chrome trials on 29 December 2026 used the original chord foundation and response configurations for 32 complete bars each.

| Seed | Material | Expected and confirmed Events | Minimum lead | Maximum active IDs |
|---|---|---:|---:|---:|
| 77 | Chords | 593 | 42.52 ms | 42 |
| 77 | Full | 611 | 42.04 ms | 44 |
| 6 | Full | 601 | 39.98 ms | 43 |

All three had zero missed, duplicate or late callbacks and zero late refills. Sampled mix peaks stayed below 0.51 and output peaks below 0.13. All 85 unit tests and ten Chrome scenarios passed. These checks establish scheduling and control behaviour. Musical acceptance requires listening.

## M2c.1 listening sign-off

Ben selected **Mixed** on 29 December 2026. The harmony was easier to recognise, and the occasional sevenths added colour. Ninths felt jarring in this groove. The revised generator replaces those ninths with sevenths. Use `?seed=124&harmony=chords&voicing=mixed` to audition the revised passage. This is the foundation for M2c.2.

## M2c.1 voicing comparison

Ben liked the initial groove overall. Some short stabs felt disconnected from the bass, and the harmonic identity could be hard to follow. One possible cause is that some voicings rely on a bass root that has already faded. This comparison tests whether a clearer upper chord helps.

Use Chrome at 124 BPM with Weighted percussion, Independent lengths, Moderate phrasing and the default mix including echoes. Select **Hide musical cues** before starting. Allow 32 bars (about one minute) per pass. Use Stop to change **Chord voicing** or Seed without losing the cue preference.

| Pass | Append to the local URL | Listen for |
|---|---|---|
| 1 | `?seed=77&harmony=chords&voicing=sevenths` | Seventh voicings with frequent root omissions |
| 2 | `?seed=77&harmony=chords&voicing=triads` | Whether each stab feels connected to the bass |
| 3 | `?seed=77&harmony=chords&voicing=mixed` | Whether occasional colour helps |
| 4 | Seed 124 with the preferred treatment | Whether the choice holds up on a different groove |

If the difference is hard to hear, compare Triads and Mixed again on seed 124. Listen with Bass and Chords soloed together, then Chords alone. Does the progression feel easier to follow? Does the music retain its warmth? Which treatment is most comfortable for concentration?

The integrated M2 acceptance run follows the melodic comparison.

### Inspection after listening

Only upper chord pitches change between treatments. Bass notes may still include sevenths even with Triads selected. Rhythm, dynamics, echo, phrasing and the underlying chord idea stay the same.

- **Sevenths** uses seventh voicings, including root omissions and occasional root-inclusive replies.
- **Triads** plays root, third and fifth in every stab. Colour mutations remain in the idea history and are suppressed in playback.
- **Mixed** opens each two-bar span with a triad. Only the last reply can replace the fifth with a seventh. Eligible replies have equal initial weights for triads and sevenths. Each span retains its preference until a voicing change or recall.

The progression strip shows the underlying harmony. The two-bar readout shows actual upper notes. Composition decisions identify the lowest chord degree in each stab independently of the bass. Seed 77 colours four replies in the first 32 bars. Seed 124 colours all 16. These are seeded examples, not expected rates for every run.

## Original M2c.1 listening comparison

The following results describe the initial experiments before the removal of ninths. The old links still select Sevenths, now with the revised pitch palette.

Open the local playground in Chrome. Choose **Hide musical cues** before listening. Use 124 BPM, Weighted drums, Independent lengths, Moderate phrasing, default mix and echoes. Leave the mix unchanged during the first comparison.

| Pass | Append to the local URL | Material |
|---|---|---|
| 1 | `?seed=77&harmony=authored` | Approved M2b.1 reference |
| 2 | `?seed=77&harmony=chords` | Same underlying hook and percussion with adaptive bass and generated stabs |
| 3 | `?seed=124&harmony=chords` | A second generated hook |

Allow approximately one minute per pass (32 bars). Alternatively use Stop, change **Harmonic material** or Seed, then Start. Restart reproduces the opening and clears live commands.

Listen for whether the progression gives the groove depth, whether the bass remains recognisable and whether any change feels abrupt, cluttered or too predictable. After the first pass, try listening to Bass and Chords together using Solo. Check how the echo tails sit across the return.

### Original voicing behaviour

The progression spends two bars each on Am7, Dm7, Fmaj7 over A and Em7. The corresponding bass anchors are A1, D2, A1 and E2. Secondary notes move to nearby chord tones. The source hook, attacks, durations and velocity remain intact.

Generated stabs use three voices in B3–E5. The bass supplies the root except over Fmaj7, where an upper voice supplies F. The generator favours common tones and small voice movements. A ninth can colour a secondary stab in the first half of a four-bar Pattern. Automatic changes occur after 8–16 bars and preserve the first stab. A deliberate space gesture can omit an optional final response.

Restore cues to see the active chord and realised notes. Hold freezes the idea while the pitches follow the progression. Vary shifts a secondary attack at the next unprepared chord cycle, even while held. Chord revisions and drift compare ideas in a common harmony. See [ADR 0005](../decisions/0005-harmonic-realisation.md).

### Original verification

The M2c.1 simulation compared generated and authored playback over 100 seeds × 256 bars × two percussion methods × three cycle configurations. Across 151,722 stabs, average movement was 1.46 semitones per voice and the largest movement was seven semitones. The test counted 996 intentional omissions and zero voicing fallbacks. Estimated maximum simultaneous voices including release at 150 BPM was six. A separate 10,000-bar simulation verified bounded state.

Three muted Chrome runs on 29 December 2026 used the above settings for 32 complete bars each.

| Seed | Material | Expected and confirmed Events | Minimum lead | Maximum active IDs |
|---|---|---:|---:|---:|
| 77 | Authored | 569 | 42.36 ms | 39 |
| 77 | Generated chords | 593 | 38.18 ms | 42 |
| 124 | Generated chords | 613 | 36.69 ms | 42 |

Zero late, missed or duplicate callbacks and zero late refills. All 67 unit tests and eight Chrome scenarios passed, including held chords across harmony changes, explicit variation, restart and restoring the reference. These trials cover scheduling and controls. They do not assess musical quality.

## Voicing comparison verification

For each treatment, 100 seeds × 256 bars × two percussion methods × three cycle configurations produced 151,722 stabs. The comparison found identical non-chord Events, chord attack positions, durations, velocities, revisions and Event counts. The Sevenths regression fixture also matched the original Events and decisions for seeds 77 and 124.

| Treatment | Mean movement per upper voice (semitones) | Largest movement | Fallbacks |
|---|---:|---:|---:|
| Sevenths | 1.46 | 7 | 0 |
| Triads | 0.50 | 2 | 0 |
| Mixed | 0.93 | 9 | 0 |

Mixed enriched 26,622 of 76,800 two-bar spans (34.7%). Of the 55,884 eligible replies, 22,518 used a seventh, 4,104 used an added ninth and 29,262 remained triadic. The percentage of coloured replies varies by seed because each preference persists across repetitions.

All 77 unit tests and nine Chrome scenarios passed. Three muted playback trials used seed 77 and 32 complete bars each on 29 December 2026.

| Treatment | Expected and confirmed Events | Minimum lead | Maximum active IDs |
|---|---:|---:|---:|
| Triads | 593 | 40.83 ms | 42 |
| Sevenths | 593 | 42.72 ms | 42 |
| Mixed | 593 | 42.27 ms | 42 |

All runs had zero late, missed or duplicate callbacks and zero late refills. Sampled pre-limiter peaks stayed below 0.51 and output peaks below 0.13. See the listening decision above.

## Verification after removing ninths

All 77 unit tests passed, including the chord membership check across all treatments and a regression fixture for the earlier timing, dynamics, bass, percussion and Phrase decisions. Typecheck, build and the two affected Chrome scenarios passed. The 32-bar Chrome trials above predate the pitch adjustment.
