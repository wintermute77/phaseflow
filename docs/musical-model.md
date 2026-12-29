# Phaseflow — musical domain model and engine responsibilities

**Version:** 0.1 · 27 December 2026  
**Status:** Initial design; living document

Related: [Product vision and design principles](vision.md).

## 1. Purpose and design status

Define a shared vocabulary for describing Phaseflow's music, its persistent musical ideas, its changing arrangement and the responsibilities of its engines.

This is a conceptual model, not a TypeScript interface specification, database schema or implementation contract. Examples are illustrative. Names and relationships discussed and accepted so far are retained; timings, algorithms and lifecycle details remain proposals unless explicitly marked otherwise.

The key distinction is between three overlapping dimensions:

- **Structure:** where we are in musical time and the arrangement.
- **Content:** what musical ideas and sounds exist and are playing.
- **Identity:** what character and direction those ideas collectively express.

No single hierarchy of tracks, scenes or sections should force every musical element to start, end or change together.

## 2. Musical time and structure

| Term | Working definition |
|---|---|
| Step | A subdivision used to express a rhythmic position, e.g. a sixteenth note. Grid resolution may vary. |
| Beat | The fundamental metrical pulse; a quarter note in the initial 4/4 scope. |
| Bar | A metrical unit containing four beats in 4/4. |
| Phrase | A structural period over which musical ideas establish, repeat or develop, often 4, 8 or 16 bars in this genre. |
| Section | A period with a particular arrangement purpose: establishing a groove, developing it, building tension, breaking down, releasing or transitioning. A section may span multiple phrases. |
| Set | The indefinite continuous listening experience: the succession and interaction of musical identities and arrangements. |

**Agreed:** musical time is a first-class concept. A common musical timeline allows parts to remain rhythmically aligned while playing patterns of different lengths. The transport is the timing authority; compositional engines use musical positions and durations, not independent clocks.

Steps subdivide beats and beats form bars. Phrases and sections provide structural opportunities for change. A phrase is not a pattern; a phrase is a span of musical time, whereas a pattern is content that can repeat within or across that span.

**M2b.1 experiment.** Local variation changes an individual Pattern. Phrase development gives several Parts a shared opportunity to answer, reinforce an ending or create space before resuming their own cycles. Intentional persistence can carry through an entire Phrase. A simultaneous fill can be appropriate. Arrangement in M3 will direct development across Phrases through Section intent and Part participation. The current four-bar opportunities and 16-bar reference are listening parameters.

**Proposed:** use phrase/bar boundaries where appropriate for changes, with exceptions for fills, continuous automation and other intentional within-phrase events. Phrase lengths, grid resolution, microtiming, swing and position representation are open implementation details.

## 3. Musical content

### Event

An atomic musical instruction, such as a pitched note with timing and duration, a percussion hit, or a parameter change. Events express musical intent, not calls to Tone.js or another rendering library.

Patterns may contain note events and other pattern-level event types. Arrangement automation and lifecycle decisions need not be encoded into note patterns.

### Pattern

A repeatable sequence of musical events, expressed relative to its own musical time. It embodies a musical idea such as a two-bar bass rhythm or an arpeggio.

A pattern is independent of the instrument that renders it. It may be generated, retained, reused, transformed or mutated. Reuse still depends on musical fit, including register, articulation, polyphony and retrigger behaviour. Start with checks for actual instrument combinations in M1b and M2.

**Proposed:** track enough identity or lineage to distinguish controlled mutations of an existing idea from a new unrelated idea. The precise representation (event list, procedural representation, versions or another model) remains open.

### Instrument

A configured sound-producing entity. Examples include a kick sample and its playback configuration, a monophonic subtractive bass synth or a polyphonic pad synth.

The compositional domain refers to instrument definitions and musical configuration, not live Web Audio nodes. The audio renderer owns the actual sound-generating resources.

An instrument can change without replacing a pattern, and a pattern can change without replacing its instrument.

### Musical role

