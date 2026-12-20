<!-- One collectable tomato variety, in the logo's outlined style. Fixed viewBox 0 0 64 64; replaceable art. -->
<script lang="ts">
  import Fruit from './Fruit.svelte';
  import { GOLD, OUTLINE, outlineWidth } from './ink';
  import { varietyDetail, varietyShape } from './variety-shape';

  let { id, colour, size = 64, locked = false }: { id: string; colour: string; size?: number; locked?: boolean } = $props();
  const shape = $derived(varietyShape(id));
  // Locked varieties keep a plain silhouette: their details are part of the reveal.
  const detail = $derived(locked ? {} : varietyDetail(id));
  const ow = $derived(outlineWidth(size, 64));
</script>

<svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" class="va">
  <ellipse cx="32" cy="61.5" rx="17" ry="2" fill="#3b2f2f" opacity="0.08" />
  <Fruit {shape} {colour} {detail} {locked} {ow} />
  {#if detail.sparkle}
    <path d="M52 8 Q53 13.5 58.5 14.5 Q53 15.5 52 21 Q51 15.5 45.5 14.5 Q51 13.5 52 8Z" fill={GOLD.fill} stroke={OUTLINE} stroke-width={ow} stroke-linejoin="round" />
  {/if}
</svg>

<style>
  .va {
    display: block;
    overflow: visible;
  }
</style>
