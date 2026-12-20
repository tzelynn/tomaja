# Design ideas: decisions

Ideas from the December 2026 design pass (fluid layout, tomato patch on the garden screen,
new-variety celebration, plants in the catalogue), evaluated on 2026-12-19 against two constraints:
**no cost to loading speed** and **a UI that stays clean and simple**. The project's rules still apply:
learning logic stays in `src/app/engine/` as pure functions of `now` and `Rng`, progress stays local
first, and anything synced must work with the merge rule.

Baseline at the time of writing (`vite build`): one JS chunk of 226 kB (75 kB gzip) holding every
screen, and 50 kB of CSS (10 kB gzip). The garden already has three reward ideas: tomatoes, sunny days
and varieties. Each new one has to make room for itself.

## Summary

| # | Idea | Decision | Load cost | Effort |
|---|------|----------|-----------|--------|
| 6 | Richer variety art | **Build (1st)** | ~1–2 kB of SVG paths | small |
| 7 | Night garden (dark mode) | **Build, cut down (2nd)** | ~1 kB CSS, ~0.3 kB inline script | medium |
| 1 | Watering you can see | **Build, cut down (3rd)** | ~0.5 kB | small |
| 5 | Shareable harvest card | **Defer** | 0 if built (lazy chunk) | medium |
| 2 | Daily goal ring | **Drop** | n/a | n/a |
| 3 | Seasons in the patch | **Drop** | n/a | n/a |
| 4 | Growth shown on each pot | **Drop** | n/a | n/a |

---

## Build

### 6. Richer variety art (build first)

**Why it's in:** collecting is the main long-term reward, and today six of the twelve varieties are
the same red or orange circle in a different colour. Distinct art makes each harvest feel earned. It
costs a few path strings, needs no new UI, adds no settings, and does no work at runtime.

**Design:** add details only to the ripe or earned state. Locked silhouettes and unripe green fruit
stay as they are, so the mystery holds.

| Variety | Detail (`VarietyArt` 64×64 and the fruit in `VarietyPlant` 80×100) |
|---|---|
| Black Krim | darker, greenish shoulders: a second path in `#4a2a2a` over the top third |
| Brandywine | potato-leaf foliage in `VarietyPlant`: smooth, broader leaves (ellipse `ry` × 0.8, no midrib) |
| Momotaro | a peach-like crease down one side (Momotaro is the peach boy; a blush was tried and read as a second highlight) |
| Green Zebra | stripes are already on the fruit; add one faint stripe to the leaves only if it reads at 44 px, otherwise skip |
| Golden Harvest | a tiny three-point crown above the calyx, in `#e0a92e` with a darker outline |
| San Marzano | slightly pointed tip (oblong path instead of ellipse) to tell it apart from Roma |
| First Light | a small four-ray sparkle beside the fruit (static, no animation) |

**Status:** built.

**How:** a `varietyDetail(id)` helper next to `varietyShape()` in `variety-shape.ts`, returning
flags (`stripes`, `shoulders`, `crease`, `pointed`, `potatoLeaf`, `crown`, `sparkle`). The two art components
check those flags in their existing `{#if}` blocks. Keep the fixed viewBoxes. Unknown ids get
no details, so future varieties need no code. Check at 44 px (next-harvest card), 68 px (patch),
64 px (Basket) and 120 px (sheet). If a detail can't be read at 44 px, leave it out.

### 7. Night garden (build, cut down)

**Why it's in:** this is the one idea that fixes a real comfort problem. A cream screen at midnight is
harsh, and people study in bed. It's the most work of the three builds, but almost none of that work
reaches the user's download.

**Cut:** fireflies (an animation that never stops, distracting during study, and it drains battery), moon in the
week strip (sun means "you tended the garden", not daytime, so a moon would muddy that), and sleeping
Toma after 22:00 (`sleepy` already means "nothing due", and two meanings for one face is
confusing). The theme is just the garden at dusk: calm colours, nothing extra.

**Design:**
- Palette: deep indigo-brown background (`--cream` → about `#1f1a24`), cards a step lighter
  (`--white` → about `#2a2430`), warm off-white ink, and lighter tomato and leaf ink so text passes AA. The
  sun yellow and tomato red stay as they are, so they glow against the dark.
- Art does **not** need re-colouring. The pots, plants and Toma are filled objects that read well
  on a dark card. Only their drop-shadow ellipses (8 % ink) disappear, which is fine. So the
  `currentColor` hooks in the original note are not needed.
- Hard-coded chrome colours move to tokens: the patch-card gradient, the `.next` dashed border, pot
  tags, the shelf, the meter track and the stage colours in `BedProgress`. These are about 30 values,
  mostly in `Garden`, `TomatoPatch`, `BedProgress`, `Catalogue`, `WeekStrip` and `Button`.
- Settings: one row, **Appearance: Auto / Light / Dark** (a radio group styled as a segmented control), default Auto.

**Status:** built.

