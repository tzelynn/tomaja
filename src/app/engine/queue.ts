import type { ItemId } from '../../shared/content-types';
import type { ContentDb } from './content';
import { isLearned, type Progress } from './progress';
import { shuffle, type Rng } from './rng';
import type { Scheduler } from './scheduler';
import { nextPacket, type NextPacket } from './unlocks';

export const REVIEW_SESSION_MAX = 20;

export function dueItems(p: Progress, sched: Scheduler, now: Date, known?: (id: ItemId) => boolean): ItemId[] {
  const due: { id: ItemId; at: number }[] = [];
  for (const s of p.items.values()) {
    if (s.lastReview <= 0) continue;
    if (known && !known(s.itemId)) continue; // unknown items (e.g. from a newer add-on) are kept but not shown
    if (sched.isDue(s.card as never, now)) due.push({ id: s.itemId, at: Date.parse(s.card.dueAt) });
  }
  return due.sort((a, b) => a.at - b.at).map((d) => d.id);
}

export function learnedItems(p: Progress, known?: (id: ItemId) => boolean): ItemId[] {
  const out: ItemId[] = [];
  for (const s of p.items.values()) {
    if (s.lastReview <= 0) continue;
    if (known && !known(s.itemId)) continue;
    out.push(s.itemId);
  }
  return out;
}

export type Action =
  | { kind: 'water'; due: number; canPlant: NextPacket | null }
  | { kind: 'plant'; packet: NextPacket; canWater: boolean }
  | { kind: 'rest'; reason: 'done'; canWater: boolean };

/**
 * The home actions (spec §7.1): thirsty plants first, new seeds are never rationed,
 * and watering (extra practice when nothing is due) stays available once any plant is planted.
 */
export function nextAction(db: ContentDb, p: Progress, sched: Scheduler, now: Date): Action {
  const known = (id: ItemId) => db.entries.has(id);
  const due = dueItems(p, sched, now, known).length;
  const packet = nextPacket(db, p);
  if (due > 0) return { kind: 'water', due, canPlant: packet };
  const canWater = learnedItems(p, known).length > 0;
  if (packet) return { kind: 'plant', packet, canWater };
  return { kind: 'rest', reason: 'done', canWater };
}

/**
 * Older plants mixed into a lesson: look-alikes of the new items first (so they are told apart
 * side by side), then other learned items of the same kind.
 */
export function lessonWarmups(db: ContentDb, p: Progress, items: ItemId[], rng: Rng, n = 3): ItemId[] {
  const out: ItemId[] = [];
  const add = (id: ItemId) => {
    if (out.length < n && !out.includes(id) && !items.includes(id) && isLearned(p, id) && db.items.has(id)) out.push(id);
  };
  for (const id of items) for (const c of shuffle([...(db.confusablesOf.get(id) ?? [])], rng)) add(c);
  const kinds = new Set(items.map((id) => db.entries.get(id)?.kind));
  const learned = [...p.items.keys()].filter((id) => kinds.has(db.entries.get(id)?.kind));
  for (const id of shuffle(learned, rng)) add(id);
  return out;
}

/**
 * Up to 20 due items, most overdue first, then shuffled so kinds mix and two
 * confusable items are never next to each other (spec L5).
 */
export function reviewSession(db: ContentDb, p: Progress, sched: Scheduler, now: Date, rng: Rng): ItemId[] {
  const chosen = dueItems(p, sched, now, (id) => db.entries.has(id)).slice(0, REVIEW_SESSION_MAX);
  return arrangeMixed(db, chosen, rng);
}

/**
 * Extra watering when nothing is due yet: up to 20 learned plants, favouring those
 * closest to coming due (grouped by due day, randomised within each day for variety),
 * then mixed so kinds interleave and confusables stay apart.
 */
