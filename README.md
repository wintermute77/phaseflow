# Phaseflow

Endless electronic music in motion — for coding, focus and deep work.

Phaseflow is a browser-based, procedurally generated music player that aims to feel like a never-ending DJ set. Rather than generating or mixing complete tracks, it creates and evolves rhythms, basslines, melodic material and textures, gradually steering the music towards new identities at the part level.

The music should develop enough to stay interesting over hours without constantly demanding the listener's attention.

## Project status

**M3a complete — Arrangement study.** Select Generative Groove and choose **Arrangement → Study** while stopped, or open `?seed=696873512&arrangement=study`. The [listening guide](docs/experiments/m3a-arrangement-study.md) compares the same seed with and without a 64-bar arrangement. Study locks the approved M2 settings and leaves seed, tempo, mix and Pattern commands available. Off keeps the full groove playing.

**M2 complete — Generative composition.** Ben [accepted the integrated groove](docs/experiments/m2c-harmonic-colour.md#m2c3-integrated-acceptance) on 30 December 2026. Generative Groove develops seeded bass, percussion, chords and arpeggio over a repeating progression. [M3](docs/roadmap.md#m3--autonomous-arrangement) will explore how Parts enter, evolve and leave over longer passages.

M2a introduced [seeded bass generation](docs/experiments/m2a-generative-bass.md), accepted as the reference for [M2b percussion comparisons](docs/experiments/m2b-generative-percussion.md). Ben approved [Moderate phrasing](docs/experiments/m2b1-musical-phrasing.md#listening-sign-off) as the default for generated playback in M2b.1.

**M1 complete — Audio foundation.** Deep Groove is a hand-authored, repeating 16-bar Phrase. The original two-bar percussion remains available for comparison. Ben [accepted the revised groove](docs/experiments/m1b-groove.md#listening-sign-off) on 28 December 2026. Both scheduling strategies passed the [M1c desktop soak and listening check](docs/experiments/m1c-playback-reliability.md). Live Cloudflare deployment is pending owner verification.

## Design documentation

| Document | Purpose |
|---|---|
| [Product vision](docs/vision.md) | Intended experience, principles, scope and success criteria. |
| [Musical domain model](docs/musical-model.md) | Shared musical vocabulary, engine responsibilities and evolution model. |
| [Technical architecture](docs/architecture.md) | System boundaries, proposed initial contracts, implementation and deployment direction. |
| [Roadmap](docs/roadmap.md) | Milestones, acceptance criteria and the first implementation brief. |
| [Coding agent guidance](AGENTS.md) | Project-specific working instructions for Codex and other coding agents. |

The design documents are living guides, not a complete implementation specification. Open and experimental topics are deliberately identified as such.

## Technology direction

- TypeScript, React and Vite.
- Tone.js for browser audio and precise scheduling; custom composition and arrangement engines.
- Client-side execution, with no backend or account system initially.
- Local builds and manual deployment to Cloudflare Workers Static Assets.
- Node.js 24 LTS via nvm, pnpm and Vitest from M0. Playwright exercises playback in installed Google Chrome.

## Local development

Use a modern desktop browser and nvm. The following commands assume macOS or Linux with nvm installed in `~/.nvm`. Run them from the repository root in a dedicated terminal. Keeping Node under the ignored `.local/` directory preserves the default Node version in other shells, even if your regular nvm default tracks the newest installed release.

For first-time setup, select the isolated nvm directory before installing Node 24.24.0 and pnpm 12.31.0. The npm global prefix here belongs to the isolated runtime.

```sh
export NVM_DIR="$PWD/.local/nvm"
mkdir -p "$NVM_DIR"
source "$HOME/.nvm/nvm.sh" --no-use
nvm install
npm install --global pnpm@12.31.0
pnpm install --frozen-lockfile
```

In subsequent sessions, activate the existing runtime and start Vite with these commands.

```sh
export NVM_DIR="$PWD/.local/nvm"
source "$HOME/.nvm/nvm.sh" --no-use
nvm use
pnpm dev
```

Open the local URL printed by Vite. Stop the server with Ctrl+C. Use `pnpm install` after intentional dependency changes and review the lockfile. The project uses the platform binaries bundled as optional dependencies of esbuild and workerd. Keep optional dependencies enabled.

## Audition the groove

Open the local Vite URL in Chrome at a comfortable system volume. Press **Start** to hear **Deep Groove**. Both presets use original Tone.js synthesis throughout, with no samples or external audio requests.

- The initial settings are 124 BPM, −12 dB and recurring registrations. The master slider reaches unity gain (0 dB). The bottom of the master volume range mutes playback.
- The bar counter continues through repetitions. The Phrase strip wraps after 16 bars. The highlighted pair of bars shows the current sixteenth-note grid, with dim extensions for sustained notes. A label such as `3 · A1×3` means A1 starts on step three of this pair and lasts three sixteenths.
- **M** mutes a Part. **S** solos one or more Parts together. Mute wins over solo. Sliders trim each Part by −24 to +6 dB. Muted Parts continue on the same timeline.
- Compare **Bass ducking** with kick and bass soloed together. Compare **Chord echoes** with the chords soloed and again in the full mix. **Reset mix** clears mute, solo and trim adjustments and restores the default effects.
- **Stop** resets position and keeps the mix. While stopped, change tempo (100–150 BPM), scheduling strategy or preset. Selecting **Percussion Reference** restores the original M1a material. Changing presets resets Part controls and preserves tempo, strategy and master volume.
- **Diagnostics** shows sampled pre-limiter and output peaks, callback lead, registrations and event counts. Expand **Run data** for the snapshot. The nested trial measures bars 5–36 for Deep Groove and 5–68 for Percussion Reference.
- If the browser interrupts audio, use **Retry** once output is available. Check Chrome's site audio permission and the selected audio device if the meter moves without sound.

For future listening comparisons, follow the [listening checklist](docs/experiments/m1b-groove.md#listening-sign-off). The [M1a results](docs/experiments/m1a-playback-reliability.md) cover the percussion reference only.

### Audition generated bass, percussion, chords and arpeggio

Choose **Generative Groove** while stopped. Try seeds **124**, **77** and **6**, or append `?seed=77` to the local URL. A direct visit without a seed keeps Deep Groove as the fixed reference. **New seed** draws a fresh unsigned 32-bit number. **Restart** repeats the opening and clears live composition commands while preserving the tempo and mix.

Generated playback uses successive windows. **Hold** freezes automatic changes, **Vary** requests a rhythmic or pitch edit even while held and **Release** resumes evolution. Commands apply at the next unprepared cycle of that Part. The rack shows the effective bar, the current revision and amber marks on changed steps. Expand **Composition decisions** for recent reasons. The mix controls work independently of these musical decisions.

**Percussion** defaults to weighted ghost hats and a generated backbeat. Select **Fixed · M2a** for the accepted bass-only experiment or **Euclidean** for more even secondary hat placement. **Pattern lengths** compares matched, independent and extended cycles. **Fills** compares independent, isolated and paired endings in Subtle mode. Change these settings while stopped. Hold and Vary are independent per generated Part.

**Phrasing** defaults to Moderate for generated drums. Compare `?seed=77&phrasing=subtle` (original M2b), `?seed=77&phrasing=moderate` and `?seed=77&phrasing=pronounced`. Stop before changing modes. Moderate and Pronounced use the same musical intentions at different strengths over independent fills. **Hide musical cues** removes timing and Pattern hints while listening. Lilac marks temporary Phrase edits. Held Parts skip new gestures and any prepared gesture still resolves on time. See the [five-minute comparison](docs/experiments/m2b1-musical-phrasing.md).

Selecting **Generative Groove** from the preset menu starts with **Chords + arpeggio**, Mixed voicing, Independent behaviour, Warm pluck and Strict rhythm. Older seed-only links retain the authored accompaniment. Try `?seed=77&harmony=full&arp=independent&voice=pluck&arpRhythm=strict` for the selected groove. Change **Arpeggio behaviour** and **Arpeggio voice** while stopped. For replay compatibility, seed links omitting these options retain Response and Chord. The Arpeggio Part has its own mute, solo, trim and **Arpeggio echoes** switch. Hold, Release and Vary target the next unprepared Arpeggio cycle, eight bars for Response or two for Independent. Switching harmonic material while stopped keeps shared channels and removes absent ones.

With Independent selected, change **Arpeggio rhythm** while stopped. The [M2c.2 rhythm comparison](docs/experiments/m2c-harmonic-colour.md#m2c2-rhythm-comparison) uses `arpRhythm=current` (original timing and default for old links), `strict` (eighth notes) or `weighted` (eighth notes with occasional pickups). Response ignores this setting. The dotted-eighth delay is identical across treatments.

**Harmonic material** compares the approved authored groove with a repeating eight-bar A minor progression. Try `?seed=77&harmony=authored` and `?seed=77&harmony=chords&voicing=mixed`. Generated chords and bass follow the current harmony even while held. The chord rhythm evolves on four-bar boundaries. See the [M2c.1 listening comparison](docs/experiments/m2c-harmonic-colour.md).

**Chord voicing** is available while stopped with Generated chords. Selecting generated harmony from the playground uses the approved Mixed treatment, with complete triads and occasional seventh replies. Generated stabs exclude ninths. Existing `harmony=chords` links without a voicing retain Sevenths. Add `&voicing=triads`, `&voicing=sevenths` or `&voicing=mixed` to compare the upper chord pitches while preserving the bass performance.

For a quick comparison, try `?seed=77&fills=isolated` and then `?seed=77&fills=paired`. Listen to the end of bar six. See the [M2b listening guide](docs/experiments/m2b-generative-percussion.md).

See the [M2a audition notes](docs/experiments/m2a-generative-bass.md) for the comparison and [ADR 0004](docs/decisions/0004-seeded-pattern-evolution.md) for replay semantics.

## Verification

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm preview
```

Vitest covers headless timing, scheduling, controller lifecycle and static UI rendering. The build typechecks first and writes to `dist/`. Stop preview before running the browser suites. Each builds and starts a private preview on port 4173.

```sh
pnpm test:e2e
pnpm test:study
pnpm test:groove
pnpm test:reliability
pnpm test:soak
```

Use installed Google Chrome. The short suite runs headless. The M3a study runs three muted players concurrently for just over two minutes, including hidden playback. The M1 instrumented suites play audible music in temporary Chrome profiles. Allow about eight minutes for `test:groove` (M1b), 14 minutes for `test:reliability` (M1a) or 33 minutes for `test:soak` (M1c). Keep the computer awake and let the harness switch tabs. It runs repeated local builds in temporary copies during two trials. On macOS, use `caffeinate -i pnpm test:groove` or `caffeinate -i pnpm test:reliability` to inhibit idle sleep for the run. Background trials default to the standard macOS Chrome executable. Set `CHROME_PATH` for another installation path. The suite saves local JSON summaries under `test-results-history/`.

For the [M1c desktop soak](docs/experiments/m1c-playback-reliability.md), run `caffeinate -i pnpm test:soak` on macOS with installed Chrome. The test plays the accepted groove at −12 dB. Leave the temporary test tabs alone and note the time of any audible problems. Use `SOAK_PREFLIGHT=1 pnpm test:soak` for a one-Phrase rehearsal per mode. To repeat just one session, run `pnpm build` then `caffeinate -i pnpm exec playwright test soak.spec --grep windows` or substitute `recurring`.

Check hot reload separately with `pnpm dev`. Start playback and edit the playground component. Verify that playback stops, the UI returns to idle and one Start produces only one groove. Revert the test edit.

## Static hosting

Run both checks locally without Cloudflare credentials.

```sh
pnpm run deploy:check
pnpm exec wrangler dev --local
```

The first command rebuilds and runs a Wrangler deployment dry run. The second serves the built assets locally. Open the printed URL and check the shell, then stop the server with Ctrl+C.

**Live deployment requires explicit owner approval.** Confirm the account and provisional Worker name `phaseflow` in the target environment, authenticate through Wrangler, then use `pnpm run deploy:cloudflare` to build and publish. Verify the hosted shell and static files separately. Keep credentials out of Git.

## Development priorities

1. Audio foundation and inspectable developer playground.
2. Seeded generative patterns and harmony.
3. Phrase-aware arrangement and musical evolution.
4. Seamless transitions between musical identities.
5. High-level character controls and presets.
6. A reliable, unobtrusive listener experience.

See the roadmap for milestone scope and acceptance criteria. Automated checks and human listening are complementary: musical quality, especially of a long-running set, requires actual audition.

## Licence

Project licence undecided. Third-party libraries and audio assets retain their respective licences; audio assets must have documented provenance and terms before redistribution.
