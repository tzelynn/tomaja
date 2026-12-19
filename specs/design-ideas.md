# Design ideas for later

Ideas from the December 2026 design pass (fluid layout, tomato patch on the garden screen,
new-variety celebration, plants in the catalogue) that were not built yet. Roughly in order of
value for effort. Each one keeps to the project's rules: learning logic stays in `src/app/engine/`
as pure functions of `now` and `Rng`, progress stays local first, and anything synced must work with
the merge rule (no new synced state unless it merges per item or by `updatedAt`).

## 1. Watering you can see

**Why:** the link between studying and growth is the whole metaphor, but today it only shows as
numbers on the session summary.

**What:** after a watering session, returning to the garden plays a short moment: a small watering
can tips over the bed-progress bars that changed, and stage segments slide to their new widths.
Plants that grew a stage bounce once in the catalogue the next time it opens.

**How:** Watering/Planting already collect `grew` and `ripened`. Hand them to the garden through
a small in-memory store (not synced, not persisted) and animate `BedProgress` from the old counts to the new.
Respect `prefers-reduced-motion`.

## 2. Daily goal ring around Toma

**Why:** sunny days reward showing up at all. A small daily target gives a reason to finish
one more session without becoming a streak to fear.

**What:** a thin ring around Toma on the garden screen fills as today's answers add up (for example 10
waterings or one new packet). When it closes, Toma cheers and today's sun in the week strip gets
a little sparkle. Goal size is a setting (off / light / normal).

**How:** derive "answers today" from item states' `lastReview` within the local day, so no new
synced data is needed. The setting goes in `settings` (merged by `updatedAt`).

## 3. Seasons in the patch

**Why:** the patch is the screen people see most; small changes keep it fresh over months.

**What:** the patch background follows the real season: cherry blossom petals drifting in spring,
cicada-summer sun, falling maple leaves in autumn, a dusting of snow and a *kotatsu* Toma in winter.
Optionally one limited seasonal variety a year (e.g. a winter "Snow White" cherry tomato) earned
by sunny days within that season.

**How:** season from `now` only (pure helper in `engine/`). Seasonal varieties would need a new
condition kind in `Variety['condition']`, plus validation in `validate-content.ts`. Older clients
must ignore unknown condition kinds rather than crash (`varieties()` already returns false for them).

## 4. Growth shown on each pot

**Why:** the bar under each locked pot is small and easy to miss on phones.

**What:** replace the bar with a soft circular fill drawn into the pot itself (the soil line
rises), or a ring around the name tag. Earned pots get a faint glow on the day they were earned.

**How:** `VarietyPlant.svelte` already takes `stage`; add a `progress` prop and draw it in the
SVG. Keep the text alternative in the button's `aria-label`.

## 5. Shareable harvest card

**Why:** sharing a cute picture is free word of mouth, and a nice milestone moment.

**What:** from the Basket, "Share my patch" makes a PNG: the patch, tomato total, sunny days and
the kana learned, with the tomaja wordmark. Uses the Web Share API where available, download
otherwise.

**How:** render an offscreen SVG (the art is already SVG) to a canvas and export it. No server
work. Must not include the garden name or anything that identifies the person.

## 6. Richer variety art

**Why:** collecting feels better when each prize looks distinct, not only recoloured.

**What:** per-variety details in `VarietyArt`/`VarietyPlant`: Black Krim's darker shoulders,
Brandywine's potato-leaf foliage, Green Zebra's stripes on the plant too, Momotaro's pink blush,
Golden Harvest with a tiny crown. Locked silhouettes stay mysterious.

**How:** keep the fixed viewBoxes (`0 0 64 64`, `0 0 80 100`) so callers do not change; add
cases keyed by variety id next to `variety-shape.ts`.

## 7. Night garden (dark mode)

**Why:** many people study in bed; a bright cream screen at midnight is harsh.

**What:** a dark theme presented as the garden at night: deep indigo background, fireflies
drifting over the patch, moon instead of sun in the week strip, Toma asleep after 22:00 with
a "zzz" (still tappable). Follows `prefers-color-scheme`, with an override in Settings.

**How:** add dark values for the tokens in `tokens.css` under a `[data-theme='night']` /
media query; check every stage colour in the catalogue still passes AA (the axe e2e test runs on
each screen, so add a dark-mode pass to it). Art colours that are hard-coded in SVGs (`Plant`,
`VarietyPlant`, `Toma`) need a few `currentColor`/CSS-variable hooks.
