<!-- Full-screen frame for Planting and Watering: close button, progress bar, Toma. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { stop } from '../../audio/play';
  import { playTap } from '../../audio/sfx';
  import Toma, { type Mood } from '../art/Toma.svelte';
  import ProgressBar from './ProgressBar.svelte';
  import { shouldIgnoreShortcut } from '../keyboard';
  import { go } from '../router.svelte';

  let {
    progress,
    mood = 'idle',
    label,
    streak = 0,
    children,
  }: { progress: number; mood?: Mood; label: string; streak?: number; children: Snippet } = $props();

  $effect(() => {
    return () => stop();
  });

  function leave() {
    playTap();
    stop();
    go('garden');
  }

  function onkeydown(e: KeyboardEvent) {
    if (shouldIgnoreShortcut(e, { allowInInput: true })) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      leave();
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="shell">
  <header>
    <button class="close" aria-label="Leave and go back to the garden" title="Back to the garden (Esc)" onclick={leave}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
      </svg>
    </button>
    <ProgressBar value={progress} {label} />
    {#if streak >= 3}
      {#key streak}
        <span class="streak" aria-label="{streak} right in a row">
          <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
            <path d="M8.5 1.5C9.5 4.2 12 5.4 12 8.7a4 4 0 1 1-8 0c0-1.9 1-3.6 2.3-4.7-.1 1.3.4 2.2 1.1 2.6-.1-1.8.3-3.6 1.1-5.1z" fill="currentColor" />
          </svg>
          {streak}
        </span>
      {/key}
    {/if}
    <div class="toma"><Toma {mood} size={46} /></div>
  </header>
  <main>{@render children()}</main>
</div>

<style>
  .shell {
    max-width: var(--column);
    margin: 0 auto;
    padding: calc(var(--space-2) + env(safe-area-inset-top)) max(var(--space-4), env(safe-area-inset-right))
      calc(var(--space-5) + env(safe-area-inset-bottom)) max(var(--space-4), env(safe-area-inset-left));
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    overflow-x: clip;
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }
  .close {
    width: var(--tap);
    height: var(--tap);
    border: none;
    border-radius: var(--radius-full);
    background: none;
    color: var(--ink-soft);
    display: grid;
    place-items: center;
    flex: none;
    transition: background 0.15s ease, color 0.15s ease, transform 0.1s ease;
  }
  @media (hover: hover) {
    .close:hover {
      background: var(--cream-deep);
      color: var(--ink);
    }
  }
  .close:active {
    transform: scale(0.92);
  }
  .toma {
    flex: none;
  }
  .streak {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-weight: 800;
    font-size: var(--text-s);
    color: var(--on-accent);
    background: var(--tomato-strong);
    border-radius: var(--radius-full);
    padding: 3px 10px;
    box-shadow: 0 2px 0 #95261c;
    animation: bump 0.38s var(--spring);
  }
  @keyframes bump {
    from {
      transform: scale(1.45);
    }
  }
  main {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
</style>
