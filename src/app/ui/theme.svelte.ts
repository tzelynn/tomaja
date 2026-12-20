/**
 * Light or night garden. The choice is a device preference kept in localStorage, not a synced
 * setting: a phone used in bed and a laptop at a desk can want different themes. The inline
 * script in index.html applies the same rule before first paint so the page never flashes.
 */
import { parseThemePref, resolveTheme, THEME_KEY, type ThemePref } from './theme-rule';

export type { ThemePref };

function read(): ThemePref {
  try {
    return parseThemePref(localStorage.getItem(THEME_KEY));
  } catch {
    return 'auto';
  }
}

export const theme = $state({ pref: read() });

const system = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

function apply(): void {
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(theme.pref, !!system?.matches);
  // Browser chrome (status bar, title bar) matches the page background.
  const bg = getComputedStyle(root).getPropertyValue('--cream').trim();
  if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
}

export function setThemePref(pref: ThemePref): void {
  theme.pref = pref;
  try {
    if (pref === 'auto') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch {
    // Private mode: the choice lasts until the tab closes, nothing else breaks.
  }
  apply();
}

/** Applies the theme and follows system changes while on Auto. Call once at start-up. */
export function startTheme(): void {
  apply();
  system?.addEventListener('change', () => theme.pref === 'auto' && apply());
}
