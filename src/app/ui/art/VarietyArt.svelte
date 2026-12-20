<!-- One collectable tomato variety. Fixed viewBox 0 0 64 64; replaceable art. -->
<script lang="ts">
  import { varietyDetail, varietyShape } from './variety-shape';
  let { id, colour, size = 64, locked = false }: { id: string; colour: string; size?: number; locked?: boolean } = $props();
  const shape = $derived(varietyShape(id));
  // Locked varieties keep a plain silhouette: their details are part of the reveal.
  const detail = $derived(locked ? {} : varietyDetail(id));
  const fill = $derived(locked ? '#e7dccb' : colour);
</script>

<svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
  {#if shape === 'cherry'}
    <path d="M24 20 q6 -10 10 -12 M40 22 q-2 -10 -6 -14" stroke="#3a7a47" stroke-width="2" fill="none" />
    <circle cx="22" cy="38" r="13" fill={fill} />
    <circle cx="43" cy="40" r="12" fill={fill} />
    {#if !locked}<circle cx="18" cy="33" r="3" fill="#fff" opacity="0.5" /><circle cx="39" cy="35" r="2.7" fill="#fff" opacity="0.5" />{/if}
  {:else if shape === 'pear'}
    <path d="M32 12 c-6 0 -8 6 -8 12 c0 6 -10 10 -10 22 c0 9 8 14 18 14 s18 -5 18 -14 c0 -12 -10 -16 -10 -22 c0 -6 -2 -12 -8 -12z" fill={fill} />
    {#if !locked}<ellipse cx="24" cy="42" rx="3" ry="5" fill="#fff" opacity="0.45" />{/if}
  {:else if shape === 'oblong'}
    {#if detail.pointed}
      <path d="M32 16 C43 16 49 27 49 38 C49 49 41 57 32 61.5 C23 57 15 49 15 38 C15 27 21 16 32 16Z" fill={fill} />
    {:else}
      <ellipse cx="32" cy="38" rx="17" ry="22" fill={fill} />
    {/if}
    {#if !locked}<ellipse cx="24" cy="30" rx="3" ry="6" fill="#fff" opacity="0.45" />{/if}
  {:else if shape === 'flat'}
    <path d="M8 38 q0 -18 24 -18 q24 0 24 18 q0 18 -24 18 q-24 0 -24 -18z" fill={fill} />
    <path d="M20 22 q-4 16 0 32 M44 22 q4 16 0 32 M32 20 v36" stroke="#000" opacity="0.08" stroke-width="2" fill="none" />
    {#if !locked}<ellipse cx="18" cy="32" rx="4" ry="3" fill="#fff" opacity="0.45" />{/if}
  {:else}
    <circle cx="32" cy="38" r="21" fill={fill} />
    {#if detail.shoulders}
      <path d="M12.6 30 A21 21 0 0 1 51.4 30 Q32 24 12.6 30Z" fill="#2f3a1a" opacity="0.55" />
    {/if}
    {#if detail.crease}
      <path d="M35 20 q8 9 4 37" stroke="#b8323a" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="0.35" />
    {/if}
    {#if detail.stripes}
      <path d="M18 26 q8 12 2 26 M30 18 q6 16 0 40 M44 22 q-4 14 2 30" stroke="#e8e36a" stroke-width="2.5" fill="none" opacity="0.8" />
    {/if}
    {#if !locked}<ellipse cx="23" cy="30" rx="4" ry="5" fill="#fff" opacity="0.45" />{/if}
  {/if}
  {#if shape !== 'cherry'}
    <path d="M32 18 l-8 -3 l5 5 l-8 2 l9 1 l-3 5 l5 -4 l5 4 l-3 -5 l9 -1 l-8 -2 l5 -5z" fill={locked ? '#d8ccb8' : '#4c9a5b'} />
  {/if}
  {#if detail.crown}
    <path d="M24.5 13 L25.5 5.5 L29 9 L32 3.5 L35 9 L38.5 5.5 L39.5 13Z" fill="#ffd257" stroke="#a8740f" stroke-width="1.2" stroke-linejoin="round" />
    <circle cx="32" cy="9.5" r="1.3" fill="#e5493a" />
  {/if}
  {#if detail.sparkle}
    <path d="M52 8 Q53 13.5 58.5 14.5 Q53 15.5 52 21 Q51 15.5 45.5 14.5 Q51 13.5 52 8Z" fill="#ffd257" stroke="#c98a12" stroke-width="1" stroke-linejoin="round" />
  {/if}
  {#if locked}
    <text x="32" y="44" text-anchor="middle" font-size="16" font-weight="800" fill="#a8977f">?</text>
  {/if}
</svg>
