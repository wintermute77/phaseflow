# 0003 — Independent Part routing in the M1b rack

**Status** — Adopted for fixed playback. The [accepted mix](../experiments/m1b-groove.md#listening-sign-off) is specific to Deep Groove.

## Context

Auditioning a Part should leave every other Part on its existing timeline. An Instrument describes a sound and may eventually be used by several independent Part Instances.

## Decision

Create one runtime instance per Part per session, keyed by Part ID while participation is one-to-one. Each owns its voices, filtering, trim and audition gate. The chord echo returns through its own Part gate. The shared sum feeds peak protection, master volume and the session output gate. Stop fades that gate and disposes the rack.

Continue scheduling muted Parts. Apply live mix changes with separate gain ramps. The scheduled kick callback drives a dedicated bass gain envelope when the kick is audible and ducking is enabled. Bypassing ducking cancels pending dips and restores unity smoothly. These controls belong to the development playground.

Use a single fixed preset for rendering, inspection and expected-event accounting. Short Patterns with authored variations expand once into Phrase-length content. A Phrase boundary changes no audio resources. Recurring scheduling uses the preset length. Successive windows retain the horizon from [ADR 0002](0002-musical-time-and-transport.md).

## Alternatives and consequences

A voice or effects return shared by Instrument would couple otherwise independent controls. Suppressing muted callbacks would complicate integrity checks and make unmuting sustained notes inconsistent. Running silent voices costs CPU. Measure sustained resource use in M1c.

A dedicated delay per applicable Part is inexpensive for this rack. Revisit effects sharing, voice allocation and instance identity when Parts overlap in M3. Tune ducking, filtering, envelopes, delay and balance by ear for each new sound palette.
