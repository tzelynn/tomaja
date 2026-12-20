/**
 * The theme rule, shared by theme.svelte.ts and mirrored by the inline script in index.html
 * (which runs before any module): keep the key, values and attribute in step.
 */
export type ThemePref = 'auto' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

export const THEME_KEY = 'tomaja:theme';

/** The theme to show for a preference, given whether the system asks for dark. */
export function resolveTheme(pref: ThemePref, systemDark: boolean): Theme {
  return pref === 'auto' ? (systemDark ? 'dark' : 'light') : pref;
}

/** A stored preference, or auto for anything missing or unknown. */
export function parseThemePref(v: string | null): ThemePref {
  return v === 'light' || v === 'dark' ? v : 'auto';
}
