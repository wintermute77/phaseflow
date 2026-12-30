# 0006 — Arrange the generated groove on the shared timeline

**Status** — Accepted for M3a on 30 December 2026. See the [listening sign-off](../experiments/m3a-arrangement-study.md#listening-sign-off).

## Context

M2 generates complete local Patterns as soon as a preparation window touches them. The scheduler initially registers two bars, then adds one per refill. A temporary absence should let a Part return on its existing phase, including any changes made during the absence.

## Decision

Keep the [study](../experiments/m3a-arrangement-study.md) as a validated headless plan with explicit Section intent and ten gain moves. All positions use existing musical ticks. The plan covers 64 bars and holds its final Sustain state indefinitely. No arrangement randomness or additional clock is needed. Replay includes the study version alongside the M2 configuration, seed and ordered inputs at their effective ticks.

Project generated occurrences through participation at each attack. Missing attacks during an absence are intentional. Scheduling and completed-bar accounting use the same projection and session-local Part Instance IDs. User mute and solo still gate the signal without affecting expected Events. Each Part retains one instance and its resources through every absence. The rack keeps its underlying Pattern visible and labels absences.

The scheduler reports the exclusive end of committed Events separately from the end of whole blocks prepared by Composition. The planned study can extend beyond both. A gain move commits in full when its start enters the scheduling window, including its endpoint even when that extends beyond the Event boundary. Register it once, independently of note attacks. The transport supplies the precise callback time to the renderer. Stop on a missed or late gain instruction to avoid silently diverging from the plan. Cancel future callbacks and dispose scheduled automation on shutdown.

A dedicated linear gain stage precedes the user trim and delay send. It controls input to the delay while earlier echoes decay. Audition gates, bass ducking and master volume keep their own automation. Gain readouts describe the plan and exclude live mix controls.

## Alternatives and trade-offs

Pausing generators would change random decisions and shift local phase. Reusing mute would truncate echoes and give the user and arrangement competing control. Registering the entire study up front would complicate later revision. The projection instead retains silent generator and instance costs and a fixed, bounded set of instructions.

M3b will address autonomous planning, forced changes and revision conflicts. M3c will extend automation. M3d will test overlapping instances, replacement and permanent retirement before choosing resource reuse rules.
