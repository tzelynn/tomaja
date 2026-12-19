// Example sentences in exercises: what each tile means, whether the learner can read it,
// and which other word orders are just as correct.
import type { Gloss, Sentence, Vocab } from '../../shared/content-types';
import { tokenizeKana } from '../../shared/tokenize';
import type { ContentDb } from './content';
import { isLearned, type Progress } from './progress';
import { shuffle, type Rng } from './rng';

/** A tile's meaning, shown when the learner hovers or taps it. */
export interface TileGloss extends Gloss {
  /** True for particles and です: grammar rather than a word. */
  grammar: boolean;
}

/** Meaning of each tile; null for tiles listed in `hide` (the answer) and tiles nothing is known about. */
export function sentenceGlosses(db: ContentDb, tiles: string[], hide: number[] = []): (TileGloss | null)[] {
  const fw = db.index.functionWordGlosses ?? {};
  return tiles.map((t, i) => {
    if (hide.includes(i)) return null;
    const v = db.vocabByJp.get(t);
    if (v) return { romaji: v.romaji, en: v.meaning, grammar: false };
    const g = fw[t];
    return g ? { ...g, grammar: true } : null;
  });
}

/** Every character in the sentence has been learned, so it can be read without help. */
export function isReadable(db: ContentDb, p: Progress, s: Sentence): boolean {
  return tokenizeKana(s.reading, db.lookup).every((t) => !t.id || isLearned(p, t.id));
}

/** A sentence for the word: readable ones first, then any (glosses explain the rest). */
export function pickSentence(db: ContentDb, p: Progress, item: Vocab, rng: Rng, opts: { readableOnly?: boolean } = {}): Sentence | undefined {
  const all = shuffle(item.sentences ?? [], rng);
  const readable = all.filter((s) => isReadable(db, p, s));
  return readable[0] ?? (opts.readableOnly ? undefined : all[0]);
}

/** Particles that close a phrase, after which phrases may swap places. */
const PHRASE_END = new Set(['は', 'が', 'を', 'に', 'へ', 'で', 'と', 'も']);
const TOPIC = new Set(['は', 'も']);

/**
 * Phrases of a sentence and its predicate (everything after the last phrase).
 * A time word with no particle (まいにち, あした) is a phrase on its own.
 */
export function phrases(db: ContentDb, tiles: string[]): { phrases: string[][]; predicate: string[] } {
  const out: string[][] = [];
  let cur: string[] = [];
  tiles.forEach((t, i) => {
    cur.push(t);
    const next = tiles[i + 1];
    const bareTime = db.vocabByJp.get(t)?.category === 'time' && next !== undefined && !(next in (db.index.functionWordGlosses ?? {}));
    if (PHRASE_END.has(t) || bareTime) {
      out.push(cur);
      cur = [];
    }
  });
  return { phrases: out, predicate: cur };
}

/**
 * Other orders of the same tiles that are also correct Japanese: phrases before the verb can
 * be swapped (うち で ほん を よみます = ほん を うち で よみます). A leading topic (は / も) stays first.
 * Returned joined, without the original order.
 */
export function alternativeOrders(db: ContentDb, tiles: string[]): string[] {
  const { phrases: ps, predicate } = phrases(db, tiles);
  if (!predicate.length) return [];
  const fixed = ps.length && TOPIC.has(ps[0].at(-1)!) ? [ps[0]] : [];
  const free = ps.slice(fixed.length);
  if (free.length < 2 || free.length > 4) return [];
  const original = tiles.join('');
  const out = new Set<string>();
  for (const perm of permutations(free)) {
    const joined = [...fixed, ...perm, predicate].flat().join('');
    if (joined !== original) out.add(joined);
  }
  return [...out];
}

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest]));
}