export function practiceSession(db: ContentDb, p: Progress, rng: Rng, limit = REVIEW_SESSION_MAX): ItemId[] {
  const DAY = 86_400_000;
  const pool: { id: ItemId; dayBucket: number; tie: number }[] = [];
  for (const s of p.items.values()) {
    if (s.lastReview <= 0) continue;
    if (!db.entries.has(s.itemId)) continue;
    pool.push({ id: s.itemId, dayBucket: Math.floor(Date.parse(s.card.dueAt) / DAY), tie: rng() });
  }
  if (!pool.length) return [];
  pool.sort((a, b) => a.dayBucket - b.dayBucket || a.tie - b.tie);
  return arrangeMixed(db, pool.slice(0, limit).map((x) => x.id), rng);
}

export function arrangeMixed(db: ContentDb, ids: ItemId[], rng: Rng): ItemId[] {
  const clash = (a: ItemId | undefined, b: ItemId) => !!a && (db.confusablesOf.get(a)?.has(b) ?? false);
  const kindOf = (id: ItemId) => db.entries.get(id)?.kind;
  let pool = shuffle(ids, rng);
  const out: ItemId[] = [];
  while (pool.length) {
    const prev = out[out.length - 1];
    // Prefer an item that is not confusable with the previous one and, if possible, a different kind.
    let idx = pool.findIndex((id) => !clash(prev, id) && kindOf(id) !== kindOf(prev ?? ''));
    if (idx < 0) idx = pool.findIndex((id) => !clash(prev, id));
    if (idx < 0) {
      // Everything left clashes with the previous item: insert the first one where it fits.
      const id = pool[0];
      const pos = out.findIndex((x, i) => !clash(x, id) && !clash(out[i + 1], id));
      if (pos >= 0) out.splice(pos + 1, 0, id);
      else out.push(id);
      pool = pool.slice(1);
      continue;
    }
    out.push(pool[idx]);
    pool = [...pool.slice(0, idx), ...pool.slice(idx + 1)];
  }
  return out;
}

// ---------- lessons ----------

export type LessonStep =
  | { type: 'intro'; id: ItemId; again?: boolean }
  /** `level` picks the exercise (see ladderQuestion); `warmup` steps practise an older plant. */
  | { type: 'question'; id: ItemId; level: number; warmup?: boolean };

/** Rungs an item climbs in a lesson: recognise → reverse/listen → produce. */
export const MASTERY = 3;
/** New items are introduced one at a time, never more than this many still being learned. */
export const MAX_ACTIVE = 3;
/** Steps until an item comes back after a correct answer at each rung (expanding practice). */
const GAPS = [2, 3, 5];
const WRONG_GAP = 2;

interface Slot {
  level: number;
  due: number;
}

/**
 * Planting (a lesson). Instead of showing every card and then repeating them, each item:
 *  - is introduced, then checked straight away;
 *  - climbs a ladder of harder exercises (recognise → recall the other way → produce);
 *  - comes back after growing gaps, interleaved with the others and with a few older plants;
 *  - drops a rung on a mistake (and gets its introduction again after two).
 * The lesson ends when every item has reached the top of its ladder.
 */
export class Lesson {
  readonly items: ItemId[];
  readonly mistakes = new Map<ItemId, number>();
  private slots = new Map<ItemId, Slot>();
  private waiting: ItemId[];
  private warmups: ItemId[];
  private pending: LessonStep[] = [];
  private retried = new Set<ItemId>();
  private warmupsDone = 0;
  private step = 0;
  current: LessonStep | null = null;
  /** Correct answers in a row, for a little encouragement. */
  streak = 0;
  private totalSteps: number;

  constructor(items: ItemId[], rng: Rng, warmups: ItemId[] = []) {
    this.items = items;
    this.waiting = [...items];
    this.warmups = shuffle(warmups, rng);
    this.totalSteps = items.length * (1 + MASTERY) + warmups.length;
    this.advance();
  }

  get done(): boolean {
    return this.current === null;
  }

  /** Rung reached so far, for tests and the summary. */
  level(id: ItemId): number {
    return this.slots.get(id)?.level ?? 0;
  }

  /** Rough progress 0..1 for the progress bar. */
  get progress(): number {
    let have = this.items.length - this.waiting.length; // introductions
    for (const s of this.slots.values()) have += Math.min(s.level, MASTERY);
    have += this.warmupsDone;
    return Math.min(1, have / this.totalSteps);
  }

