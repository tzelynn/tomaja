# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

tomaja is a tomato-themed app for learning to read Japanese: each kana, word and grammar pattern is a plant that grows (seed → ripe tomato) as spaced-repetition stability rises. Svelte 5 SPA (PWA) + one Cloudflare Worker (Hono) + D1. Product spec: `specs/mvp.md`; build plan with numbered sections referenced throughout the code (e.g. "plan §8.3"): `specs/implementation-plan.md`. Kanji is a planned add-on (`specs/kanji-addon*.md`) — keep changes compatible with it (see "Sync" below).

## Commands

Node ≥ 24. First-time setup:

```sh
npm install
npx playwright install chromium
echo 'SIGNUP_CODE="any local code"' > .dev.vars
npx wrangler d1 migrations apply tomaja --local
npm run build        # required before dev: generates public/content, public/strokes, public/fonts
```

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server (Worker runs via `@cloudflare/vite-plugin`) |
| `npm run content` | Validate + rebuild content only (after editing `content/*.json`) |
| `npm run check` | Type-check app (`svelte-check`, `tsconfig.json`) and Worker (`tsc -p tsconfig.worker.json`) |
| `npm test` | Vitest: `unit` project (Node) + `worker` project (workerd + local D1 via `@cloudflare/vitest-plugin`) |
| `npm run test:e2e` | Playwright against `vite preview` on :4173 (needs a prior `npm run build`); iPhone viewport, service workers blocked, 1 worker |

Single tests:

```sh
npx vitest run --project unit tests/unit/engine.test.ts -t "name"
npx vitest run --project worker
SIM_DAYS=30 SIM_NEW=5 npx vitest run tests/unit/simulation.test.ts   # tune the learner simulation
npx playwright test tests/e2e/sync.spec.ts
npx tsx scripts/validate-content.ts [--strict-audio]
```

`npm run deploy` first runs `validate-content.ts --strict-audio` (refuses to publish while any reading lacks a checked clip), then builds, applies D1 migrations remotely, and deploys — don't run it without being asked.

## Architecture

**Local first.** All learning logic and state live on the device; the server only stores and merges progress. Answers never wait on the network.

- `src/app/engine/` — pure, framework-free logic: FSRS wrapper (`scheduler.ts`, the only file that touches `ts-fsrs`; cards are stored as JSON with ISO date strings), growth stages derived from stability (`stage.ts`), unlocks (`unlocks.ts`), session queue / "what to do next" (`queue.ts`), exercise generation (`exercises.ts`), answer grading (`grading.ts`), tomatoes/ripening (`rewards.ts`). Functions take `now: Date` and an `Rng` (`rng.ts`, seedable) as arguments — keep it that way so tests and the 90-day simulation stay deterministic.
- `src/app/store/` — `db.ts` is the IndexedDB schema (`items`, `days`, `meta`, `outbox`); `progress.svelte.ts` is the reactive `app` singleton (Svelte 5 runes) wiring engine ↔ IndexedDB ↔ UI. Every change is saved locally first and marked in the outbox.
- `src/app/sync/` — `client.svelte.ts` pushes the outbox / pulls by cursor with backoff; `merge.ts` applies the same merge rule as the server.
- `src/app/ui/` — hash router (`router.svelte.ts`, six screens), `screens/`, `components/`, `art/` (SVG plant/mascot art), design tokens in `tokens.css`.
- `src/worker/` — Hono app under `/api` (static assets are served by Cloudflare before the Worker; only `/api/*` runs it). Non-GET requests must carry `X-Tomaja: 1` (CSRF guard). `auth.ts`: named gardens, sessions, a single shared `SIGNUP_CODE`, throttling; sync returns 503 until `SIGNUP_CODE` is set. `sync.ts`: one transactional D1 batch per sync. A daily cron cleans expired sessions/throttle rows.
- `src/shared/` — types and helpers used by app, Worker and build scripts (`content-types.ts`, `sync-types.ts`, `tokenize.ts`). The Worker has its own tsconfig and must not import from `src/app`.

### Content pipeline

Content is hand-edited JSON in `content/`; adding content should be a data-only change. `scripts/content-lib.ts` loads it and computes prerequisites (a word requires every kana it contains, via `tokenizeKana`; a grammar pattern requires its words). `validate-content.ts` fails the build on e.g. words using untaught characters, unknown grammar tiles, missing or >140-char mnemonics. Every word needs a `category` (from `content/categories.json`, which groups the catalogue) and at least one example sentence; sentence tiles, like grammar tiles, must each be a known word or a function word (each function word needs a gloss in `grammar.json`), so every tile can be explained on hover/tap (`engine/sentence.ts`). `build-content.ts` emits hashed per-unit files plus `public/content/index.json`; the app loads the index first, then all unit files in the background. `public/content|strokes|fonts|audio` are generated and gitignored. Unit tests use `tests/unit/helpers.ts#realContent()` to build a `ContentDb` straight from the source JSON.

Item ids are `<letter>:<text>` — `h:` hiragana, `k:` katakana, `v:` vocab, `g:` grammar (kanji will use `j:`).

### Sync

Merge rule (client and server): per item, the greater `lastReview` wins whole; days are a set union; profile/settings by `updatedAt`. The server validates ids only against a general pattern (`ITEM_ID_PATTERN`), and clients keep items they don't recognise but don't show them — this is what lets older app versions pass through progress for future content (e.g. kanji) with no migration or API change. Preserve both properties.

### Audio

Clips are generated by hand with a local VOICEVOX (`npm run audio:generate`, `audio:review`, `review-audio.ts --mark …`), never during the build. Only clips marked `checked` ship; otherwise the app falls back to the device's Japanese voice, and hides the speaker button if neither exists.
