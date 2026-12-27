# Phaseflow

Endless electronic music in motion — for coding, focus and deep work.

Phaseflow is a browser-based, procedurally generated music player that aims to feel like a never-ending DJ set. Rather than generating or mixing complete tracks, it creates and evolves rhythms, basslines, melodic material and textures, gradually steering the music towards new identities at the part level.

The music should develop enough to stay interesting over hours without constantly demanding the listener's attention.

## Project status

**M1a — Transport and playback.** The playground plays an original, fixed two-bar percussion pattern. The 16-bar groove belongs to M1b. Autonomous generation and arrangement come later. Live Cloudflare deployment is pending owner verification.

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

Start with a comfortable system volume. Open the Vite URL in Chrome and press **Start**. The kick, offbeat hat and backbeat use Tone.js synthesis without samples. Listen for the quieter extra hat at the end of bar two. The highlighted step follows playback.

- The initial settings are 124 BPM, −24 dB and recurring registrations. The bottom of the volume range mutes playback. Volume changes are live.
- **Stop** resets position. Select a different tempo (100–150 BPM) or switch to **Successive windows** while stopped. Restart from bar one. Both modes should sound the same.
- **Diagnostics** shows sampled output, scheduling lead, registrations and event counts. The previous run remains available until the next Start. Expand **Run data** for the raw snapshot. The nested trial summary covers bars 5–68 only.
- If the browser interrupts audio, use **Retry** once output is available. Check Chrome's site audio permission and the selected audio device if the meter moves without sound.

For listening sign-off, compare several loops of each mode. Stop and restart mid-beat, switch tabs and run a local build while listening. Note the mode, tempo, browser, bar and workload for any clicks, gaps, double hits, harshness or drift. See the [trial report](docs/experiments/m1a-playback-reliability.md).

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
pnpm test:reliability
```

Use installed Google Chrome. The short suite runs headless. The reliability suite plays audible percussion in temporary Chrome profiles for about 14 minutes. Keep the computer awake and let the harness switch tabs. It runs repeated local builds in temporary copies during two trials. On macOS, use `caffeinate -i pnpm test:reliability` to inhibit idle sleep for the run. Background trials default to the standard macOS Chrome executable. Set `CHROME_PATH` for another installation path. The suite saves local JSON summaries under `test-results-history/`.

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