  /** Moves on after an intro card. */
  next(): void {
    const step = this.current;
    if (step?.type === 'intro') this.pending.unshift({ type: 'question', id: step.id, level: this.level(step.id) });
    this.step++;
    this.advance();
  }

  answer(correct: boolean): void {
    const step = this.current;
    if (!step || step.type !== 'question') throw new Error('not a question');
    this.step++;
    this.streak = correct ? this.streak + 1 : 0;
    if (step.warmup) {
      this.warmupsDone++;
      // An older plant that was missed comes back once, later on.
      if (!correct && !this.retried.has(step.id)) {
        this.retried.add(step.id);
        this.warmups.push(step.id);
        this.totalSteps++;
      }
      this.advance();
      return;
    }
    const slot = this.slots.get(step.id)!;
    if (correct) {
      slot.level++;
      slot.due = this.step + (GAPS[slot.level - 1] ?? GAPS[GAPS.length - 1]);
    } else {
      const n = (this.mistakes.get(step.id) ?? 0) + 1;
      this.mistakes.set(step.id, n);
      slot.level = Math.max(0, slot.level - 1);
      slot.due = this.step + WRONG_GAP;
      if (n % 2 === 0) this.pending.push({ type: 'intro', id: step.id, again: true });
    }
    this.advance();
  }

  private active(): ItemId[] {
    return [...this.slots].filter(([, s]) => s.level < MASTERY).map(([id]) => id);
  }

  private advance(): void {
    const prev = this.current?.id;
    this.current = this.pending.shift() ?? this.choose(prev);
  }

  private choose(prev: ItemId | undefined): LessonStep | null {
    const active = this.active();
    const ask = (id: ItemId): LessonStep => ({ type: 'question', id, level: this.slots.get(id)!.level });
    const byDue = (ids: ItemId[]) =>
      [...ids].sort((a, b) => this.slots.get(a)!.due - this.slots.get(b)!.due).filter((id) => id !== prev || ids.length === 1);

    // 1. Something is due again: practise it.
    const due = byDue(active.filter((id) => this.slots.get(id)!.due <= this.step));
    if (due.length && (active.length >= MAX_ACTIVE || !this.waiting.length)) return ask(due[0]);
    // 2. Room for a new item: introduce it.
    if (this.waiting.length && active.length < MAX_ACTIVE) {
      const id = this.waiting.shift()!;
      this.slots.set(id, { level: 0, due: this.step + 1 });
      return { type: 'intro', id };
    }
    if (due.length) return ask(due[0]);
    // 3. Nothing due yet: an older plant fills the gap (interleaving), else pull the soonest forward.
    if (this.warmups.length) return { type: 'question', id: this.warmups.shift()!, level: -1, warmup: true };
    const soon = byDue(active);
    if (soon.length) return ask(soon[0]);
    return null;
  }
}

/**
 * Watering: each due item is asked once and that first answer is the one scheduled.
 * A wrong answer comes back once near the end, for practice only.
 */
export class Review {
  readonly items: ItemId[];
  private queue: { id: ItemId; retry: boolean }[];
  readonly firstAnswer = new Map<ItemId, boolean>();
  current: { id: ItemId; retry: boolean } | null = null;
  answered = 0;

  constructor(items: ItemId[]) {
    this.items = items;
    this.queue = items.map((id) => ({ id, retry: false }));
    this.current = this.queue.shift() ?? null;
  }

  get done(): boolean {
    return this.current === null;
  }

  get progress(): number {
    return this.items.length ? this.firstAnswer.size / this.items.length : 1;
  }

  /** Returns true when this answer is the scheduled one. */
  answer(correct: boolean): boolean {
    const cur = this.current;
    if (!cur) throw new Error('review finished');
    const scheduled = !cur.retry && !this.firstAnswer.has(cur.id);
    if (scheduled) this.firstAnswer.set(cur.id, correct);
    if (!correct && !cur.retry) this.queue.push({ id: cur.id, retry: true });
    this.answered++;
    this.current = this.queue.shift() ?? null;
    return scheduled;
  }
}
