# 0004 — Seeded Pattern evolution and playback

**Status** — Implemented through M2b.1. Phrase tuning is experimental. Bass-v1 is the accepted baseline for comparison with additional evolving Parts.

## Context

Deep Groove repeats a fixed Phrase. The generated bass must evolve during playback, remain inspectable while muted and reproduce the same decisions across different scheduling window subdivisions.

## Decision

Use the headless `bass-v1` algorithm. Its initial conditions are an unsigned 32-bit seed and the versioned A minor vocabulary, timing, weights and constraints in the source. Derive stream state by XORing the seed with the FNV-1a offset and folding the stable Part ID’s UTF-16 code units with the 32-bit FNV prime. Mulberry32 supplies the next unsigned word. Each transition creates a local generator from the previous state and returns the new state. Future Parts and coordination decisions should use separate stable stream IDs.

Retain the original Pattern, the current revision and a return Pattern during a temporary fill. The bass cycle begins at tick zero and lasts two bars for this experiment. Absolute ticks place the other Parts independently. M2a used the 16-bar Phrase as a display reference. Generated material uses successive windows with a two-bar initial horizon and one-bar refills. Materialise a complete bass cycle on first use. Its remaining notes become immutable even when only the first bar is scheduled.

The scheduler consumes the prepared Events. Diagnostics read those same Events before releasing completed cycles. The rack projects the sounding Pattern and labels prepared changes separately. Observing the session and adjusting the mix consume no composition randomness.

Hold, Release and Vary are ordered inputs effective at the first unprepared cycle start. Hold preserves the current revision, including a fill if one is sounding. Release allows the fill to resolve. Vary explicitly mutates the underlying idea and honours the resulting hold state. Restart begins from initial conditions and clears commands. The last 100 decisions are bounded diagnostics. Reproduction across a longer history requires the complete ordered inputs at their effective ticks. Finite test fixtures cover replay in M2a.

## M2b.1 — Temporary Phrase gestures

Keep the accepted `bass-v1` and `drums-v1` streams. Generate four opportunities from a separate `phrasing-v1` stream keyed by seed and absolute Phrase index. Remember the previous ending to avoid consecutive identical strong gestures. Replay from the start with the same versions, seed, effective percussion method, cycle lengths, fills, phrasing and ordered commands at their effective ticks. Subtle bypasses Phrase generation.

Composition realises each opportunity once when its two-bar block is prepared. Every four-bar opportunity aligns with the end of each current generated Part cycle. Revisit this assumption before adding other generated lengths. The rack and scheduler use the same temporary Patterns. Feeding them back into the generators would confound the comparison of strengths and accumulate drift. Resolution discards the temporary material while preserving each Part's local phase.

Hold retains the underlying revision, including a local generator fill. It suppresses further Phrase edits and leaves the expiry of prepared Phrase gestures intact. Vary takes precedence for its full Part cycle. A failed validation leaves that Part's underlying Pattern in place. Diagnostics share the last 100 decisions across Parts and Phrases. Persistent capture remains deferred.

## Alternatives and consequences

Re-registering a recurring Phrase on every edit risks duplicated or stale callbacks. Regenerating in the UI would add a competing owner of random state. Whole-cycle materialisation keeps a single owner and can delay a command beyond the immediately following downbeat. Show its effective bar explicitly. M2b exercises independent generated cycle lengths, with conventional binary lengths as musical defaults. M3 owns revisable arrangement plans and commitment.
