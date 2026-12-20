/**
 * Shared look for the plant and tomato art, taken from the logo and Toma: soft pastel fills, one
 * dark rounded outline, a pale highlight stroke on the lit side and a deeper shade stroke on the
 * other. Every piece of art uses these values so a sprout in the catalogue, a potted variety and
 * Toma read as one family.
 */

/** Outline colour: the logo's black, warmed slightly so it sits with the ink text colour. */
export const OUTLINE = '#2b2121';

export const LEAF = { fill: '#a9d28e', shade: '#86b96b', light: '#daffc1', stem: '#86b96b' };
export const WILT = { fill: '#d3cd8a', shade: '#b5ae66', light: '#f1edc0', stem: '#b5ae66' };
/** The logo's tomato. */
export const TOMATO = { fill: '#f08769', shade: '#dd765d', light: '#ffc5b4' };
export const UNRIPE = { fill: '#cfe59a', shade: '#a9c873', light: '#f1fbd6' };
export const FLOWER = { fill: '#ffd96a', centre: '#f5a524' };
export const SOIL = { fill: '#b98a62', shade: '#9a6f4b' };
export const POT = { fill: '#e8936b', rim: '#f2a882', shade: '#d27a54', light: '#ffd0b5' };
export const LOCKED = { fill: '#efe4d3', line: '#c4b294', mark: '#a8977f' };
export const BLUSH = '#ffb4c5';
export const GOLD = { fill: '#ffd257', line: '#a8740f' };

/**
 * Outline width in viewBox units that draws at about the same on-screen weight at any size:
 * thin enough not to clog a 20px icon, never thicker than the logo's line on a large one.
 */
export function outlineWidth(size: number, box: number): number {
  const px = Math.min(2, Math.max(1, size / 36));
  return (px * box) / size;
}

/** The lit and shaded tints of a fruit colour, so any variety colour shades the same way. */
export function tints(colour: string) {
  return {
    shade: `color-mix(in srgb, ${colour}, #5a1a10 22%)`,
    light: `color-mix(in srgb, ${colour}, #fff 62%)`,
  };
}

/** A leaf from (0,0) to (len,0), pointed at the tip, as wide as `width` × its length. */
export function leafPath(len: number, width = 0.42): string {
  const w = (len * width) / 2;
  return `M0 0 C${len * 0.22} ${-w * 1.5} ${len * 0.72} ${-w * 1.35} ${len} 0 C${len * 0.72} ${w * 1.35} ${len * 0.22} ${w * 1.5} 0 0Z`;
}

/** A tomato calyx: a star of `n` soft points around (0,0). */
export function calyxPath(outer: number, inner = outer * 0.38, n = 5): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI * i) / n - Math.PI / 2;
    pts.push(`${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r * 0.6).toFixed(2)}`);
  }
  return `M${pts.join(' L')}Z`;
}

/** A five-petalled flower around (0,0): rounded petals reaching `r`, joined at `r` × 0.45. */
export function flowerPath(r: number, n = 5): string {
  const at = (a: number, d: number) => `${(Math.cos(a) * d).toFixed(2)} ${(Math.sin(a) * d).toFixed(2)}`;
  const step = (Math.PI * 2) / n;
  let d = `M${at(-Math.PI / 2 - step / 2, r * 0.45)}`;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + i * step;
    d += ` C${at(a - step * 0.55, r * 1.15)} ${at(a + step * 0.55, r * 1.15)} ${at(a + step / 2, r * 0.45)}`;
  }
  return `${d}Z`;
}