**How (no flash, no load cost):**
- One `:root[data-theme='dark']` block in `tokens.css` overrides the role tokens. Tokens keep their
  role (`--cream` = page, `--white` = card, `--ink` = text), not their day colour. Text on accent
  buttons moved to a constant `--on-accent`, and roles the palette lacked got tokens (`--leaf-ink`,
  `--sun-line/-edge/-ink`, `--line`, `--wood*`, `--st-*` stage chips). Tints of existing tokens use
  `color-mix()` instead of new tokens.
- Not CSS `light-dark()`: on Safari before 17.5 it would invalidate every colour token. And not
  a `prefers-color-scheme` media query plus an override block, which would mean listing every
  value twice.
- The preference (`auto`/`light`/`dark`) is a **device preference in `localStorage`**
  (`tomaja:theme`), not synced `settings`. A phone in bed and a laptop at a desk can want different
  themes, and it needs no merge rule. A few lines of inline script in `index.html` resolve it and set
  `data-theme` and `theme-color` before first paint. `theme.svelte.ts` takes over: Settings changes,
  and live system changes while on Auto. The pure rule lives in `theme-rule.ts` (unit tested).
- Tests: `a11y.spec.ts` runs axe on every route in both colour schemes, and checks that the
  override applies, survives a reload and that Auto follows the system again.

### 1. Watering you can see (build, cut down)

**Re-evaluated premise:** the idea says growth "only shows as numbers on the session summary". In
fact the summary already lists "Plants that grew" with each plant drawn at its new stage. The missing
piece is smaller: when you go back to the garden, nothing moves, so the garden doesn't feel like it
responded.

**Cut:** the watering-can animation (a sequence you'd wait through after every session, and a new
art asset) and the catalogue bounce (it plays on a later visit, where it's out of context). The
cross-screen store is also gone.

**Design:** the bars move from where you last saw them. The `BedProgress` stage segments and the
next-harvest bar remember their last values for the rest of the page session. When the garden
mounts and a value has changed, the bars start at the old widths and ease to the new ones (about 0.8 s).
On phones the beds card sits below the fold, so the animation starts the first time the bar
scrolls into view (one `IntersectionObserver`), never off-screen.

**Status:** built.

**How:** `LastShown` (`src/app/ui/last-shown.svelte.ts`) keeps an in-memory snapshot per bar for
the page session (not persisted, not synced). Until its element is half in view it renders the
snapshot, then the current value, so the existing CSS width transition eases the change. Both
`BedProgress` (keyed by bed) and the garden's next-harvest bar (keyed by variety) use it. The bed
segments are percentage widths rather than `flex-grow`, so a stage that didn't exist yet grows
from 0. Counts and labels are always current: only the drawn widths lag. The global
reduced-motion rule turns the transition off, and the first view of a page load doesn't animate.
Covered by an e2e test (`learning.spec.ts`).

---

## Defer

### 5. Shareable harvest card

**Why deferred, not dropped:** it costs nothing at load if built properly (a dynamic `import()` on
the button tap, so its code is its own chunk). But sign-up is gated by a single shared code, so word of
mouth isn't a goal yet, and it adds a button and a share flow to the Basket. Revisit if sign-up opens
up.

**Design notes for later:** draw with Canvas 2D directly rather than rasterising an SVG with text.
Web fonts don't load inside SVG-as-image, but `ctx.fillText` can use the already-loaded
`Tomaja Rounded`/`Tomaja JP` after `document.fonts.ready`. Art without text (`VarietyArt`,
`VarietyPlant`) can be serialised to `Image` blobs. Contents: patch, tomato total, sunny days,
kana learned, wordmark. Never the garden name. Web Share API with files, and a download fallback.

---

## Drop

### 2. Daily goal ring around Toma

Sunny days already *are* a daily goal (show up once). A second, bigger daily target adds a fourth
reward idea, a setting and a ring that crowds the hero card. It also brings the "must hit the number"
pressure the spec avoids on purpose. There's also a data catch: "answers today" from `lastReview`
counts items whose *latest* review is today, which isn't the number of answers given, so the ring
would undercount in ways users would notice.

### 3. Seasons in the patch

Drifting petals and leaves are a constant animation over the screen people see most: distracting,
heavier to paint on low-end phones, and decoration rather than meaning. Limited seasonal varieties
add fear of missing out (miss a winter, lose a prize for a year), which goes against "no streak to
fear". The patch already changes over months as varieties grow and ripen.

### 4. Growth shown on each pot

Each pot already shows its progress twice: the plant's height and stage (`growthStage`), and the
meter under the tag. The next-harvest card gives the exact numbers for the variety closest to harvest.
A soil line rising inside the pot reads as a gauge, not a plant, and a ring around the name tag
competes with the tag. "Earned today" already has the "New!" badge and sway. The only part worth
keeping is a nudge: if the meter proves hard to see on phones, make it 6 px tall and 70 % wide in
`TomatoPatch.svelte`. That's a two-line CSS change, not a feature.
