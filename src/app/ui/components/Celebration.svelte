<!-- Full-screen moment for newly earned varieties: they are the garden's big rewards, so make them land. -->
<script lang="ts">
  import type { Variety } from '../../../shared/content-types';
  import { playComplete } from '../../audio/sfx';
  import VarietyArt from '../art/VarietyArt.svelte';
  import Button from './Button.svelte';

  let { varieties, ondone }: { varieties: Variety[]; ondone: () => void } = $props();
  let dialog: HTMLDialogElement;

  $effect(() => {
    dialog.showModal();
    playComplete();
  });

  const one = $derived(varieties.length === 1 ? varieties[0] : null);
  // Little tomatoes that burst out from behind the art.
  const bits = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const d = 110 + (i % 3) * 26;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8, s: 10 + (i % 4) * 4, c: ['#e5493a', '#ffc94d', '#f59a23', '#4c9a5b'][i % 4] };
  });
</script>

<dialog bind:this={dialog} class="celebrate" aria-labelledby="celebrate-title" onclose={ondone}>
  <div class="stage" aria-hidden="true">
    <div class="rays"></div>
    {#each bits as b, i}
      <span class="bit" style:--x="{b.x}px" style:--y="{b.y}px" style:width="{b.s}px" style:height="{b.s}px" style:background={b.c} style:animation-delay="{0.1 + i * 0.03}s"></span>
    {/each}
    {#if one}
      <div class="art"><VarietyArt id={one.id} colour={one.colour} size={148} /></div>
    {:else}
      <div class="art many">
        {#each varieties.slice(0, 6) as v, i}
          <span style:animation-delay="{i * 0.08}s"><VarietyArt id={v.id} colour={v.colour} size={68} /></span>
        {/each}
      </div>
    {/if}
  </div>
  <p class="kicker">{one ? 'A new variety ripened!' : `${varieties.length} new varieties ripened!`}</p>
  {#if one}
    <h2 id="celebrate-title">{one.name}</h2>
    <p class="trivia">{one.trivia}</p>
  {:else}
    <h2 id="celebrate-title" class="sr-only">New varieties</h2>
    <ul class="names">
      {#each varieties as v}<li>{v.name}</li>{/each}
    </ul>
  {/if}
  <form method="dialog" class="actions">
    <Button type="submit" wide>Add to my patch</Button>
  </form>
</dialog>

<style>
  .celebrate {
    border: none;
    border-radius: 28px;
    background: var(--white);
    color: var(--ink);
    width: min(92vw, 420px);
    padding: var(--space-5) var(--space-5) var(--space-5);
    text-align: center;
    overflow: hidden;
    box-shadow: 0 20px 60px rgba(59, 47, 47, 0.25);
  }
  .celebrate[open] {
    animation: in 0.5s var(--spring);
  }
  .celebrate::backdrop {
    background: radial-gradient(circle at 50% 40%, rgba(255, 201, 77, 0.35), rgba(59, 47, 47, 0.55));
  }
  .stage {
    position: relative;
    height: 200px;
    display: grid;
    place-items: center;
  }
  .rays {
    position: absolute;
    width: 360px;
    height: 360px;
    border-radius: 50%;
    background: repeating-conic-gradient(from 0deg, var(--sun-soft) 0 12deg, transparent 12deg 24deg);
    mask: radial-gradient(circle, #000 30%, transparent 68%);
    animation: spin 18s linear infinite;
  }
  .art {
    position: relative;
    animation: bounce 0.7s var(--spring) 0.05s backwards;
    filter: drop-shadow(0 8px 10px rgba(59, 47, 47, 0.15));
  }
  .art.many {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-1);
    max-width: 260px;
    animation: none;
  }
  .art.many span {
    animation: bounce 0.6s var(--spring) backwards;
  }
  .bit {
    position: absolute;
    border-radius: 50%;
    opacity: 0;
    animation: burst 1.1s cubic-bezier(0.2, 0.7, 0.3, 1) forwards;
  }
  .kicker {
    font-weight: 800;
    font-size: var(--text-s);
    color: var(--tomato-ink);
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  h2 {
    font-size: 1.9rem;
    margin: var(--space-1) 0 var(--space-2);
  }
  .names {
    list-style: none;
    margin: var(--space-3) 0 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-2);
  }
  .names li {
    font-weight: 800;
    background: var(--cream);
    border-radius: var(--radius-full);
    padding: 4px 14px;
  }
  .trivia {
    color: var(--ink-soft);
    font-weight: 600;
    max-width: 34ch;
    margin: 0 auto;
  }
  .actions {
    margin-top: var(--space-5);
    display: grid;
  }
  @keyframes in {
    from {
      transform: scale(0.85) translateY(20px);
      opacity: 0;
    }
  }
  @keyframes bounce {
    from {
      transform: scale(0.2) rotate(-20deg);
      opacity: 0;
    }
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  @keyframes burst {
    0% {
      opacity: 1;
      transform: translate(0, 0) scale(0.4);
    }
    70% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translate(var(--x), var(--y)) scale(1);
    }
  }
</style>
