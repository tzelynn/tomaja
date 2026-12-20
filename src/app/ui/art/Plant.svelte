<!--
  A plant at one growth stage, drawn like the logo: pastel fills inside one dark rounded outline,
  a pale highlight on the lit side. Self-contained SVG with a fixed viewBox (0 0 64 64), shown
  anywhere from 20px (catalogue sprigs) to 56px; small sizes drop the highlights to stay legible.
-->
<script lang="ts">
  import type { Stage } from '../../engine/stage';
  import { calyxPath, FLOWER, flowerPath, LEAF, leafPath, OUTLINE, outlineWidth, SOIL, TOMATO, UNRIPE, WILT } from './ink';

  let { stage, wilting = false, size = 64, label }: { stage: Stage; wilting?: boolean; size?: number; label?: string } = $props();

  const ow = $derived(outlineWidth(size, 64));
  const detailed = $derived(size >= 28);
  const leaf = $derived(wilting ? WILT : LEAF);
  const top = $derived(stage === 'sprout' ? 41 : stage === 'seedling' ? 27 : 12);

  /** [x, y, angle, length] of each leaf, base on the stem. Left leaves point past 90°. */
  const leaves = $derived.by(() => {
    if (stage === 'sprout') return [[32, 42, -150, 15], [32, 42, -30, 15]];
    const all = [
      [32, 46, -165, 17],
      [32, 42, -15, 17],
      [32, 32, -150, 15],
      [32, 28, -30, 15],
      [32, 20, -155, 12],
      [32, 17, -25, 12],
    ];
    return all.filter(([, y]) => y > top + 3).concat([[32, top + 1, -125, 9], [32, top + 1, -55, 9]]);
  });

  /** Fruit [x, y, r], hanging either side of the stem. */
  const fruit = [
    [17, 28, 8.5],
    [47, 23, 8],
    [39, 41, 7],
  ];
  const fruitInk = $derived(stage === 'ripe' ? TOMATO : UNRIPE);

  /** An arc of a circle of radius r between two angles (degrees, 0 = right, clockwise). */
  function arc(r: number, from: number, to: number): string {
    const p = (a: number) => `${(Math.cos((a * Math.PI) / 180) * r).toFixed(2)} ${(Math.sin((a * Math.PI) / 180) * r).toFixed(2)}`;
    return `M${p(from)} A${r} ${r} 0 0 1 ${p(to)}`;
  }
</script>

<svg
  viewBox="0 0 64 64"
  width={size}
  height={size}
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
  class="plant"
  class:wilting
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <!-- soil mound -->
  <path d="M8 58 Q10 48 32 47.5 Q54 48 56 58Z" fill={SOIL.fill} stroke={OUTLINE} stroke-width={ow} />
  {#if detailed}
    <path d="M16 54 q5 -2.4 10 -1.8 M39 52.5 q4 0.2 7.5 1.8" stroke={SOIL.shade} stroke-width={ow * 0.9} fill="none" />
  {/if}

  {#if stage === 'seed'}
    <g transform="translate(32 46.5) rotate(-24)">
      <ellipse rx="6" ry="4" fill="#c58d5f" stroke={OUTLINE} stroke-width={ow} />
      {#if detailed}<path d="M-2.6 -1 q1.6 -1.3 3.6 -1.1" stroke="#ecc39c" stroke-width={ow * 0.9} fill="none" />{/if}
    </g>
  {:else}
    <g class="body">
      <!-- stem: an outline stroke under the green one -->
      <path d="M32 49 C 31 {(49 + top) / 2 + 4}, 33.5 {(49 + top) / 2 - 4}, 32 {top}" stroke={OUTLINE} stroke-width={3 + ow * 2} fill="none" />
      <path d="M32 49 C 31 {(49 + top) / 2 + 4}, 33.5 {(49 + top) / 2 - 4}, 32 {top}" stroke={leaf.stem} stroke-width="3" fill="none" />
      {#each leaves as [x, y, a, len]}
        <g transform="translate({x} {y}) rotate({a})">
          <path d={leafPath(len, stage === 'sprout' ? 0.6 : 0.5)} fill={leaf.fill} stroke={OUTLINE} stroke-width={ow} />
          {#if detailed}<path d="M{len * 0.22} 0 H{len * 0.68}" stroke={leaf.light} stroke-width={ow * 0.9} />{/if}
        </g>
      {/each}

      {#if stage === 'flowering'}
        {#each [[17, 26], [47, 21], [39, 38]] as [x, y]}
          <g transform="translate({x} {y})">
            <path d={flowerPath(6.4)} fill={FLOWER.fill} stroke={OUTLINE} stroke-width={ow} />
            <circle r="2" fill={FLOWER.centre} />
          </g>
        {/each}
      {:else if stage === 'green' || stage === 'ripe'}
        {#each fruit as [x, y, r]}
          <g transform="translate({x} {y})">
            <path d="M0 {-r} V{-r - 3}" stroke={OUTLINE} stroke-width={1.6 + ow * 2} />
            <path d="M0 {-r} V{-r - 3}" stroke={LEAF.stem} stroke-width="1.6" />
            <circle {r} fill={fruitInk.fill} stroke={OUTLINE} stroke-width={ow} />
            {#if detailed}
              <path d={arc(r * 0.64, 15, 105)} stroke={fruitInk.shade} stroke-width={r * 0.26} fill="none" />
              <path d={arc(r * 0.6, 200, 250)} stroke={fruitInk.light} stroke-width={r * 0.22} fill="none" />
            {/if}
            <path d={calyxPath(r * 0.75)} transform="translate(0 {-r * 0.82})" fill={LEAF.fill} stroke={OUTLINE} stroke-width={ow * 0.85} />
          </g>
        {/each}
      {/if}
    </g>
  {/if}
  {#if wilting}
    <path d="M52 15 Q56 21 54.5 23.5 Q52 26 49.5 23.5 Q48 21 52 15Z" fill="#9fd8ee" stroke={OUTLINE} stroke-width={ow} />
  {/if}
</svg>

<style>
  .plant {
    display: block;
    overflow: visible;
  }
  .body {
    transform-origin: 32px 49px;
    transition: transform 0.4s var(--spring);
  }
  .wilting .body {
    transform: rotate(8deg) scaleY(0.94);
  }
</style>