The musical function of an element within the arrangement, such as:

- Rhythmic anchor (kick or another timekeeping element).
- Backbeat, subdivision or additional percussion.
- Bass / low-frequency foundation.
- Harmonic bed.
- Melodic motif or arpeggio.
- Atmospheric texture and transition effects.

These are example roles, not an exhaustive fixed taxonomy. A role is independent of its instrumentation: a sustained pad or filtered chord pattern may both provide a harmonic bed.

**Agreed direction:** distinguish roles from instruments so the director and arrangement engine can reason about musical function, not specific synthesiser types. The detailed role taxonomy, occupancy constraints and possible multiple roles remain open.

### Part

A musical idea combining a pattern (or related collection of patterns), instrument definition and musical role.

For example, a syncopated bass pattern rendered by a configured saw-based synth fulfils the bass role. This definition describes *what* to play; it does not specify that the idea is audible at any particular moment.

## 4. Runtime participation: Part Instance

**Agreed terminology:** use **Part Instance**, rather than *Layer*, for an individual part's runtime participation in the arrangement. Layering remains useful ordinary musical terminology but is not an additional formal domain entity.

A part instance refers to a part and carries the context required to manage its participation in the playing music. It may have its own identity, musical start position, lifecycle, arrangement-driven automation, current or intended prominence and planned retirement.

This distinction allows two arpeggio parts (or two instances, if needed) to overlap during a transition and be controlled independently. It also allows a bass part to disappear during a breakdown and return without losing its musical identity.

Two instances sharing an instrument definition may need independent fades, mutes and releases. Sharing a definition does not require sharing those controls. M1 can use one active instance and one dedicated signal path per Part. M3 should test overlapping participation before settling voice and routing reuse.

The part describes *what* we are playing; the part instance describes *how it currently participates*.

```mermaid
flowchart LR
    Pattern["Pattern: musical events"] --> Part["Part: musical idea"]
    Instrument["Instrument definition"] --> Part
    Role["Musical role"] --> Part
    Part --> A["Part Instance A"]
    Part --> B["Part Instance B"]
    Arrangement["Arrangement decisions"] --> A
    Arrangement --> B
    A --> Renderer["Audio renderer"]
    B --> Renderer
```

The diagram describes conceptual relationships, not required classes or cardinalities for the first implementation.

### Lifecycle and automation (proposed)

A part instance might be planned, introduced, sustained, reduced or temporarily muted, reintroduced, retired and eventually disposed of. A temporary absence is distinct from permanent retirement of a musical idea. Exactly how instances, definitions and suspended participation are retained is an implementation question.

Automation expresses time-dependent changes to parameters. For instance, a part may fade in over a phrase, or the timbre of a sustained synth may vary over several bars. Arrangement-driven gain and timbral modulation should have explicit ownership so changes compose predictably instead of competing for the same parameter.

The renderer resolves desired controls into actual audio parameter values, ramps and resource lifecycles. Retirement must allow for intentional release/reverb tails without leaking resources or leaving stale events.

## 5. Musical identity

### Harmonic context

The prevailing tonal or modal framework: key/tonal centre, scale, chord progression or other constraints on pitched musical material.

The harmony engine owns the authoritative harmonic context. Patterns are generated or adapted with respect to that context. A scene can propose a harmonic destination, but a proposed destination does not silently replace the currently valid context.

In M2c.1 a held pitched idea retains its rhythm and pitch relationships or voicing preferences. Its realised pitches follow the current chord. An underlying mutation, a temporary Phrase gesture and a change of harmony are separate reasons for the sounding Events to change.

**M3 listening question.** Does a sparse arrangement benefit from self-contained chord voicings? Compare with passages where sustained harmony or an active bass supplies missing tones. Defer any automatic adjustment of voicing complexity until Part participation varies.

Compatibility must account for what is actually sounding, including overlapping parts and sustained tails, not just nominal key labels. The choice of harmonic representation, validation and modulation algorithms remains open.

### Scene

