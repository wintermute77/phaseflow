# Phaseflow — product vision and design principles

**Version:** 0.1 · 27 December 2026  
**Status:** Initial design; living document

Related: [Musical domain model and engine responsibilities](musical-model.md).

## 1. Product vision

Phaseflow is an endless, procedurally generated electronic music experience for coding, deep work and other sustained periods of concentration.

It should feel like a never-ending DJ set: a coherent groove that gradually develops, introduces new musical elements, retires old ones and moves between musical identities without noticeable track boundaries or interruptions.

A listener should be able to work for two hours, suddenly become conscious of the music, and realise it has moved somewhere entirely different from where it started without ever noticing the transition.

Phaseflow is a listening product, not a composition tool. Its purpose is to provide engaging music that does not continually demand the listener's attention.

## 2. Musical philosophy

### Familiarity, evolution and novelty

- **Short-term predictability:** a stable beat, recurring patterns and recognisable musical ideas create a comfortable environment for concentration.
- **Medium-term evolution:** patterns, timbres and arrangement develop over successive phrases. Familiar ideas become subtly different rather than being continually discarded.
- **Long-term novelty:** the musical identity changes substantially over the course of a session, avoiding obvious short loops or mechanical repetition.

Keeping a strong groove unchanged for several phrases can be a deliberate musical decision. Evaluate three aspects of variation separately:

- **Frequency** — how often the listener perceives a change.
- **Magnitude** — how much changes at each opportunity.
- **Long-term drift** — how far the musical identity moves from its starting point over a session.

Frequent small embellishments can preserve the same identity, while a few gradual replacements can lead somewhere very different. Both sustained stability and substantial travel should be possible. These distinctions guide listening experiments and need not become three controls.

### The Ship of Theseus principle

Phaseflow should gradually morph one musical identity into another at the instrument and part level. Individual musical elements may survive, evolve, disappear or be replaced on independent timelines. Eventually all of the original elements may have changed, yet the music should still feel like one continuous piece.

A scene represents a musical identity to arrange towards, rather than a complete track to play from beginning to end. Scene changes should not impose audible track boundaries.

Prefer evolution over wholesale replacement; stagger changes and retain rhythmic or harmonic anchors where musically appropriate.

### Musical intent, not randomness

Generative decisions should reflect the conventions and relationships of electronic dance music: rhythmic and harmonic coherence, phrase-aware changes, controlled repetition, tension and release, smooth transitions and purposeful arrangement.

Randomness is a source of variety, not a substitute for musical judgement. Decisions should be constrained by the existing musical context and the desired direction of the set.

### Focus first

Phaseflow need not emulate the dramatic energy curves of a club set. Builds, fills, breakdowns and releases provide interest, but their intensity and frequency should serve sustained concentration. Avoid gratuitous interruptions, abrupt energy changes, intrusive lead parts and highly conspicuous transitions.

The intended experience is immersive, not necessarily ambient or low-energy: a driving groove can be just as suitable for focus as a mellow one.

## 3. Listener experience

The listener should be able to start an indefinite session, set a comfortable volume, choose broad musical preferences and then largely ignore the application.

Controls should describe musical outcomes rather than expose the underlying synthesis and composition machinery. Tempo is a concrete parameter. Other possible dimensions include hardness, darkness, warmth, complexity, melodic prominence, energy and degree of variation.

The exact controls and their mappings are **proposed**, not final. Warmth and darkness need not be opposites; intensity need not imply a higher tempo. The dimensions should be tested musically before being fixed in the product UI.

Musical character changes should generally be reflected through appropriate musical transitions rather than immediate random regeneration. Responsive playback and volume controls are separate from longer-term arrangement decisions.

## 4. Initial scope

**Agreed direction**

- Original, continuously generated instrumental electronic music for desktop/laptop listening.
- Initially 4/4 dance music, broadly in the techno, trance and house family; prioritise one convincing sonic identity before expanding genre coverage.
- Procedural, real-time composition, arrangement, synthesis and mixing.
- Generative rhythms, basslines, harmony, melodic elements and evolving textures.
- Phrase-aware musical progression with fills, breakdowns, builds and seamless part-level transitions.
- Browser-based client-side application. No backend is required for the initial product.
- A developer playground to inspect, control and audition the engine before building a polished listener interface.

**Non-goals for the initial phase**

