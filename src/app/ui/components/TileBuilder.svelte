<script lang="ts">
  import { playTilePlace, playTileRemove } from '../../audio/sfx';
  import { isInteractiveTarget, shouldIgnoreShortcut } from '../keyboard';

  let {
    tiles,
    disabled = false,
    status = 'idle',
    spaced = false,
    onsubmit,
  }: {
    tiles: string[];
    disabled?: boolean;
    status?: 'idle' | 'right' | 'wrong';
    spaced?: boolean;
    onsubmit: (answer: string[]) => void;
  } = $props();

  // Indices into `tiles` in the order the learner tapped them.
  let chosen = $state<number[]>([]);
  $effect(() => {
    tiles;
    chosen = [];
  });

  function keyFor(i: number): string {
    if (i < 9) return String(i + 1);
    if (i === 9) return '0';
    return '';
  }

  function add(i: number) {
    if (disabled || chosen.includes(i)) return;
    playTilePlace();
    chosen = [...chosen, i];
  }

  function remove(pos: number) {
    if (disabled) return;
    playTileRemove();
    chosen = chosen.filter((_, p) => p !== pos);
  }

  function clearAll() {
    if (disabled || !chosen.length) return;
    playTileRemove();
    chosen = [];
  }

  function submit() {
    if (disabled || !chosen.length) return;
    onsubmit(chosen.map((i) => tiles[i]));
  }

  function onkeydown(e: KeyboardEvent) {
    if (disabled || shouldIgnoreShortcut(e)) return;
    if (e.key >= '1' && e.key <= '9') {
      const idx = Number(e.key) - 1;
      if (idx < tiles.length && !chosen.includes(idx)) {
        e.preventDefault();
        add(idx);
      }
      return;
    }
    if (e.key === '0' && tiles.length >= 10 && !chosen.includes(9)) {
      e.preventDefault();
      add(9);
      return;
    }
    if (e.key === 'Backspace' && chosen.length > 0) {
      e.preventDefault();
      if (e.shiftKey) clearAll();
      else remove(chosen.length - 1);
    } else if (e.key === 'Delete' && chosen.length > 0) {
      e.preventDefault();
      clearAll();
    } else if (e.key === 'Enter' && chosen.length > 0 && !isInteractiveTarget(e.target)) {
      e.preventDefault();
      submit();
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="builder">
  <div class="answer {status}" aria-live="polite" aria-label="Your answer">
    {#each chosen as i, pos (i)}
      <button class="tile placed" lang="ja" {disabled} onclick={() => remove(pos)} aria-label="Remove {tiles[i]}">{tiles[i]}</button>
    {:else}
      <span class="hint touch-hint muted">Tap tiles below in order</span>
      <span class="hint kbd-hint muted">Press 1–{Math.min(tiles.length, 9)} in order · ⌫ undo · ↵ check</span>
    {/each}
  </div>
  <div class="pool" class:spaced role="group" aria-label="Tiles">
    {#each tiles as t, i}
      {@const used = chosen.includes(i)}
      <button
        class="tile pool-tile"
        class:used
        lang="ja"
        data-key={keyFor(i) || undefined}
        aria-label={t}
        disabled={used || disabled}
        onclick={() => add(i)}>{t}</button
      >
    {/each}
  </div>
  <div class="check-bar">
    <button class="check" disabled={disabled || !chosen.length} onclick={submit}>
      Check
      <kbd class="kbd" aria-hidden="true">↵</kbd>
    </button>
  </div>
</div>

<style>
  .builder {
    display: grid;
    gap: var(--space-4);
  }
  .answer {
    min-height: 78px;
    border-radius: var(--radius-m);
    border: 2px dashed var(--soil);
    padding: var(--space-2) var(--space-3);
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    justify-content: center;
    background: var(--white);
    transition: background 0.2s ease, border-color 0.2s ease;
  }
  .answer.right {
    border-style: solid;
    border-color: var(--leaf);
    background: var(--leaf-soft);
  }
  .answer.wrong {
    border-style: solid;
    border-color: var(--tomato);
    background: var(--tomato-soft);
    animation: shake 0.36s ease;
  }
  .hint {
    font-size: var(--text-s);
    font-weight: 600;
  }
  .touch-hint {
    display: none;
  }
  .pool {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    justify-content: center;
  }
  .tile {
    position: relative;
    min-width: 52px;
    min-height: 52px;
    padding: 0 var(--space-3);
    border-radius: var(--radius-s);
    border: 2px solid var(--cream-deep);
    background: var(--white);
    font-size: 1.55rem;
    font-weight: 700;
    box-shadow: 0 3px 0 var(--cream-deep);
    transition: transform 0.1s ease, box-shadow 0.1s ease, border-color 0.15s ease, background 0.15s ease;
  }
  .pool-tile[data-key] {
    min-width: 60px;
    min-height: 56px;
    padding: 6px var(--space-3) 4px 24px;
  }
  .pool-tile[data-key]::before {
    content: attr(data-key);
    position: absolute;
    top: 4px;
    left: 5px;
    width: 18px;
    height: 18px;
    border-radius: 5px;
    border: 1.5px solid var(--cream-deep);
    background: var(--cream);
    display: grid;
    place-items: center;
    font-size: 0.68rem;
    font-weight: 700;
    color: var(--ink-soft);
    line-height: 1;
  }
  .pool-tile.used::before {
    opacity: 0;
  }
  @media (hover: hover) {
    .tile:hover:not(:disabled) {
      border-color: var(--soil);
      background: var(--cream);
    }
  }
  .tile:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 1px 0 var(--cream-deep);
  }
  .tile.placed {
    animation: pop 0.24s var(--spring);
    border-color: var(--sun);
    box-shadow: 0 3px 0 #e2b444;
  }
  .tile.used {
    background: var(--cream-deep);
    border-color: transparent;
    color: transparent;
    box-shadow: inset 0 2px 3px rgba(59, 47, 47, 0.08);
    opacity: 0.7;
  }
  .tile:disabled:not(.used) {
    opacity: 0.4;
    box-shadow: none;
  }
  /* Stays in view at the bottom of the session's scrolling area when there are many tiles. */
  .check-bar {
    position: sticky;
    bottom: 0;
    z-index: 5;
    display: grid;
    background: var(--cream);
    padding-bottom: max(var(--space-2), env(safe-area-inset-bottom));
  }
  .check {
    min-height: 52px;
    border-radius: var(--radius-full);
    border: none;
    background: var(--leaf-strong);
    color: var(--on-accent);
    font-weight: 800;
    font-size: var(--text-m);
    box-shadow: 0 4px 0 #1f532c;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    transition: transform 0.1s ease, box-shadow 0.1s ease, opacity 0.15s ease;
  }
  .kbd {
    font: inherit;
    font-size: 0.72rem;
    font-weight: 800;
    line-height: 1;
    min-width: 22px;
    height: 22px;
    padding: 0 6px;
    border-radius: 6px;
    display: inline-grid;
    place-items: center;
    background: rgba(0, 0, 0, 0.24);
    border: 1.5px solid rgba(255, 255, 255, 0.5);
    color: var(--on-accent);
  }
  .check:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 #1f532c;
  }
  .check:disabled {
    opacity: 0.4;
    box-shadow: none;
    cursor: default;
  }
  @media (hover: none) {
    .kbd-hint,
    .kbd,
    .pool-tile[data-key]::before {
      display: none;
    }
    .touch-hint {
      display: inline;
    }
    .pool-tile[data-key] {
      min-width: 52px;
      min-height: 52px;
      padding: 0 var(--space-3);
    }
  }
  @keyframes pop {
    from {
      transform: scale(0.76);
    }
  }
  @keyframes shake {
    0%,
    100% {
      transform: translateX(0);
    }
    20% {
      transform: translateX(-6px);
    }
    45% {
      transform: translateX(6px);
    }
    70% {
      transform: translateX(-4px);
    }
    88% {
      transform: translateX(3px);
    }
  }
</style>
