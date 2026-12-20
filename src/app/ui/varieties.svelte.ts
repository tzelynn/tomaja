// What the UI says about varieties, and which earned ones the learner has already been shown.
import type { Variety } from '../../shared/content-types';
import type { VarietyGrowth } from '../engine/rewards';
import { app } from '../store/progress.svelte';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** How to earn a variety, e.g. "Collect 50 tomatoes". */
export function varietyHint(c: Variety['condition']): string {
  if ('tomatoes' in c) return `Collect ${c.tomatoes} tomatoes`;
  if ('sunnyDays' in c) return `Tend your garden on ${c.sunnyDays} days`;
  if ('ripe' in c) return c.ripe === 1 ? 'Ripen your first plant' : `Ripen ${c.ripe} plants`;
  if ('firstLesson' in c) return 'Finish your first lesson';
  const unit = app.content.index.units.find((u) => u.id === c.unitComplete);
  return c.unitComplete === 'hira-combos'
    ? 'Finish all of hiragana'
    : c.unitComplete === 'kata-more'
      ? 'Finish all of katakana'
      : `Finish ${unit?.title ?? 'a bed'}`;
}

/** What is left, e.g. "18 more tomatoes". */
export function varietyRemaining(g: VarietyGrowth): string {
  const c = g.variety.condition;
  const left = Math.max(0, g.need - g.have);
  if ('tomatoes' in c) return `${plural(left, 'more tomato', 'more tomatoes')}`;
  if ('sunnyDays' in c) return `${plural(left, 'more sunny day')}`;
  if ('ripe' in c) return `${plural(left, 'more ripe plant')}`;
  if ('firstLesson' in c) return 'Finish your first lesson';
  return `${plural(left, 'more character')} to plant`;
}

const KEY = 'tomaja:seen-varieties';

function read(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

/** Earned varieties already celebrated on this device. Local only: a new device celebrates again. */
export const seen = $state({ ids: read() });

export function markSeen(ids: Iterable<string>): void {
  const next = new Set([...seen.ids, ...ids]);
  seen.ids = next;
  try {
    localStorage.setItem(KEY, JSON.stringify([...next]));
  } catch {
    // Private mode: celebrate again next time, nothing else breaks.
  }
}
