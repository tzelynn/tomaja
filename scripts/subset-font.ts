// Two subset fonts, built from every character in content and UI:
//  - M PLUS Rounded 1c → public/fonts/tomaja*.woff2: Latin UI text only.
//  - Noto Sans JP (variable font pinned to weight 500) → public/fonts/tomaja-ja*.woff2: all Japanese.
//    A plain, standard printed gothic.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import subsetFont from 'subset-font';
import { CONTENT, ROOT } from './content-lib';

const FONT_VERSION = 'google/fonts@main';
const FONTS = [
  { family: 'mplusrounded1c', file: 'MPLUSRounded1c-Medium', out: 'tomaja.woff2', ja: false },
  { family: 'mplusrounded1c', file: 'MPLUSRounded1c-ExtraBold', out: 'tomaja-800.woff2', ja: false },
  // One weight for every Japanese size: plain, clear, and half the download of two.
  { family: 'notosansjp', file: 'NotoSansJP[wght]', out: 'tomaja-ja.woff2', ja: true, wght: 500 },
] as const satisfies readonly { family: string; file: string; out: string; ja: boolean; wght?: number }[];
const CACHE = join(ROOT, '.cache');

async function download(family: string, name: string): Promise<Buffer> {
  const file = join(CACHE, `${name}.ttf`);
  if (!existsSync(file)) {
    mkdirSync(CACHE, { recursive: true });
    const url = `https://github.com/google/fonts/raw/main/ofl/${family}/${encodeURIComponent(name)}.ttf`;
    console.log(`Downloading ${url}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`font download failed: ${res.status}`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return readFileSync(file);
}

/** Japanese ranges; must match the unicode-range of 'Tomaja JP' in tokens.css. */
export const isJapanese = (c: string) => /[\u3000-\u30ff\u31f0-\u31ff\u4e00-\u9fff\uff00-\uffef]/u.test(c);

function collectText(): { latin: string; ja: string } {
  const chars = new Set<string>();
  // Printable ASCII + a few typographic marks used in the UI.
  for (let c = 0x20; c < 0x7f; c++) chars.add(String.fromCharCode(c));
  for (const c of '’‘“”…—–·×✓') chars.add(c);
  const ja = new Set<string>('？。、「」ー・');
  const add = (s: string) => {
    for (const c of s) if (isJapanese(c)) ja.add(c);
  };
  for (const f of readdirSync(CONTENT).filter((f) => f.endsWith('.json'))) add(readFileSync(join(CONTENT, f), 'utf8'));
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(svelte|ts)$/.test(e.name)) add(readFileSync(p, 'utf8'));
    }
  };
  walk(join(ROOT, 'src', 'app'));
  return { latin: [...chars].join(''), ja: [...ja].join('') };
}

export async function buildFont() {
  const text = collectText();
  const out = join(ROOT, 'public', 'fonts');
  mkdirSync(out, { recursive: true });
  const sizes: Record<string, number> = {};
  for (const f of FONTS) {
    const woff2 = await subsetFont(await download(f.family, f.file), f.ja ? text.ja : text.latin, {
      targetFormat: 'woff2',
      ...('wght' in f ? { variationAxes: { wght: f.wght } } : {}),
    });
    writeFileSync(join(out, f.out), woff2);
    sizes[f.out] = woff2.length;
  }
  return { glyphs: text.latin.length + text.ja.length, sizes, source: FONT_VERSION };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = await buildFont();
  console.log(`Font subset: ${r.glyphs} characters; ${Object.entries(r.sizes).map(([k, v]) => `${k} ${(v / 1024).toFixed(1)} KB`).join(', ')}`);
}
