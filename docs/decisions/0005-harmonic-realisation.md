# 0005 — Realise persistent ideas against an absolute harmonic timeline

**Status** — M2c.1 implemented. Mixed approved for the next listening stage.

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

## Alternatives and trade-offs

Transposing every note together would move the entire bass register and discard common tones. Allowing independent Parts to choose their harmony would require additional reconciliation. A small shared vocabulary and a fixed progression support a controlled comparison now. Progression selection, tonal transitions and long-range development remain open.

The chord Part keeps its [dedicated voice and delay](0003-instrument-rack.md). The next listening stage will test a second pitched Part with its own path. No live audio resources belong to the harmonic context.
