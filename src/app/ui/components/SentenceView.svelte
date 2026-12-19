<!--
  A Japanese sentence whose words explain themselves: hover (mouse), tap (touch) or focus
  (keyboard) a word to see its reading and meaning on the line underneath.
-->
<script lang="ts">
  import type { TileGloss } from '../../engine/sentence';

  let {
    tiles,
    glosses,
    blank,
    highlight,
    revealed = false,
    size = 'l',
  }: {
    tiles: string[];
    glosses: (TileGloss | null)[];
    /** Tile hidden behind a ？ until `revealed`. */
    blank?: number;
    /** Tile the question is about. */
    highlight?: number;
    revealed?: boolean;
    size?: 'l' | 's';
  } = $props();

  let active = $state<number | null>(null);
  $effect(() => {
    tiles;
    active = null;
  });

  const shown = $derived(active === null ? null : glosses[active]);
  const anyGloss = $derived(glosses.some(Boolean));

  /** Whether the word was already open when the pointer went down (focus opens it before the click). */
  let wasOpen: boolean | null = null;
  function down(e: PointerEvent, i: number) {
    wasOpen = e.pointerType === 'mouse' ? false : active === i;
  }
  function click(i: number) {
    // Mouse: hovering already shows it, so a click keeps it. Touch: tap toggles. Keyboard: toggles.
    const open = wasOpen ?? active === i;
    wasOpen = null;
    active = open ? null : i;
  }
  function enter(e: PointerEvent, i: number) {
    if (e.pointerType === 'mouse') active = i;
  }
  function leave(e: PointerEvent, i: number) {
    if (e.pointerType === 'mouse' && active === i) active = null;
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && active !== null) {
      e.stopPropagation();
      active = null;
    }
  }
</script>

<div class="sentence-view size-{size}">
  <p class="sentence" lang="ja">
    {#each tiles as t, i}
      {#if i === blank}
        <span class="tile blank" class:filled={revealed}>{revealed ? t : '？'}</span>
      {:else if glosses[i]}
        {@const g = glosses[i]!}
        <button
          type="button"
          class="tile word"
          class:grammar={g.grammar}
          class:highlight={i === highlight}
          class:active={active === i}
          aria-label="{t}: {g.romaji}, {g.en}"
          aria-pressed={active === i}
          onpointerenter={(e) => enter(e, i)}
          onpointerleave={(e) => leave(e, i)}
          onpointerdown={(e) => down(e, i)}
          onclick={() => click(i)}
          onfocus={() => wasOpen === null && (active = i)}
          onblur={() => active === i && (active = null)}
          {onkeydown}>{t}</button
        >
      {:else}
        <span class="tile" class:highlight={i === highlight}>{t}</span>
      {/if}
    {/each}
  </p>
  {#if anyGloss && (size === 'l' || shown)}
    <p class="gloss" aria-live="polite">
      {#if shown && active !== null}
        <span class="g-jp" lang="ja">{tiles[active]}</span>
        <span class="g-romaji">{shown.romaji}</span>
        <span class="g-en">{shown.en}</span>
      {:else}
        <span class="placeholder"><span class="touch">Tap</span><span class="mouse">Hover over</span> a word to see what it means</span>
      {/if}
    </p>
  {/if}
</div>

<style>
  .sentence-view {
    display: grid;
    gap: var(--space-2);
    justify-items: center;
    width: 100%;
  }
  .sentence {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: baseline;
    gap: 4px 6px;
    font-weight: 700;
    line-height: 1.35;
  }
  .size-l .sentence {
    font-size: clamp(22px, 6.6vw, 30px);
  }
  .size-s .sentence {
    font-size: var(--text-l);
    justify-content: flex-start;
  }
  .size-s {
    justify-items: start;
  }
  .tile {
    padding: 0 2px;
  }
  .word {
    font: inherit;
    color: inherit;
    background: none;
    border: none;
    border-bottom: 2px dotted var(--soil);
    border-radius: 4px 4px 0 0;
    cursor: help;
    min-height: 1.4em;
  }
  .word.grammar {
    border-bottom-color: var(--cream-deep);
    color: var(--ink-soft);
  }
  .word.active {
    background: var(--sun-soft);
    border-bottom-style: solid;
  }
  @media (hover: hover) {
    .word:hover {
      background: var(--sun-soft);
    }
  }
  .highlight,
  .word.highlight {
    color: var(--tomato-ink);
    border-bottom: 3px solid var(--tomato);
  }
  .blank {
    min-width: 1.6em;
    text-align: center;
    border-bottom: 3px solid var(--tomato);
    color: var(--tomato-ink);
  }
  .blank.filled {
    border-color: var(--leaf);
    color: var(--leaf-strong);
  }
  .gloss {
    min-height: 1.5em;
    font-size: var(--text-s);
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0 var(--space-2);
    color: var(--ink);
  }
  .size-s .gloss {
    justify-content: flex-start;
  }
  .g-jp {
    font-weight: 800;
  }
  .g-romaji {
    color: var(--ink-soft);
    font-weight: 700;
  }
  .g-en {
    font-weight: 700;
  }
  .g-en::before {
    content: '— ';
    color: var(--ink-soft);
  }
  .placeholder {
    color: var(--ink-soft);
  }
  .mouse {
    display: none;
  }
  @media (hover: hover) and (pointer: fine) {
    .mouse {
      display: inline;
    }
    .touch {
      display: none;
    }
  }
</style>
