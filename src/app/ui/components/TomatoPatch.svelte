<!-- The home screen's centrepiece: one potted plant per variety, each growing towards its harvest. -->
<script lang="ts">
  import { growthStage, type VarietyGrowth } from '../../engine/rewards';
  import VarietyPlant from '../art/VarietyPlant.svelte';
  import { varietyHint } from '../varieties.svelte';

  let { growth, fresh = new Set(), onselect }: { growth: VarietyGrowth[]; fresh?: Set<string>; onselect: (g: VarietyGrowth) => void } = $props();
</script>

<ul class="patch">
  {#each growth as g, i (g.variety.id)}
    {@const v = g.variety}
    <li style:--i={i}>
      <button
        class="pot"
        class:earned={g.earned}
        class:fresh={fresh.has(v.id)}
        onclick={() => onselect(g)}
        aria-label={g.earned ? `${v.name}, harvested` : `Mystery variety: ${varietyHint(v.condition)}, ${g.have} of ${g.need}`}
      >
        {#if fresh.has(v.id)}<span class="new">New!</span>{/if}
        <span class="spot"><span class="sway"><VarietyPlant id={v.id} colour={v.colour} stage={growthStage(g.progress)} size={68} fresh={fresh.has(v.id)} /></span></span>
        <span class="tag">{g.earned ? v.name : '???'}</span>
        {#if !g.earned}
          <span class="meter" aria-hidden="true"><span style:width="{Math.max(g.progress * 100, 4)}%"></span></span>
        {/if}
      </button>
    </li>
  {/each}
</ul>

<style>
  .patch {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
    gap: var(--space-3) 0;
  }
  @media (min-width: 720px) {
    .patch {
      grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
    }
  }
  /* A wooden shelf under each row: every pot draws its piece, wide enough to meet its neighbours. */
  .spot {
    position: relative;
    display: block;
    isolation: isolate;
  }
  .spot::after {
    content: '';
    position: absolute;
    z-index: -1;
    left: -40%;
    right: -40%;
    bottom: -4px;
    height: 8px;
    background: var(--wood);
    box-shadow: 0 3px 0 var(--wood-edge);
  }
  .pot {
    position: relative;
    width: 100%;
    border: none;
    background: none;
    padding: var(--space-2) 0 var(--space-1);
    overflow: visible;
    display: grid;
    justify-items: center;
    gap: 10px;
    border-radius: var(--radius-m);
    transition: background 0.15s ease, transform 0.15s var(--spring);
  }
  @media (hover: hover) {
    .pot:hover {
      background: color-mix(in srgb, var(--white) 55%, transparent);
    }
    .pot:hover .sway {
      animation: sway 1.2s ease-in-out;
    }
  }
  .pot:active {
    transform: scale(0.96);
  }
  .sway {
    display: block;
    transform-origin: 50% 100%;
  }
  .fresh .sway {
    animation: sway 1.6s ease-in-out 3;
  }
  .tag {
    font-size: 0.78rem;
    font-weight: 800;
    line-height: 1.1;
    padding: 3px 9px;
    border-radius: 6px;
    background: var(--wood-tag);
    color: var(--wood-ink);
    box-shadow: 0 2px 0 var(--wood-edge);
    max-width: 100%;
    text-align: center;
  }
  .earned .tag {
    background: var(--white);
    color: var(--ink);
    box-shadow: 0 2px 0 var(--cream-deep);
  }
  .meter {
    width: 60%;
    height: 5px;
    border-radius: var(--radius-full);
    background: rgba(164, 118, 80, 0.22);
    overflow: hidden;
  }
  .meter span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--leaf);
  }
  .new {
    position: absolute;
    top: 2px;
    right: 6px;
    z-index: 1;
    font-size: 0.7rem;
    font-weight: 800;
    color: var(--on-accent);
    background: var(--tomato-strong);
    border-radius: var(--radius-full);
    padding: 2px 8px;
    transform: rotate(8deg);
    box-shadow: 0 2px 0 #95261c;
  }
  @keyframes sway {
    25% {
      transform: rotate(-3deg);
    }
    75% {
      transform: rotate(3deg);
    }
  }
</style>
