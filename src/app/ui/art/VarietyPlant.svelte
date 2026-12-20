<!--
  A collectable variety growing in a terracotta pot, in the logo's outlined style: it climbs from
  seed towards harvest as the variety's condition fills, and fruits in the variety's own colour and
  shape once earned. Fixed viewBox 0 0 80 100; replaceable art.
-->
<script lang="ts">
  import type { Stage } from '../../engine/stage';
  import Fruit from './Fruit.svelte';
  import { FLOWER, flowerPath, GOLD, LEAF, leafPath, OUTLINE, outlineWidth, POT, UNRIPE } from './ink';
  import { varietyDetail, varietyShape } from './variety-shape';

  let { id, colour, stage, size = 80, fresh = false }: { id: string; colour: string; stage: Stage; size?: number; fresh?: boolean } = $props();

  const ow = $derived(outlineWidth(size, 80));
  const shape = $derived(varietyShape(id));
  // Only an earned (ripe) variety shows its own details: growing plants stay a mystery.
  const detail = $derived(stage === 'ripe' ? varietyDetail(id) : {});
  const top = $derived({ seed: 70, sprout: 58, seedling: 44, flowering: 26, green: 16, ripe: 14 }[stage]);
  const fruitColour = $derived(stage === 'ripe' ? colour : UNRIPE.fill);
  // Where fruit hangs ([x, y] of the fruit's middle, and its scale from the 64-unit fruit art):
  // cherries come in trusses, big varieties fewer and lower.
  const fruit = $derived(
    shape === 'cherry'
      ? [[24, 37, 0.42], [56, 30, 0.42], [42, 55, 0.38]]
      : shape === 'flat'
        ? [[23, 42, 0.42], [57, 34, 0.42]]
        : [[23, 38, 0.42], [57, 31, 0.42], [41, 55, 0.38]],
  );
  /** The highest fruit, which wears the crown. */
  const topFruit = $derived(fruit.reduce((best, f, i) => (f[1] < fruit[best][1] ? i : best), 0));
  /** [x, y, angle, length] of each leaf, base on the stem. */
  const leaves = $derived(
    [
      [40, 64, -162, 18],
      [40, 59, -18, 18],
      [40, 47, -152, 16],
      [40, 42, -28, 16],
      [40, 30, -155, 13],
      [40, 26, -25, 13],
    ].filter(([, y]) => y > top + 3),
  );
  const leafWidth = $derived(detail.potatoLeaf ? 0.72 : 0.5);
  const stem = $derived(`M40 72 C 37 ${(72 + top) / 2 + 6}, 43 ${(72 + top) / 2 - 6}, 40 ${top}`);
</script>

<svg viewBox="0 0 80 100" width={size} height={size * 1.25} aria-hidden="true" class="vp" class:fresh stroke-linecap="round" stroke-linejoin="round">
  <!-- shadow -->
  <ellipse cx="40" cy="97.5" rx="20" ry="2.5" fill="#3b2f2f" opacity="0.08" />

  {#if stage !== 'seed'}
    <g class="plant">
      {#if stage !== 'sprout'}
        <!-- bamboo stake and a twist of twine -->
        <path d="M60 72 V{Math.max(top - 2, 12)}" stroke={OUTLINE} stroke-width={2.4 + ow * 2} />
        <path d="M60 72 V{Math.max(top - 2, 12)}" stroke="#ecd39f" stroke-width="2.4" />
        <path d="M58 {top + 14} q2 2.2 4 0" stroke="#b49565" stroke-width="1.3" fill="none" />
      {/if}
      <path d={stem} stroke={OUTLINE} stroke-width={3.2 + ow * 2} fill="none" />
      <path d={stem} stroke={LEAF.stem} stroke-width="3.2" fill="none" />
      {#each leaves as [x, y, a, len]}
        <g transform="translate({x} {y}) rotate({a})">
          <path d={leafPath(len, leafWidth)} fill={LEAF.fill} stroke={OUTLINE} stroke-width={ow} />
          <path d="M{len * 0.22} 0 H{len * 0.68}" stroke={LEAF.light} stroke-width={ow * 0.9} />
        </g>
      {/each}
      <!-- the growing tip: a pair of young leaves -->
      {#each stage === 'sprout' ? [-150, -30] : [-125, -55] as a}
        {@const len = stage === 'sprout' ? 15 : 10}
        <g transform="translate(40 {top + 1}) rotate({a})">
          <path d={leafPath(len, stage === 'sprout' ? 0.62 : 0.5)} fill={LEAF.fill} stroke={OUTLINE} stroke-width={ow} />
          <path d="M{len * 0.22} 0 H{len * 0.68}" stroke={LEAF.light} stroke-width={ow * 0.9} />
        </g>
      {/each}

      {#if stage === 'flowering'}
        {#each [[24, 36], [56, 30], [41, 50]] as [x, y]}
          <g transform="translate({x} {y})">
            <path d={flowerPath(6)} fill={FLOWER.fill} stroke={OUTLINE} stroke-width={ow} />
            <circle r="1.9" fill={FLOWER.centre} />
          </g>
        {/each}
      {:else if stage === 'green' || stage === 'ripe'}
        {#each fruit as [x, y, s], i (i)}
          <g transform="translate({x - 32 * s} {y - 38 * s}) scale({s})">
            <g class="fruit" style:animation-delay="{0.15 + i * 0.12}s">
              <Fruit {shape} colour={fruitColour} detail={detail.crown && i !== topFruit ? { ...detail, crown: false } : detail} ow={ow / s} />
            </g>
          </g>
        {/each}
      {/if}
      {#if detail.sparkle}
        <path d="M68 4 Q68.8 8.2 73 9 Q68.8 9.8 68 14 Q67.2 9.8 63 9 Q67.2 8.2 68 4Z" fill={GOLD.fill} stroke={OUTLINE} stroke-width={ow} />
      {/if}
    </g>
  {/if}

  <!-- pot -->
  <path d="M22.5 76 H57.5 L54.2 95.5 Q53.9 97.5 51.8 97.5 H28.2 Q26.1 97.5 25.8 95.5Z" fill={POT.fill} stroke={OUTLINE} stroke-width={ow} />
  <path d="M50.5 79 L48.2 94" stroke={POT.shade} stroke-width="2.6" />
  <rect x="19" y="68.5" width="42" height="9" rx="3.5" fill={POT.rim} stroke={OUTLINE} stroke-width={ow} />
  <path d="M23.5 71.5 H32" stroke={POT.light} stroke-width="2" />
  {#if stage === 'seed'}
    <ellipse cx="40" cy="68" rx="3.6" ry="2.4" fill="#c58d5f" stroke={OUTLINE} stroke-width={ow} />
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
