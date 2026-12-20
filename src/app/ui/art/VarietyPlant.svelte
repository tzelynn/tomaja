<!--
  A collectable variety growing in a terracotta pot: it climbs from seed towards harvest as the
  variety's condition fills, and fruits in the variety's own colour and shape once earned.
  Fixed viewBox 0 0 80 100; replaceable art.
-->
<script lang="ts">
  import type { Stage } from '../../engine/stage';
  import { varietyDetail, varietyShape } from './variety-shape';

  let { id, colour, stage, size = 80, fresh = false }: { id: string; colour: string; stage: Stage; size?: number; fresh?: boolean } = $props();

  const shape = $derived(varietyShape(id));
  // Only an earned (ripe) variety shows its own details: growing plants stay a mystery.
  const detail = $derived(stage === 'ripe' ? varietyDetail(id) : {});
  const top = $derived({ seed: 70, sprout: 58, seedling: 44, flowering: 26, green: 16, ripe: 14 }[stage]);
  const fruitFill = $derived(stage === 'ripe' ? colour : '#a9d06a');
  // Where fruit hangs: cherries come in clusters, big varieties fewer and lower.
  const fruit = $derived(
    shape === 'cherry'
      ? [[27, 30], [33, 35], [51, 24], [56, 30], [36, 50], [44, 54]]
      : shape === 'flat'
        ? [[28, 36], [52, 30]]
        : [[27, 34], [53, 27], [38, 51]],
  );
  /** The highest fruit, which wears the crown. */
  const topFruit = $derived(fruit.reduce((best, f, i) => (f[1] < fruit[best][1] ? i : best), 0));
  const leaves = $derived(
    [
      [31, 64, -28, 7],
      [49, 61, 28, 7],
      [30, 52, -20, 6.5],
      [50, 47, 22, 6.5],
      [30, 38, -24, 6],
      [51, 34, 26, 6],
      [33, 24, -18, 5.5],
      [48, 20, 20, 5.5],
    ].filter(([, y]) => y > top + 2),
  );
</script>

