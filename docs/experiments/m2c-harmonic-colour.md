# M2c — Harmonic colour and integration

## M2c.1 listening sign-off

Ben selected **Mixed** on 29 December 2026. The harmony was easier to recognise, and the occasional sevenths added colour. Ninths felt jarring in this groove. The revised generator replaces those ninths with sevenths. Use `?seed=124&harmony=chords&voicing=mixed` to audition the revised passage. M2c.2 will add the sparse echoed arpeggio.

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
