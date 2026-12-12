# AGENTS.md

Guidance for coding agents working in the **tomaja** repository.

## Overview

tomaja is a local-first, tomato-themed Japanese reading app: each kana, spelling rule, word, and grammar pattern is a plant that grows from seed to ripe tomato as spaced-repetition stability increases.

- **Stack:** Svelte 5 SPA (PWA via `vite-plugin-pwa`) + single Cloudflare Worker (Hono) + Cloudflare D1 (`migrations/0001_init.sql`).
- **Specs & plans:** Product spec in `specs/mvp.md`; implementation plan with numbered sections referenced in code comments (e.g., `plan §8.3`) in `specs/implementation-plan.md`.
- **Planned kanji add-on:** `specs/kanji-addon.md` and `specs/kanji-addon-plan.md` — keep data and sync changes forward-compatible (see [Sync & Forward Compatibility](#sync--forward-compatibility)).

## Setup & Commands

Requires **Node ≥ 24**.

First-time setup:

```sh
npm install
npx playwright install chromium
echo 'SIGNUP_CODE="any local code"' > .dev.vars
npx wrangler d1 migrations apply tomaja --local
npm run build   # required before dev/test:e2e; generates public/content, strokes, fonts, audio
```

First `npm run build` downloads KanjiVG and Google Fonts (`M PLUS Rounded 1c`, `Klee One`) into `.cache/`; subsequent builds work offline.

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server (runs Worker locally via `@cloudflare/vite-plugin`) |
| `npm run build` | Validate + build content, strokes, subset fonts, then `vite build` |
| `npm run content` | Validate and rebuild `public/content` and `public/audio` after editing `content/*.json` |
| `npm run check` | Type-check app (`svelte-check`, `tsconfig.json`) and Worker (`tsc -p tsconfig.worker.json`) |
| `npm test` | Vitest (`unit` project in Node + `worker` project in `workerd` with local D1) |
| `npm run test:e2e` | Playwright E2E + axe a11y against `vite preview` on `:4173` (requires prior `npm run build`) |

Targeted runs:

```sh
npx vitest run --project unit tests/unit/engine.test.ts -t "test name"
npx vitest run --project worker
SIM_DAYS=30 SIM_NEW=5 npx vitest run tests/unit/simulation.test.ts
npx playwright test tests/e2e/sync.spec.ts
npx tsx scripts/validate-content.ts [--strict-audio]
```

**Do not run `npm run deploy`** unless explicitly asked — it applies remote D1 migrations and deploys to production.

## Architecture

**Local-first:** All learning logic and state live on the device in IndexedDB; the Worker only authenticates named gardens and stores/merges synced progress. Answers never wait on the network.

- `src/app/engine/` — Pure, framework-free TypeScript:
  - `scheduler.ts` — The **only** file allowed to import `ts-fsrs`. Cards are serialized as JSON with ISO date strings so they round-trip through IndexedDB and D1.
  - `content.ts`, `progress.ts`, `stage.ts`, `unlocks.ts`, `queue.ts`, `exercises.ts`, `grading.ts`, `rewards.ts`, `rng.ts`.
  - Keep engine functions deterministic: accept `now: Date` and a seedable `Rng` rather than reading wall-clock time or `Math.random()` directly, so unit tests and the 90-day simulation remain deterministic.
- `src/app/store/` — `db.ts` defines the IndexedDB schema (`items`, `days`, `meta`, `outbox`); `progress.svelte.ts` is the reactive `app` singleton (Svelte 5 runes) bridging engine ↔ IndexedDB ↔ UI. Every mutation writes locally first and marks keys in `outbox` when signed in.
- `src/app/sync/` — `client.svelte.ts` pushes the outbox and pulls by revision cursor with backoff; `merge.ts` applies the client-side merge rule. Guests never trigger sync network requests.
- `src/app/ui/` — Tiny hash router (`router.svelte.ts`, routes: `garden`, `plant`, `water`, `catalogue`, `basket`, `settings`), `screens/`, `components/`, `art/` (SVG plants/mascot), and `tokens.css`.
  - Keep the `unicode-range` of `'Tomaja JP'` in `src/app/ui/tokens.css` aligned with `isJapanese()` in `scripts/subset-font.ts`.
  - Use the accessible contrast tokens in `tokens.css` (e.g., `--tomato-strong`, `--tomato-ink`) — E2E includes `@axe-core/playwright` checks (`tests/e2e/a11y.spec.ts`).
- `src/app/audio/play.ts` — Plays checked clips from `/audio/*` first, falls back to Web Speech API (`ja-JP` voice), and hides the speaker button when neither is available.
- `src/worker/` — Hono app mounted under `/api` (static assets are served by Cloudflare before the Worker; only `/api/*` invokes the Worker).
  - CSRF guard: all non-`GET`/non-`HEAD` requests require header `X-Tomaja: 1`.
  - `auth.ts`: named gardens, cookie sessions, single shared `SIGNUP_CODE` (returns `503 sync_closed` until set), IP/action throttling, `MAX_GARDENS` cap (default 500).
  - `sync.ts`: validates request limits (`SYNC_LIMITS`) and runs one transactional D1 batch per sync.
  - `index.ts`: includes daily cron housekeeping (`0 3 * * *`) cleaning expired sessions and stale throttle rows.
- `src/shared/` — Types and helpers shared across app, Worker, and build scripts (`content-types.ts`, `sync-types.ts`, `tokenize.ts`).
  - **Strict boundary:** `src/worker/` has its own `tsconfig.worker.json` and must **not** import from `src/app/`.

## Content Pipeline

- Source files are hand-edited JSON in `content/` (`kana.hiragana.json`, `kana.katakana.json`, `vocab.json`, `grammar.json`, `units.json`, `confusables.json`, `varieties.json`, `audio/manifest.json`). Adding content should be a data-only change.
- Item IDs follow `<letter>:<text>`: `h:` hiragana/rules, `k:` katakana/rules, `v:` vocab, `g:` grammar (planned kanji: `j:`).
- `scripts/content-lib.ts` computes prerequisites automatically (words require every kana they contain via `tokenizeKana`; grammar patterns require their vocab and function-word kana).
- `scripts/validate-content.ts` enforces invariants (valid/unique IDs, ≤ 140-char mnemonics, Hepburn first in `accept`, ≤ 5 items per packet, every kana in exactly 1 packet, no untaught characters in words, valid grammar tiles/blanks/`usesVocab`, valid confusables/varieties).
- `scripts/build-content.ts` emits hashed per-unit JSON files plus `public/content/index.json` (the app loads `index.json` first, then unit files in the background) and copies only `checked` audio clips to `public/audio/`.
- Generated and gitignored outputs: `public/content/`, `public/strokes/`, `public/fonts/`, `public/audio/`, `dist/`, `.cache/`. Do not hand-edit generated files.
- Unit tests load source JSON directly via `tests/unit/helpers.ts#realContent()`.

## Sync & Forward Compatibility

Preserve these invariants so older and newer app versions (including future kanji items) sync cleanly without API changes or migrations:

- **Merge rule** (shared via `newerItem()` in `src/shared/sync-types.ts` and mirrored in `src/worker/sync.ts`):
  - Per item: greater `lastReview` wins whole.
  - Days: set union.
  - Profile/settings: greater `updatedAt` wins.
- **General ID validation:** The Worker validates item IDs against `ITEM_ID_PATTERN` (`/^[a-z]:[^\s]{1,40}$/u`), never against a hardcoded list of known kinds.
- **Unknown items:** Clients must store and pass through item states whose IDs they do not recognize, while hiding them from the UI.
- **Settings compatibility:** Keep deprecated fields like `Settings.newPerDay` parseable so older synced profiles remain valid.

## Audio Workflow

Audio clips are never fetched or generated during `npm run build`. Only clips manually marked `checked` in `content/audio/manifest.json` are shipped.

1. Human recordings first (Lingua Libre / Wikimedia Commons, CC BY / CC0; updates `content/audio/manifest.json` with `checked: false`):
   ```sh
   npm run audio:fetch -- --limit 10
   ```
2. Optional local VOICEVOX (`http://localhost:50021`, requires `ffmpeg`) for remaining readings (combos, sentences):
   ```sh
   npm run audio:generate -- --only-kana --limit 46
   ```
3. Review and approve by ear:
   ```sh
   npm run audio:review
   npx tsx scripts/review-audio.ts --mark あ い う
   ```

## Verification Checklist

Before finishing changes, run the checks relevant to what you touched:

- TypeScript / Svelte / Worker changes: `npm run check && npm test`
- Content JSON changes: `npm run content && npm test`
- UI, routing, sync, PWA, or Worker integration changes: `npm run check && npm test && npm run build && npm run test:e2e`
  - Note: `playwright.config.ts` runs against `vite preview` on `:4173`, emulates iPhone 13 (`390×844`), blocks service workers, and runs with `workers: 1`.