<svg viewBox="0 0 80 100" width={size} height={size * 1.25} aria-hidden="true" class="vp" class:fresh>
  <!-- shadow -->
  <ellipse cx="40" cy="97.5" rx="20" ry="2.5" fill="#3b2f2f" opacity="0.08" />

  {#if stage !== 'seed'}
    <g class="plant">
      {#if stage !== 'sprout'}
        <!-- bamboo stake and a twist of twine -->
        <path d="M57 72 V{Math.max(top - 2, 12)}" stroke="#d9bd84" stroke-width="2.4" stroke-linecap="round" />
        <path d="M55.5 {top + 14} q2 2 3 0" stroke="#b49565" stroke-width="1.2" fill="none" />
      {/if}
      <path d="M40 72 C 37 {(72 + top) / 2 + 6}, 44 {(72 + top) / 2 - 6}, 40 {top}" stroke="#3a7a47" stroke-width="3" fill="none" stroke-linecap="round" />
      {#each leaves as [x, y, r, rx]}
        {#if detail.potatoLeaf}
          <!-- potato leaf: broad and smooth, no serrated midrib -->
          <ellipse cx={x} cy={y} rx={rx * 1.05} ry={rx * 0.78} fill="#4c9a5b" transform="rotate({r} {x} {y})" />
        {:else}
          <ellipse cx={x} cy={y} {rx} ry={rx * 0.55} fill="#4c9a5b" transform="rotate({r} {x} {y})" />
          <path d="M{x - rx * 0.6} {y} h{rx * 1.2}" stroke="#3a7a47" stroke-width="0.8" opacity="0.6" transform="rotate({r} {x} {y})" />
        {/if}
      {/each}
      {#if stage === 'sprout'}
        <ellipse cx="34" cy={top} rx="6" ry="3.4" fill="#5aab69" transform="rotate(-25 34 {top})" />
        <ellipse cx="46" cy={top} rx="6" ry="3.4" fill="#5aab69" transform="rotate(25 46 {top})" />
      {:else}
        <ellipse cx="36" cy={top + 1} rx="5" ry="2.8" fill="#5aab69" transform="rotate(-35 36 {top + 1})" />
        <ellipse cx="44" cy={top + 1} rx="5" ry="2.8" fill="#5aab69" transform="rotate(35 44 {top + 1})" />
      {/if}

      {#if stage === 'flowering'}
        {#each [[29, 33], [52, 28], [40, 22]] as [x, y]}
          <g transform="translate({x} {y})">
            {#each [0, 72, 144, 216, 288] as r}
              <ellipse cx="0" cy="-2.6" rx="1.6" ry="2.6" fill="#ffc94d" transform="rotate({r})" />
            {/each}
            <circle r="1.4" fill="#f59a23" />
          </g>
        {/each}
      {:else if stage === 'green' || stage === 'ripe'}
        {#each fruit as [x, y], i (i)}
          <g transform="translate({x} {y})"><g class="fruit" style:animation-delay="{0.15 + i * 0.12}s">
            <path d="M0 -9 V-6" stroke="#3a7a47" stroke-width="1.2" />
            {#if shape === 'cherry'}
              <circle r="4.4" fill={fruitFill} />
              <circle cx="-1.4" cy="-1.4" r="1.1" fill="#fff" opacity="0.55" />
            {:else if shape === 'oblong'}
              {#if detail.pointed}
                <path d="M0 -7 C3.4 -7 5 -3.5 5 0 C5 3.6 2.6 6.2 0 8 C-2.6 6.2 -5 3.6 -5 0 C-5 -3.5 -3.4 -7 0 -7Z" fill={fruitFill} />
              {:else}
                <ellipse rx="5" ry="7" fill={fruitFill} />
              {/if}
              <ellipse cx="-2" cy="-2" rx="1.1" ry="2" fill="#fff" opacity="0.5" />
            {:else if shape === 'flat'}
              <path d="M-9 1 q0 -7 9 -7 q9 0 9 7 q0 7 -9 7 q-9 0 -9 -7z" fill={fruitFill} />
              <path d="M-4 -5 q-2 6 0 12 M4 -5 q2 6 0 12" stroke="#000" opacity="0.08" stroke-width="1.2" fill="none" />
              <ellipse cx="-5" cy="-1" rx="1.6" ry="1.1" fill="#fff" opacity="0.5" />
            {:else if shape === 'pear'}
              <path d="M0 -7 c-2.5 0 -3 2.5 -3 4.5 c0 2 -3.5 3.5 -3.5 7 c0 3 2.8 4.5 6.5 4.5 s6.5 -1.5 6.5 -4.5 c0 -3.5 -3.5 -5 -3.5 -7 c0 -2 -0.5 -4.5 -3 -4.5z" fill={fruitFill} />
              <ellipse cx="-2.6" cy="3" rx="1" ry="1.8" fill="#fff" opacity="0.5" />
            {:else}
              <circle r="6.5" fill={fruitFill} />
              {#if detail.shoulders}
                <path d="M-6 -2.5 A6.5 6.5 0 0 1 6 -2.5 Q0 -4.6 -6 -2.5Z" fill="#2f3a1a" opacity="0.55" />
              {/if}
              {#if detail.crease}
                <path d="M1 -5.5 q2.6 3 1.2 11.6" stroke="#b8323a" stroke-width="1" fill="none" stroke-linecap="round" opacity="0.4" />
              {/if}
              {#if detail.stripes}
                <path d="M-3 -5 q2 5 0 10 M2 -6 q2 6 0 12" stroke="#e8e36a" stroke-width="1.2" fill="none" opacity="0.85" />
              {/if}
              <ellipse cx="-2.4" cy="-2.2" rx="1.4" ry="1.8" fill="#fff" opacity="0.5" />
            {/if}
            <path d="M0 -6.5 l-2.6 -0.8 l1.6 1.6 l-2.2 0.9 l3.2 -0.2 l0 1.6 l0 -1.6 l3.2 0.2 l-2.2 -0.9 l1.6 -1.6z" fill="#3a7a47" />
            {#if detail.crown && i === topFruit}
              <path d="M-4 -10 L-3.4 -15 L-1.5 -12.8 L0 -16.2 L1.5 -12.8 L3.4 -15 L4 -10Z" fill="#ffd257" stroke="#a8740f" stroke-width="0.8" stroke-linejoin="round" />
            {/if}
          </g></g>
        {/each}
      {/if}
      {#if detail.sparkle}
        <path d="M66 6 Q66.8 10.2 71 11 Q66.8 11.8 66 16 Q65.2 11.8 61 11 Q65.2 10.2 66 6Z" fill="#ffd257" stroke="#c98a12" stroke-width="0.8" stroke-linejoin="round" />
      {/if}
    </g>
  {/if}

  <!-- pot -->
  <path d="M22 76 H58 L54.5 96 Q54 97.5 52.5 97.5 H27.5 Q26 97.5 25.5 96Z" fill="#cf6a43" />
  <path d="M25 80 H55 L54.4 83.5 H25.6Z" fill="#b9573a" opacity="0.6" />
  <rect x="19" y="69" width="42" height="9" rx="3" fill="#e07d52" />
  <rect x="21" y="70.5" width="12" height="2" rx="1" fill="#fff" opacity="0.3" />
  <ellipse cx="40" cy="70.4" rx="17.5" ry="2.2" fill="#6b4a35" />
  {#if stage === 'seed'}
    <ellipse cx="40" cy="69.6" rx="3.2" ry="2.1" fill="#8a5a3b" />
    <path d="M38.6 69 q1.4 -1 2.8 0" stroke="#b78560" stroke-width="0.8" fill="none" stroke-linecap="round" />
  {/if}
</svg>

<style>
  .vp {
    display: block;
    overflow: visible;
  }
  .plant {
    transform-origin: 40px 72px;
  }
  .fruit {
    transform-box: fill-box;
    transform-origin: 50% 0;
  }
  .fresh .fruit {
    animation: pop 0.6s var(--spring) backwards;
  }
  @keyframes pop {
    from {
      transform: scale(0);
    }
  }
</style>
