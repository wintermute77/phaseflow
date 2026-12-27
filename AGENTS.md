# Phaseflow — coding agent instructions

## Project context

Phaseflow is an original, endless, procedurally generated electronic music player for focus and coding. The desired experience is gradual musical evolution at the part/instrument level, without audible track boundaries.

## Project documentation

Consult the relevant project documentation before making
decisions or implementing changes. Read selectively according
to the scope of the task; do not load every document by default.

| Document | Consult when |
|---|---|
| docs/vision.md | Product direction, scope or listener experience |
| docs/musical-model.md | Musical concepts or engine responsibilities |
| docs/architecture.md | Architecture, integration or technical design |
| docs/roadmap.md | Milestone planning and acceptance criteria |
| docs/decisions/ | Previous architectural decisions |
| README.md | Development, build and deployment workflows |

For cross-cutting architectural reviews, consult all applicable
documents.

Inspect the existing code and Git state first. The implementation is the source of truth for actual behaviour; documentation expresses intent and must remain aligned. Agreed decisions are constraints. Clearly distinguish proposals, experiments and open issues from settled requirements. If a material conflict or ambiguity affects the proposed implementation, raise it rather than silently choosing a new product direction.

## Scope and workflow

- Work on the requested milestone or task. Do not implement the entire architecture pre-emptively.
- Prefer small, complete, testable increments. Prioritise a convincing musical result over generic extensibility.
- For substantial changes, describe the approach and relevant trade-offs before implementation.
- Read and respect any more specific repository instructions. Preserve existing work and unrelated user changes.
- Avoid unnecessary dependencies, broad refactors, placeholder engines and abstract frameworks.
- Do not create a backend, CI pipeline, cloud resource, paid service or native application without an explicit decision.
- Do not commit, push, publish or deploy unless the user has requested it. Never force-push or overwrite unrelated user work.
- Use local development and builds. Cloudflare deploys are explicit, owner-authorised actions.

## Architecture rules

- TypeScript in strict mode; React/Vite for the UI; Tone.js is the initial rendering/scheduling implementation.
- Keep compositional logic headless and independently testable. It must not import React, Tone.js or depend on browser globals.
- Preserve a narrow renderer and transport boundary. Tone.js-specific scheduling notation and live audio nodes belong to the adapters.
- Use a shared musical timeline with explicit positions and durations. UI updates and ordinary JS timers are not musical clocks.
- Maintain explicit ownership of musical state. Do not introduce multiple competing decision-makers or duplicate transport clocks.
- Use the domain terms Event, Pattern, Instrument, Role, Part, Part Instance, Phrase, Section, Scene and Set consistently. Layer is informal musical vocabulary, not a separate formal entity.
- A Scene is a target musical identity; a Section is arrangement intent. Parts may outlive either and have independent participation lifecycles.
- Once generation is introduced, use explicit seeded randomness. Reproduce decisions from the same algorithm version, seed, effective configuration and ordered inputs with their effective musical positions. Keep optional replay capture separate from bounded diagnostics.
- Preserve a distinction between planned and committed playback once rolling planning is introduced.
- The audio renderer owns physical resources; React observes state and issues engine commands rather than scheduling notes or directly mutating audio nodes.

## Audio and musical quality

- Original musical content only. Use original synthesis or appropriately licensed, traceable audio assets; document redistribution terms and attribution. Do not use undocumented samples or recreate protected tracks.
- Schedule events against the audio clock using appropriate Tone.js/Web Audio mechanisms. Use the provided precise scheduling time within callbacks.
- Ensure audio starts from a user gesture; handle asynchronous readiness, failure, cancellation and repeated start/stop safely.
- Dispose/cancel audio nodes, scheduling registrations and automation when appropriate; avoid duplicate playback through React remounts or hot reload.
- Use sensible gain staging, conservative default volume and smooth changes. Avoid clipping, stuck notes, clicks and competing low-frequency foundations.
- Preserve strong patterns deliberately. Consider how often changes occur, how large they are and how far the musical identity drifts over time separately.
- Human listening is the ultimate test for groove, mixing and transitions. Do not claim subjective acceptance on the basis of unit tests.

## Code and testing practices

- Follow existing project conventions; prefer clear domain names, small functions, explicit types and straightforward state transitions.
- Avoid implicit any, unnecessary type assertions, hidden mutable globals and gratuitous abstractions.
- Use the repository's package manager and lockfile. Verify the installed tool/library version and relevant documentation before relying on version-sensitive APIs.
- Add focused unit tests for musical time, phrase/pattern boundaries, generation invariants and deterministic decisions as relevant.
- Test controller/adapter lifecycle and browser integration where appropriate; keep headless domain tests independent of audio hardware.
- Run the applicable local typecheck, tests and build after changes. Do not report tests as passed unless actually run and successful.
- Report manual audio/browser checks separately from automated checks. If unable to listen or assess the user's hardware, say so and supply concise audition steps.
- Bound event logs, planned event buffers and retained history. Assess background-tab and CPU-load behaviour before calling playback reliable.

## Documentation and decisions

Keep README setup commands accurate. Keep design documents concise and useful rather than duplicating source code. Record a consequential architectural choice with a short ADR in docs/decisions/ (context, alternatives, choice, trade-offs and status). For provisional choices, record what experiment would validate them.

At the end of a task, report changes, commands/tests actually run, known issues or assumptions, and any user-side listening/deployment steps still required. Do not mark roadmap acceptance criteria complete without the relevant evidence and, where required, Ben's approval.
