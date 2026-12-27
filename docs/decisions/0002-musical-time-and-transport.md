# 0002 — Musical time and percussion playback

**Status** — Adopted for M1a. Scheduling strategy remains provisional.

## Context

The same fixed percussion needs to exercise recurring playback and the continual arrival of new events. Background tabs and build workloads can delay callbacks even when the audio graph itself is running.

## Decision

Use integer positions at 96 ticks per quarter with explicit pattern lengths, half-open ranges and zero as the first downbeat. The headless selector expands 4/4 material into stable occurrences. The adapter maps ticks to the actual Tone.js PPQ (192 in the tested version) and supplies each callback's precise audio time to the renderer.

Use one transport, fixed tempo per run, Tone's default 100 ms lookahead and a 50 ms additional start margin. Read the transport at the immediate context time for display. Use the same clock to assess completed bars and measure callback lead. The controller invalidates cancelled starts. Each run owns its registrations, percussion voices and output gate. Stop fades the gate and disposes those resources while preserving the shared context.

## Alternatives and consequences

Using Tone notation throughout would couple musical tests to an audio library. A sixteenth-step counter alone would limit later subdivisions. A separate JS timer would compete with transport time. Integer ticks suit the current grid but require exact conversion when introducing other subdivisions.

Recurring playback is simpler for a fixed phrase. Feeding one bar at a time makes replenishment observable, at the cost of more registrations. Compare both with the [M1a experiment](../experiments/m1a-playback-reliability.md). Its results cover this machine, browser and material. Reassess under the M1b rack and M1c soak before choosing longer-term scheduling or changing lookahead. Arrangement commitment remains an M3 question.
