# Phaseflow

Endless electronic music in motion — for coding, focus and deep work.

Phaseflow is a browser-based, procedurally generated music player that aims to feel like a never-ending DJ set. Rather than generating or mixing complete tracks, it creates and evolves rhythms, basslines, melodic material and textures, gradually steering the music towards new identities at the part level.

The music should develop enough to stay interesting over hours without constantly demanding the listener's attention.

## Project status

**M0 — Project foundation.** The developer playground is a silent React shell. M1 will introduce playback and an original 16-bar groove. Live Cloudflare deployment is pending owner verification.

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
- Node.js 24 LTS via nvm, pnpm and Vitest from M0. Playwright joins in M1a for playback integration tests.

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

## Verification

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm preview
```

Vitest renders the playground to static markup. Check the browser separately for console errors and verify that reloading the preview shows the shell. The build typechecks first and writes static assets to `dist/`. Stop the preview before the next check.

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
