# 0005 — Realise persistent ideas against an absolute harmonic timeline

**Status** — Accepted for M2 on 30 December 2026. The [integrated passage](../experiments/m2c-harmonic-colour.md#m2c3-integrated-acceptance) used Mixed voicing and Independent with Warm pluck and Strict timing.

## Context

The approved groove has persistent bass and percussion ideas. A changing chord underneath a held Part should preserve its musical idea. Rewriting the generator's source pitches on every chord would accumulate drift and make the original hook difficult to recover.

## Decision

Keep the M2b.1 authored reference. In generated harmony mode, resolve a single eight-bar A minor progression by absolute tick. The two-bar spans currently align with preparation blocks. The progression and bass mapping are versioned as `harmony-v1`. Changes to harmonic span lengths must revisit block display and note-boundary validation.

Generate a four-bar chord idea from the independent `chords-v1` stream. It retains rhythm, articulation and colour preferences. Compare revisions in a common reference harmony. At each chord cycle, choose voicings against the actual progression and preceding upper voices. Optional Phrase space can suppress a secondary reply. A held or explicitly varied chord idea takes precedence.

Apply bass mapping after the existing Phrase edits. Keep the source revision and random state intact. A held bass or chord idea follows the harmony. A chord change alone creates no new Pattern revision. The rack and scheduler use identical realised material.

Replay requires the harmonic material setting and algorithm versions alongside the [existing inputs](0004-seeded-pattern-evolution.md). Previous audition links default to authored harmony. Mix settings do not consume composition randomness.

## Voicing comparison

The progression describes harmonic spans and the bass vocabulary. A chord idea supplies attack times, lengths and colour preferences. The `voicing-v2` policy selects the three upper pitches. Include the treatment and policy version in replay inputs.

Sevenths uses three notes from each seventh chord. Triads requires a complete root, third and fifth. Mixed makes the same opening statement, then allows a final reply with a seventh in place of the fifth. After listening, replace ninths with sevenths across generated treatments. Keep the original `voicing-v1` random stream identifier to preserve the positions of coloured replies. Derive persistent Mixed preferences for each progression position from a separate stream. Refresh them on voicing mutations and restore the initial set on recall. Hold retains them. Suppress optional stabs before testing reply eligibility.

Using the same bass mapping across treatments isolates the upper voices but allows a seventh to sound in the bass during a triadic stab. Keep rhythmic generation and drift comparisons in the original reference harmony. The [listening comparison](../experiments/m2c-harmonic-colour.md) established Mixed as the preferred treatment.

## M2c.2 — Melodic responses

Use a separate `arpeggio-v1` stream in full mode. The eight-bar idea holds relative direction, timing and preferred harmonic spans. Composition realises only the current two-bar slice after chord generation. Precomputing eight bars of notes would make the melody depend on chord attacks that can still change. The reference Pattern used for revision comparisons does not schedule notes.

A reply uses triad tones. A single interior seventh is permitted only if the actual preceding stab contains it. No ninths are generated. Keep the first echo clear of strong endings. Shorten or omit a figure if necessary and carry the last sounded pitch and start tick across seams. Hold freezes the idea while respecting all placement rules. After 16 bars without a reply, the next eligible automatic mutation favours a longer available gap or a shorter opening interval. This heuristic remains specific to the Response comparison.

The shared Instrument definition creates independent audio instances under [ADR 0003](0003-instrument-rack.md). Each wet return passes through its own gate. Enabling the extra Part must leave the existing score, random streams and shared channel settings intact.

## M2c.2 — Independent motif experiment

Compare two behaviours on one Part. Record `arp` (response or independent) and `voice` (chord or pluck) alongside the seed, configuration, generator versions and ordered commands with effective ticks. Existing links use Response and Chord. A voice change only affects rendering.

The `independent-arpeggio-v1` stream generates a two-bar rhythm and relative positions in a sorted triad spanning one octave. Realise those positions from the shared harmony without consulting stabs or voicing. Limiting this treatment to triads preserves clear harmony even in a gap between stabs. The opening pair survives mutations. Measure drift in reference harmony before temporary thinning or Phrase clearance. A separate seeded stream controls thinning. Hold suppresses ordinary thinning and automatic mutation. Strong endings still reserve the final beat for the rest of the groove, including clearance for the first echo.

Ben heard the original response as an embellishment. The [four-way comparison](../experiments/m2c-harmonic-colour.md#m2c2-listening-comparison) tests whether rhythm, timbre or both give a motif its own identity without distracting from work. Melodic response and melodic motif remain possible future Roles. Simultaneous use, automatic selection and participation changes remain open.

### Independent rhythm comparison

Record `arpRhythm` and the `arp-rhythm-v1` realisation policy for Independent. Current preserves the original timing. Strict advances each off-grid onset to the next eighth note. Weighted starts from Strict and occasionally moves the closing pair to a sixteenth pickup and its quarter-note landing. The opportunity uses a separate seed keyed by absolute two-bar cycle. Hold, thinning, strong endings and the cycle following a pickup suppress it. Response ignores the policy.

Use the selected grid for source and revision comparisons. Exclude temporary pickups from drift. Rounding can map two different ideas to the same audible rhythm, so a revision can have zero changed steps. Keeping the original mutation sequence lets the [listening comparison](../experiments/m2c-harmonic-colour.md#m2c2-rhythm-comparison) isolate timing.

## Alternatives and trade-offs

Transposing every note together would move the entire bass register and discard common tones. Allowing independent Parts to choose their harmony would require additional reconciliation. A small shared vocabulary and a fixed progression support a controlled comparison now. Progression selection, tonal transitions and long-range development remain open.

The chord Part keeps its [dedicated voice and delay](0003-instrument-rack.md). No live audio resources belong to the harmonic context.