- A DAW, manual composition/sequencing environment or conventional two-deck DJ application.
- Prompt-to-audio AI generation, track retrieval or a playlist of pre-rendered songs.
- Faithful imitation of specific existing songs or artist recordings.
- Supporting every genre, arbitrary time signatures, or every musical feature from the outset.
- Accounts, cloud synchronisation, server-side audio generation or native desktop/mobile packaging.
- Automated build/deploy infrastructure before there is a practical reason to introduce it.

## 5. Architectural design principles

The following principles have been agreed as the basis for subsequent architecture and implementation.

1. **Headless engine first.** Compositional logic must be independent of React, the DOM and the listener interface.
2. **Separate composition from rendering.** The initial renderer will use Tone.js. Higher-level musical engines must not depend directly on its instruments, transport or audio implementation.
3. **Musical time is first-class.** Express decisions, patterns and arrangements in musical positions and durations; convert to audio-clock scheduling at the appropriate boundary.
4. **Deterministic composition.** The same algorithm version, seed, effective configuration and ordered inputs at the same effective musical positions should reproduce musical decisions. Audio samples may differ across devices or browsers.
5. **Continuous evolution, not discrete tracks.** Scenes are navigational anchors for the set director. Individual parts need not share scene boundaries.
6. **Explicit responsibilities and state ownership.** Musical direction, arrangement, harmony, pattern generation, transport and audio rendering are distinct concerns. Avoid multiple engines independently mutating the same state.
7. **Observability from day one.** Expose musical state, planning decisions and their reasons so that generation is understandable, testable and reproducible.
8. **Musical quality over feature breadth.** A narrow engine that sounds good is more valuable than a broad engine that sounds amateurish.
9. **Automated tests and human listening are complementary.** Tests verify structural correctness, deterministic decisions and constraints. Musical quality ultimately requires listening.
10. **Incremental implementation.** Prove a good-sounding groove, then composition, arrangement and continuous set evolution. Do not build an elaborate architecture ahead of musical evidence.

## 6. Technical direction

**Agreed**

- TypeScript, strict mode; custom compositional engines.
- Node.js 24 LTS via nvm, pnpm and Vitest from M0. Introduce Playwright for browser playback tests in M1a.
- Web-first; React and Vite for the application and developer playground.
- Tone.js as the initial candidate for rendering, synthesis, effects and audio-clock scheduling.
- Strudel as inspiration for pattern techniques, not a foundational dependency.
- Local static builds, deployed to the owner's Cloudflare account using Workers Static Assets (Wrangler). No Netlify or initial GitHub Actions/CI requirement.
- A single Git repository initially: `wintermute77/phaseflow`.

**Proposed / to validate**

- Tonal for musical theory utilities if it simplifies the work.
- Hybrid sound generation: appropriately licensed one-shot drum samples plus real-time synthesis for pitched material and textures. Sample assets and their licences must be recorded before distribution.
- A renderer abstraction sufficient to support later MIDI output or alternative audio backends without designing speculative implementations now.
- A robust long-running playback strategy, tested during background tab usage and CPU-intensive coding tasks. Browser scheduling and resource lifecycle are early technical risks.

Keep detailed decisions, versions and implementation contracts in future architecture documents or ADRs. Do not interpret this technical direction as a mandate to implement all possible components immediately.

## 7. Development and acceptance

Development should proceed in increments, with a developer playground supporting musical audition and inspection:

| Milestone | Musical or technical acceptance target |
|---|---|
| M0 — Foundation | Silent playground, repeatable local build and locally checked static deployment configuration. |
| M1 — Audio foundation | A genuinely good-sounding, manually programmed 16-bar groove. |
| M2 — Generative composition | Five minutes of coherent generated material with controlled evolution. |
| M3 — Autonomous arrangement | A convincing arranged passage with meaningful phrasing and transitions. |
| M4 — Continuous set | A one-hour listening test with seamless movement between musical identities, optionally within one tonal centre. |
| M5 — Musical character | Distinct, recognisable sonic experiences from high-level configuration. |
| M6 — Product | A reliable, unobtrusive application the listener chooses to use regularly. |

The milestones are agreed in principle; the durations are listening-test targets, not hard-coded musical lengths or delivery estimates.

The final measure of success is not how many unique tracks Phaseflow can generate, but whether its music stays enjoyable, coherent and non-distracting over extended coding sessions.

## 8. Document conventions

- **Agreed:** a settled design direction.
- **Proposed:** a preferred approach still open to review.
- **Experimental:** a hypothesis to test by building and listening.
- **Open:** a deliberate unresolved question.

This document records design intent. See the [architecture](architecture.md) for technical boundaries and the [roadmap](roadmap.md) for milestone evidence. Keep both aligned with actual behaviour as implementation progresses.
