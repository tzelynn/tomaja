import type { ItemId, Variety } from '../../shared/content-types';
import type { ItemState, Rating } from '../../shared/sync-types';
import type { ContentDb } from './content';
import type { Progress } from './progress';
import { localDay } from './progress';
import type { Scheduler } from './scheduler';
import { stageFromStability, stageOf, type Stage } from './stage';
import { unitComplete } from './unlocks';

export const TOMATO_PER_CORRECT = 1;
export const TOMATO_PER_RIPE = 5;

export interface ReviewOutcome {
  state: ItemState;
  tomatoesEarned: number;
  ripenedNow: boolean;
  grew: boolean;
}

/**
 * Applies one scheduled answer to an item. `earn` is false for answers that should not pay
 * (the second answer to the same item in a session).
 */
export function applyAnswer(
  sched: Scheduler,
  prev: ItemState | undefined,
  itemId: ItemId,
  rating: Rating,
  now: Date,
  earn = true,
): ReviewOutcome {
  const isNew = !prev || prev.lastReview <= 0;
  const card = sched.review(isNew ? sched.newCard(now) : (prev.card as never), rating, now);
  const beforeStage = stageOf(prev);
  let tomatoes = prev?.tomatoes ?? 0;
  let ripenedAt = prev?.ripenedAt ?? null;
  let earned = 0;
  if (earn && rating !== 'again') earned += TOMATO_PER_CORRECT;
  let ripenedNow = false;
  if (ripenedAt === null && stageFromStability(card.stability) === 'ripe') {
    ripenedAt = now.getTime();
    earned += TOMATO_PER_RIPE;
    ripenedNow = true;
  }
  tomatoes += earned;
  const state: ItemState = {
    itemId,
    card: card as unknown as ItemState['card'],
    lastReview: now.getTime(),
    plantedAt: isNew ? now.getTime() : prev.plantedAt,
    lastRating: rating,
    tomatoes,
    ripenedAt,
  };
  const afterStage = stageOf(state);
  return { state, tomatoesEarned: earned, ripenedNow, grew: afterStage !== beforeStage && rating !== 'again' };
}

export function totalTomatoes(p: Progress): number {
  let n = 0;
  for (const s of p.items.values()) n += s.tomatoes || 0;
  return n;
}

export function ripeCount(p: Progress): number {
  let n = 0;
  for (const s of p.items.values()) if (s.ripenedAt) n++;
  return n;
}

export function markSunnyDay(p: Progress, now: Date): string {
  const d = localDay(now);
  p.days.add(d);
  return d;
}

/** Varieties earned so far, in content order (spec §5.4). Derived, never stored. */
export function varieties(db: ContentDb, p: Progress): Variety[] {
  const total = totalTomatoes(p);
  const ripe = ripeCount(p);
  return db.index.varieties.filter((v) => {
    const c = v.condition;
    if ('tomatoes' in c) return total >= c.tomatoes;
    if ('unitComplete' in c) return unitComplete(db, p, c.unitComplete);
    if ('sunnyDays' in c) return p.days.size >= c.sunnyDays;
    if ('ripe' in c) return ripe >= c.ripe;
    if ('firstLesson' in c) return [...p.items.values()].some((s) => s.lastReview > 0);
    return false;
  });
}

export interface VarietyGrowth {
  variety: Variety;
  /** 0 → nothing yet, 1 → earned. */
  progress: number;
  have: number;
  need: number;
  earned: boolean;
}

/**
 * How far along each variety is towards being earned, in content order. Every condition grows in
 * parallel, so the home screen can show each variety as a plant ripening towards its harvest.
 */
export function varietyGrowth(db: ContentDb, p: Progress): VarietyGrowth[] {
  const total = totalTomatoes(p);
  const ripe = ripeCount(p);
  const learned = [...p.items.values()].filter((s) => s.lastReview > 0);
  const learnedIds = new Set(learned.map((s) => s.itemId));
  const earned = new Set(varieties(db, p).map((v) => v.id));
  return db.index.varieties.map((variety) => {
    const c = variety.condition;
    let have = 0;
    let need = 1;
    if ('tomatoes' in c) [have, need] = [total, c.tomatoes];
    else if ('sunnyDays' in c) [have, need] = [p.days.size, c.sunnyDays];
    else if ('ripe' in c) [have, need] = [ripe, c.ripe];
    else if ('firstLesson' in c) [have, need] = [learned.length > 0 ? 1 : 0, 1];
    else if ('unitComplete' in c) {
      // Character beds are taught in order, so finishing the last hiragana bed means finishing
      // hiragana: count progress over that bed and the earlier beds of the same script.
      const order = db.index.units.map((u) => u.id);
      const prefix = c.unitComplete.split('-')[0];
      const beds = new Set(order.slice(0, order.indexOf(c.unitComplete) + 1).filter((u) => u.split('-')[0] === prefix));
      if (!beds.size) beds.add(c.unitComplete);
      const unitItems = db.index.items.filter((e) => beds.has(e.unit));
      [have, need] = [unitItems.filter((e) => learnedIds.has(e.id)).length, Math.max(1, unitItems.length)];
    }
    const isEarned = earned.has(variety.id);
    have = Math.min(have, need);
    return { variety, progress: isEarned ? 1 : Math.min(have / need, 0.99), have, need, earned: isEarned };
  });
}

/** The plant stage that shows how far a variety has grown towards being earned. */
export function growthStage(progress: number): Stage {
  if (progress >= 1) return 'ripe';
  if (progress <= 0) return 'seed';
  if (progress < 0.25) return 'sprout';
  if (progress < 0.5) return 'seedling';
  if (progress < 0.75) return 'flowering';
  return 'green';
}
