# Phaseflow

Endless electronic music in motion — for coding, focus and deep work.

Phaseflow is a browser-based, procedurally generated music player that aims to feel like a never-ending DJ set. Rather than generating or mixing complete tracks, it creates and evolves rhythms, basslines, melodic material and textures, gradually steering the music towards new identities at the part level.

The music should develop enough to stay interesting over hours without constantly demanding the listener's attention.

## Project status

**Design / pre-bootstrap (M0).** The initial product vision and musical domain model have been reviewed. The application, audio engine, toolchain and Cloudflare deployment have not yet been scaffolded or verified.

M0 establishes the local workflow and a silent developer playground shell. M1 introduces playback and a convincing original 16-bar electronic groove. Autonomous arrangement and the listener UI follow later.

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

M0 will pin the exact Node.js and pnpm versions and verify the scripts.

## Local development (planned)

Repository: [wintermute77/phaseflow](https://github.com/wintermute77/phaseflow).

The planned workflow uses the project's Node.js version selected through nvm, the pinned pnpm release and a modern desktop browser. Project setup should preserve the user's existing default Node.js version.

The intended workflow is:

```sh
pnpm install
pnpm dev
```

The planned verification and static-build workflow is:

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm preview
```

These commands are **planned, not currently available** in a documentation-only checkout. M0 must update this section with verified prerequisites, scripts and actual setup steps, including a clean install with `pnpm install --frozen-lockfile`.

## Deployment (planned)

The static build will be generated locally and uploaded to Cloudflare Workers Static Assets using Wrangler. No GitHub Actions, build-on-push or backend is required.

M0 will add `pnpm run deploy:check` for a local build and Wrangler dry run. The separate `pnpm run deploy:cloudflare` script will build and publish only when explicitly invoked. Both commands are planned. Live deployment requires owner approval, a confirmed target and normal Cloudflare authentication. Never store credentials in Git.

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