**Agreed direction:** a scene is a coherent target musical identity, not a fixed chunk of arrangement or a precomposed track.

It may describe a harmonic destination, characteristic rhythm, energy target, musical character, candidate or inherited parts, instrumentation and preferred roles. It can propose which aspects of the current music should persist, evolve or be replaced.

A scene need not specify which parts are currently audible, when a part enters or exits, a fixed duration or a complete timeline. Those are arrangement concerns.

The analogy with Reason's Blocks is useful: a block groups related musical material into a coherent unit. Phaseflow departs from that analogy by allowing parts to outlive the scene that introduced them and by treating the scene as a destination to arrange towards rather than a time-bounded chunk to play.

Scenes give the director navigational anchors and opportunities to introduce new ideas while allowing continuity. The current and target identities may coexist during a transition; the code need not force all playing parts into mutually exclusive scene membership.

**Agreed:** keep the Scene explicit in the conceptual model. A small description of the desired musical properties may suffice in M4. Defer representation, selection, inheritance and criteria for reaching a target until then. Test whether the director can adapt or abandon a repeatedly deferred target without forcing an unsafe transition.

### Section versus scene

A **section** answers: what is the current arrangement doing?

A **scene** answers: what musical identity is the music expressing or moving towards?

Within one scene, the arrangement may progress through groove, development, breakdown, build and release. The identity persists even if many parts become temporarily inaudible.

Conversely, during a single groove-oriented section, the arrangement can gradually steer towards another scene without a formal breakdown or track boundary.

Sections may span a scene transition; scenes may span multiple sections. Neither entity exclusively owns the parts playing within its nominal timeframe.

## 6. Musical change

Distinguish four complementary mechanisms:

| Mechanism | What changes | Example |
|---|---|---|
| Mutation | Content within a recognisable musical idea | Alter a bass note, add a percussion hit, vary an arpeggio order. |
| Modulation | Sonic characteristics while retaining musical content | Open a filter, alter envelope decay or gradually increase saturation. |
| Replacement | The identity of a musical element | Retire one bass idea and introduce another; exchange the kick sound. |
| Arrangement | Presence and prominence of an idea | Introduce hats, withhold bass in a breakdown, fade a pad into the mix. |

A single action may combine mechanisms. Replacing an outgoing part through a crossfade involves replacement and arrangement; modulating a filter during the fade affects timbre.

Patterns and instruments can persist and change independently. A bass sequence could remain recognisable while its sound evolves considerably; a recurring kick may act as a rhythmic anchor long after other parts from its scene have been retired.

**Persistence** is an intentional choice at a decision point. A phrase boundary can pass with the groove intact. When change serves the music, stagger it across elements and retain recognisable anchors. Evaluate the frequency and magnitude of individual changes separately from cumulative drift in identity. A recurring fill can be conspicuous yet leave the identity intact.

## 7. Engine responsibilities and coordination

| Engine | Primary question | Owns / produces |
|---|---|---|
| Set director | Where is the music heading? | Target musical identity, long-term character and energy direction, scene selection or proposals. |
| Arrangement engine | How do we get there? | Section intent, arrangement plan, part-instance lifecycle, entries/exits, fills, transitions and arrangement-driven automation intentions. |
| Harmony engine | Which pitched material works together? | Harmonic context, permitted movement, compatibility decisions and constraints for pitched parts. |
| Pattern engine | What notes and rhythms should play? | Pattern generation and transformation, variations and musical event content conditioned by role, harmony and character. |
| Transport / scheduler | When must it happen? | Shared musical position and mapping from musical time to reliable scheduled playback. |
| Audio engine | How does it sound? | Instrument resources, synthesis/sample playback, mixing, effects, parameter automation execution and audio resource disposal. |

These responsibilities are agreed as the high-level separation of concerns. They are not yet settled module APIs or requirements that each component runs asynchronously or on a separate thread.

