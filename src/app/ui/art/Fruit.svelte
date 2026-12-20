<!--
  One variety's fruit, drawn like the logo: a pastel body inside a dark rounded outline, a deeper
  crescent of shade on the lower right and a pale highlight stroke on the upper left. An SVG
  group in a 0 0 64 64 box (body centred near 32,38, stalk at the top): VarietyArt shows it whole,
  VarietyPlant hangs scaled-down copies of it on the vine. `ow` is the outline width in those units.
-->
<script lang="ts">
  import { calyxPath, GOLD, LEAF, LOCKED, OUTLINE, tints } from './ink';
  import type { FruitShape, VarietyDetail } from './variety-shape';

  let {
    shape,
    colour,
    detail = {},
    locked = false,
    ow,
  }: { shape: FruitShape; colour: string; detail?: VarietyDetail; locked?: boolean; ow: number } = $props();

  const uid = $props.id();
  const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

  /** Body outlines, the highlight strokes and where each calyx sits ([x, y, size]). */
  const geo = $derived.by((): { bodies: string[]; lights: string[]; calyx: [number, number, number][] } => {
    switch (shape) {
      case 'cherry':
        return {
          bodies: [circle(22, 40, 12.5), circle(43, 42, 11.5)],
          lights: ['M14.5 37 Q15.5 32 19.5 29.5', 'M36 39.5 Q37 35 40.5 33'],
          calyx: [[22, 28.5, 6.5], [43, 31.5, 6]],
        };
      case 'pear':
        return {
          bodies: ['M32 14 C26 14 24.5 20 24.5 25 C24.5 31 14 34 14 45 C14 54 22 59 32 59 S50 54 50 45 C50 34 39.5 31 39.5 25 C39.5 20 38 14 32 14Z'],
          lights: ['M20.5 43 Q20.5 37.5 24.5 34'],
          calyx: [[32, 15.5, 8]],
        };
      case 'oblong':
        return {
          bodies: [
            detail.pointed
              ? 'M32 16 C43 16 49 27 49 38 C49 49 41 57 32 61.5 C23 57 15 49 15 38 C15 27 21 16 32 16Z'
              : 'M32 16 C42 16 49 26 49 38 C49 51 42 60 32 60 C22 60 15 51 15 38 C15 26 22 16 32 16Z',
          ],
          lights: ['M21 38 Q21 28 26.5 22.5'],
          calyx: [[32, 18, 10]],
        };
      case 'flat':
        return {
          bodies: ['M32 21 C40 21 44 23.5 49 25 C55 27 58 32 58 38.5 C58 47 50 56 32 56 C14 56 6 47 6 38.5 C6 32 9 27 15 25 C20 23.5 24 21 32 21Z'],
          lights: ['M12.5 35 Q14.5 29 20.5 26.5'],
          calyx: [[32, 23, 12]],
        };
      default:
        return { bodies: [circle(32, 38, 21)], lights: ['M16.5 36 Q17.5 27 25 21.5'], calyx: [[32, 19.5, 12]] };
    }
  });

  const fill = $derived(locked ? LOCKED.fill : colour);
  const tint = $derived(locked ? { shade: '#e2d4bf', light: '' } : tints(colour));
  const line = $derived(locked ? LOCKED.line : OUTLINE);
  const green = $derived(locked ? '#d8ccb8' : LEAF.fill);
  const stalk = $derived(locked ? '#d8ccb8' : LEAF.stem);
  /** The stalk the fruit hangs from: one for each cherry, joining at the top. */
  const stalks = $derived(shape === 'cherry' ? ['M22 29 Q23.5 16 32 9', 'M43 32 Q41 18 32 9'] : [`M32 ${geo.calyx[0][1]} Q32.5 ${geo.calyx[0][1] - 6} 36.5 ${geo.calyx[0][1] - 8}`]);
</script>

<g stroke-linecap="round" stroke-linejoin="round">
  <defs>
    <clipPath id="{uid}-clip">
      {#each geo.bodies as d}<path {d} />{/each}
    </clipPath>
  </defs>
  {#each stalks as d}
    <path {d} stroke={line} stroke-width={3 + ow * 2} fill="none" />
    <path {d} stroke={stalk} stroke-width="3" fill="none" />
  {/each}
  {#each geo.bodies as d}<path {d} fill={fill} />{/each}
  <g clip-path="url(#{uid}-clip)" fill="none">
    {#if detail.shoulders}
      <ellipse cx="32" cy="21" rx="26" ry="11" fill="#3d2a1a" opacity="0.4" />
    {/if}
    {#if detail.stripes}
      <path d="M18 24 q8 12 2 30 M30 16 q6 16 0 44 M44 20 q-4 14 2 34" stroke="#eef07a" stroke-width="2.6" opacity="0.85" />
    {/if}
    <!-- shade: each body's own outline, nudged up-left, shows as a crescent along the lower right -->
    {#each geo.bodies as d}<path {d} transform="translate(-4 -4.5)" stroke={tint.shade} stroke-width="9" />{/each}
    {#if detail.crease}
      <path d="M36 20 q8 9 4 37" stroke={tint.shade} stroke-width="2.4" />
    {/if}
  </g>
  {#each geo.bodies as d}<path {d} fill="none" stroke={line} stroke-width={ow} />{/each}
  {#if !locked}
    {#each geo.lights as d}<path {d} stroke={tint.light} stroke-width="3.4" fill="none" />{/each}
  {/if}
  {#each geo.calyx as [x, y, s]}
    <path d={calyxPath(s)} transform="translate({x} {y})" fill={green} stroke={line} stroke-width={ow} />
  {/each}
  {#if detail.crown}
    <path d="M24.5 13 L25.5 5 L29 8.5 L32 3 L35 8.5 L38.5 5 L39.5 13Z" fill={GOLD.fill} stroke={OUTLINE} stroke-width={ow} />
    <circle cx="32" cy="9.5" r="1.4" fill="#f08769" />
  {/if}
  {#if locked}
    <text x="32" y={shape === 'cherry' ? 47 : 45} text-anchor="middle" font-size="16" font-weight="800" fill={LOCKED.mark} stroke="none">?</text>
  {/if}
</g>
