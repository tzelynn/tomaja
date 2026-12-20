import { describe, expect, it } from 'vitest';
import { parseThemePref, resolveTheme } from '../../src/app/ui/theme-rule';

describe('resolveTheme', () => {
  it('follows the system on auto', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
  });

  it('lets an explicit choice win over the system', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('reads unknown or missing stored values as auto', () => {
    expect(parseThemePref(null)).toBe('auto');
    expect(parseThemePref('night')).toBe('auto');
    expect(parseThemePref('dark')).toBe('dark');
  });
});
