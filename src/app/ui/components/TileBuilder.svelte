<script lang="ts">
  import { playTilePlace, playTileRemove } from '../../audio/sfx';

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

  function submit() {
    if (disabled || !chosen.length) return;
    onsubmit(chosen.map((i) => tiles[i]));
  }

  function onkeydown(e: KeyboardEvent) {
    if (disabled) return;
    if (e.key === 'Backspace' && chosen.length > 0) {
      e.preventDefault();
      remove(chosen.length - 1);
    } else if (e.key === 'Enter' && chosen.length > 0 && !(e.target instanceof HTMLButtonElement)) {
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
      <span class="hint muted">Tap tiles below in order</span>
    {/each}
  </div>
  <div class="pool" class:spaced role="group" aria-label="Tiles">
    {#each tiles as t, i}
      {@const used = chosen.includes(i)}
      <button class="tile" class:used lang="ja" disabled={used || disabled} onclick={() => add(i)}>{t}</button>
    {/each}
  </div>
  <button class="check" disabled={disabled || !chosen.length} onclick={submit}>Check</button>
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
  .pool {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    justify-content: center;
  }
  .tile {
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
  @media (hover: hover) {
    .tile:hover:not(:disabled) {
      border-color: var(--soil);
      background: #fffaf2;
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
  .check {
    min-height: 52px;
    border-radius: var(--radius-full);
    border: none;
    background: var(--leaf-strong);
    color: var(--white);
    font-weight: 800;
    font-size: var(--text-m);
    box-shadow: 0 4px 0 #1f532c;
    transition: transform 0.1s ease, box-shadow 0.1s ease, opacity 0.15s ease;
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