```mermaid
flowchart TD
    UI["Listener controls / developer playground"] --> D["Set director"]
    D -->|Direction and scene targets| A["Arrangement engine"]
    D -->|Desired harmonic destination| H["Harmony engine"]
    A <-->|Transition constraints and context| H
    A -->|Part and variation requests| P["Pattern engine"]
    H -->|Harmonic constraints| P
    P -->|Musical content| A
    A -->|Planned events and automation| T["Transport and scheduler"]
    T -->|Timed render instructions| R["Audio engine"]
    T -. Musical position .-> A
    R --> O["Audio output"]
    A -. Observed arrangement .-> D
```

The arrows indicate the flow of musical information and intent, not a requirement for direct calls, particular threads or circular module imports.

The director does not compose a complete track; it proposes a musical direction. The arrangement engine realises that direction using the musical material supplied by the pattern engine and the constraints supplied by the harmony engine. The transport provides a common timebase, and the renderer makes it audible.

### State ownership and authority

**Agreed direction:** maintain a single authoritative logical session state with explicit ownership of its constituent concerns. Independently testable engines must not independently make competing decisions about the same state.

**Proposed:** distinguish desired direction, valid harmonic context, generated material, planned arrangement and committed playback. A coordinating mechanism may collect and apply the engines' proposals in a deterministic order at musical decision points.

For example, a new harmonic direction can be proposed by the director, validated or deferred by harmony, and realised by arrangement only when incompatible material can be retired or adapted. Pattern generation then uses the agreed context for its effective musical position.

The audio renderer owns physical runtime resources; those are not a second authority over compositional state. A playback position, renderer error or resource limitation may inform planning, but a renderer should not silently make compositional decisions.

From M2, replay depends on the algorithm version, initial seed, effective configuration and ordered decision-affecting inputs, including when each takes effect on the musical timeline. A request made during bar 7 and applied at bar 9 must retain the bar 9 boundary. Preserve order for inputs at the same position. Include external outcomes if they change musical decisions. A bounded diagnostic log may lose earlier inputs. Full replay requires separately retained inputs from the initial state.

The state representation, coordination protocol, snapshot/history strategy, ownership of competing parameter automation and handling of late or invalid plans remain open design questions.

## 8. Planning horizons and musical phrasing

**Proposed:** use a rolling planning horizon. Musical decisions are made sufficiently far ahead to preserve coherence; audio scheduling is committed only as far ahead as required for continuous reliable playback.

| Timescale | Illustrative concern |
|---|---|
| Step / beat / bar | Precisely timed notes and hits, accents, small variations. |
| 4–8 bars | Fills, minor pattern mutations and arrangement opportunities. |
| 8–32 bars | Introductions, retirements, longer automation and section development. |
| 32–64 bars | Builds, breakdowns or substantive transitions where appropriate. |
| 64–128 bars or longer | Broader changes of musical identity. |
| Several minutes and longer | Long-term energy and mood direction. |

These intervals are examples, not fixed triggers or hard-coded planning horizon lengths. Repetition can deliberately persist for longer. Section changes are opportunities, not mandatory events at every boundary.

```mermaid
flowchart LR
    D["Long-term direction"] --> A["Rolling arrangement plan"]
    A --> P["Upcoming pattern material"]
    P --> S["Near-term scheduling"]
    S --> R["Audio-clock playback"]
```

Separate tentative plans from committed playback so a user adjustment or new musical decision can revise future material without invalidating already scheduled audio. Where possible, apply changes on musically meaningful boundaries. Tempo changes, cancellations, sustained notes and scheduled automation require a consistent time and commitment policy.

Tone.js is the chosen initial audio/scheduling candidate. Use the underlying audio context's clock and sample-accurate scheduling rather than treating ordinary JavaScript timers as a precise clock. Background tab performance, lookahead, lifecycle and safe scheduling under CPU load require an early technical spike.

## 9. Arrangement and scene transition principles

**Proposed approach:** a hybrid of rule-based arrangement behaviours and dynamic choices. A repertoire of groove development, builds, breakdowns, release, fills and transitions can be selected and varied in a stateful manner, rather than generated by a fixed track template or unrestricted randomness.

The arrangement engine should maintain a sense of direction and continuity. It should normally:

- Preserve at least one recognisable rhythmic, tonal or timbral anchor during substantial changes.
- Treat gain, filtering and density as musical tools, not simply on/off flags.
- Make significant changes at appropriate phrase boundaries and use fills or other preparatory changes when helpful.
- Avoid simultaneous competing low-frequency foundations (e.g. two full-volume sub-bass parts), overcrowding and inappropriate harmonic overlaps.
- Allow intentional breakdowns or exceptions without automatically sacrificing the set's overall coherence.
- Return or recall familiar musical material when musically useful.

Role occupancy helps prevent clashes, but a kick, a low pad and a bass can still overcrowd the mix. Check their actual interaction through metering and listening. A Scene transition can retain the same tonal centre throughout, using rhythm, timbre, register, instrumentation and density to change identity. The modulation below is optional.

The exact rules, thresholds, transition strategies and energy model are **experimental**. Test what actually sounds good.

## 10. Worked example: a 128-bar passage

This illustrative example connects the domain concepts. It is not a predetermined track structure, prescribed note sequence or required engine algorithm. Assume a stable 124 BPM, 4/4 groove. Bar ranges are inclusive, numbered from 1.

Scene A is dark, warm, hypnotic techno with A minor harmony. Scene B has brighter chord-led character and compatible pitch material. A possible target harmonic centre is C major; shared scale notes alone do not guarantee that simultaneous chords or bass notes will work.

| Bars | Arrangement intent | Musical change | Engine collaboration |
|---|---|---|---|
| 1–16 | Establish Scene A groove | Kick, clap, hats and a persistent bass idea establish a foundation. | Director selects A; harmony establishes context; patterns supply compatible content; arrangement introduces instances. |
| 17–32 | Develop | Introduce a sparse arpeggio; mutate a percussion pattern on a phrase boundary. | Arrangement requests a new part and a variation; pattern engine retains the original rhythmic identity while adding interest. |
| 33–48 | Deepen groove | Open the bass filter gradually and introduce a quiet atmospheric texture. | Arrangement plans automation and a texture entry; renderer executes the timbral changes. |
| 49–64 | Prepare a new direction | Director proposes B; retire or reduce some busy pitched material to make space. | Harmony evaluates the target against sounding parts; arrangement keeps the rhythmic anchors and plans staged changes. |
| 65–80 | Transition within the groove | Introduce compatible chord material; retire the old arp gradually. Retain the kick, clap and texture. | Harmony approves overlapping content under the existing context; arrangement manages the independent lifecycles of both parts. |
| 81–96 | Develop towards Scene B | Filter and retire the old bass; introduce a new bass on a phrase boundary. Change harmonic centre only if old and sustained material can coexist or has safely cleared. | Harmony authorises or defers the change; pattern engine generates the new bass in the valid context; arrangement avoids competing sub-bass foundations. |
| 97–112 | Establish the new identity | Change hats and pad character, retaining the original rhythmic anchors. | Arrangement replaces some parts and modulates others; the director observes progress towards B. |
| 113–128 | Sustain and evolve | The original kick can be replaced at a phrase boundary; the clap and texture may persist. Maintain the groove and introduce a small fill if appropriate. | Arrangement continues developing B and retires only what is musically useful; the director can begin considering a later direction. |

Illustrative part-instance activity (including transitional overlap; presence does not imply constant volume):

| Idea | 1–16 | 17–32 | 33–48 | 49–64 | 65–80 | 81–96 | 97–112 | 113–128 |
|---|---|---|---|---|---|---|---|---|
| Kick A | Play | Play | Play | Play | Play | Play | Play | Retire |
| Kick B | — | — | — | — | — | — | — | Enter |
| Clap A | Play | Play | Play | Play | Play | Play | Play | Play |
| Hats A | Play | Mutate | Play | Play | Play | Play | Retire | — |
| Hats B | — | — | — | — | — | — | Enter | Play |
| Bass A | Play | Play | Modulate | Play | Play | Retire | — | — |
| Bass B | — | — | — | — | — | Enter | Play | Mutate |
| Arp A | — | Enter | Play | Reduce | Retire | — | — | — |
| Chords B | — | — | — | — | Enter | Play | Play | Play |
| Texture A | — | — | Enter | Play | Play | Play | Play | Play |
| Pad B | — | — | — | — | — | — | Enter | Modulate |

The transition occurs over multiple phrases while the arrangement remains groove-oriented. Some elements change in content, others in timbre, others entirely; still others persist beyond their original scene. The harmonic change is conditional, not forced at bar 81. If B cannot be realised safely, delay or adapt the transition.

By bar 128 the music can have changed substantially without ever stopping or presenting the listener with a discrete new track.

## 11. Musical character and listener controls

**Agreed direction:** listeners control broad desired musical properties, while the engines translate these into musical decisions. The tempo is distinct from perceived energy. A change of character is a direction to move towards, not necessarily an immediate change to every parameter.

**Experimental:** character dimensions such as darkness, warmth, hardness, complexity, melodic prominence, energy and variation; mappings into instrument palette, patterns, harmonic choices, density, timbral ranges, persistence and arrangement behaviours.

Avoid embedding arbitrary UI-slider mappings throughout the individual engines. The question of how to represent musical preferences and resolve tensions between them belongs in further design and listening experiments.

## 12. Developer playground and validation

The developer playground should make the engine inspectable without coupling it to the product UI.

Proposed capabilities include transport position and tempo, current/target scene, harmony, active parts and lifecycle, pattern inspection, section and planning horizons, and a timestamped musical decision log with reason and seed/identifiers where applicable.

Later controls may allow solo/mute, regenerating or freezing a pattern, forcing a breakdown or scene transition, or overriding harmonic or arrangement inputs. Such actions must pass through coherent engine authority boundaries; avoid hidden mutations of runtime state.

A deterministic headless simulation should allow structural checks independent of audio playback (e.g. no invalid event timing, no competing scheduling decisions, valid harmonic context and repeatable seeded decisions). Real playback tests and human listening are necessary for groove, transitions, mixing, timbre, background reliability and long-term variety.

## 13. Open questions and experimental work

Do not settle these prematurely by inventing implementation contracts.

| Topic | Status / question |
|---|---|
| Scene representation | Open: generation, inheritance, candidate selection, similarity, completion and novelty criteria. |
| Pattern identity | Open: mutation lineage, representation, reuse, memory and degrees of permissible change. |
| Parts and instances | Open: definition versioning, live changes, muted participation, overlapping instances and resource reuse. |
| Role model | Open: taxonomy, multiplicity and compatibility/occupancy rules. |
| Harmony | Open: representation, progressions, chord-aware pattern generation, overlap validation and tonal changes. |
| Coordination | Open: state shape, decision ordering, communication protocol and handling incompatible proposals. |
| Arrangement | Experimental: behaviours, phrase rules, constraints, section duration and persistence bias. |
| Musical character | Experimental: suitable user dimensions, mappings, energy behaviour and transition responsiveness. |
| Timing | Open: positions, resolution, tempo maps, microtiming, commitment windows and cancellation. |
| Audio | Experimental: high-quality instrument/sample palette, mixing/ducking, scheduling and resource management under sustained use. |
| Determinism | M2 — choose seeded streams and input representation. Defer persistent replay capture until needed. |
| Performance | Experimental: long-running sessions, background browser conditions and CPU-intensive development workloads. |

Use the [architecture](architecture.md) and [roadmap](roadmap.md) to stage these decisions. M1 tests timing and sound, M2 pattern identity and harmony within a stable context, M3 participation and commitment, M4 Scene transitions and M5 character mappings. Revisit performance through M6.
