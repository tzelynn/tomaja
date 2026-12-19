import { describe, expect, it } from 'vitest';
import { makeQuestion } from '../../src/app/engine/exercises';
import { checkAnswer } from '../../src/app/engine/grading';
import { alternativeOrders, isReadable, phrases, sentenceGlosses } from '../../src/app/engine/sentence';
import { applyAnswer } from '../../src/app/engine/rewards';
import { seeded } from '../../src/app/engine/rng';
import type { Progress } from '../../src/app/engine/progress';
import type { Vocab } from '../../src/shared/content-types';
import { emptyProgress, realContent, scheduler } from './helpers';

const T0 = new Date('2026-03-02T09:00:00Z');
const db = realContent();
const vocab = [...db.items.values()].filter((i): i is Vocab => i.kind === 'vocab');

async function learnAllKana(p: Progress) {
  const s = await scheduler();
  for (const e of db.index.items)
    if (e.kind === 'kana' || e.kind === 'rule') p.items.set(e.id, applyAnswer(s, undefined, e.id, 'good', T0).state);
}

describe('example sentences', () => {
  it('every word has a sentence, and every other tile in it can be explained', () => {
    for (const v of vocab) {
      expect(v.sentences.length).toBeGreaterThan(0);
      for (const ex of v.sentences) {
        const at = ex.tiles.indexOf(v.jp);
        expect(at).toBeGreaterThanOrEqual(0);
        const g = sentenceGlosses(db, ex.tiles, [at]);
        expect(g[at]).toBeNull();
        g.forEach((x, i) => i !== at && expect(x, `${v.id}: ${ex.tiles[i]}`).not.toBeNull());
      }
    }
  });

  it('glosses particles as grammar and words by their meaning', () => {
    const g = sentenceGlosses(db, ['わたし', 'は', 'せんせい', 'です']);
    expect(g[0]).toMatchObject({ romaji: 'watashi', en: 'I', grammar: false });
    expect(g[1]).toMatchObject({ romaji: 'wa', grammar: true });
  });

  it('sentences are readable only once all their characters are learned', async () => {
    const p = emptyProgress();
    const ex = (db.items.get('v:いえ') as Vocab).sentences[0];
    expect(isReadable(db, p, ex)).toBe(false);
    await learnAllKana(p);
    expect(isReadable(db, p, ex)).toBe(true);
  });

  it('accepts other natural orders, keeping the topic first and the verb last', () => {
    expect(phrases(db, ['まいにち', 'コーヒー', 'を', 'のみます'])).toEqual({
      phrases: [['まいにち'], ['コーヒー', 'を']],
      predicate: ['のみます'],
    });
    expect(alternativeOrders(db, ['うち', 'で', 'ほん', 'を', 'よみます'])).toEqual(['ほんをうちでよみます']);
    // は-topic stays first; one phrase left, nothing to swap.
    expect(alternativeOrders(db, ['わたし', 'は', 'すし', 'が', 'すき', 'です'])).toEqual([]);
    // Adjectives stay with their noun.
    expect(alternativeOrders(db, ['おおきい', 'いえ', 'です'])).toEqual([]);
  });
});

describe('word exercises in sentences', () => {
  it('recognising a word shows it highlighted in a sentence, other words explained', () => {
    const p = emptyProgress();
    for (let seed = 0; seed < 10; seed++) {
      const q = makeQuestion(db, p, 'v:せんせい', { rng: seeded(seed), canListen: () => false, level: 0 });
      expect(q.mode).toBe('word-meaning');
      const s = q.prompt.sentence!;
      expect(s.tiles[s.highlight!]).toBe('せんせい');
      expect(s.glosses[s.highlight!]).toBeNull();
      expect(q.prompt.en).toBeUndefined(); // the translation would give the answer away
      expect(q.revealNote).toContain('—');
    }
  });

  it('producing a word fills the gap in a translated sentence', () => {
    const p = emptyProgress();
    const q = makeQuestion(db, p, 'v:のみます', { rng: seeded(2), canListen: () => false, level: 1 });
    expect(q.mode).toBe('fill-word');
    if (q.type !== 'choice') throw new Error('expected choice');
    expect(q.options[q.answer].label).toBe('のみます');
    expect(q.prompt.sentence!.tiles[q.prompt.sentence!.blank!]).toBe('のみます');
    expect(q.prompt.en).toBeTruthy();
  });

  it('ordering a word’s sentence is offered once it is readable, and accepts other orders', async () => {
    const p = emptyProgress();
    await learnAllKana(p);
    const modes = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const q = makeQuestion(db, p, 'v:よみます', { rng: seeded(seed), canListen: () => false, level: 2 });
      modes.add(q.mode);
      if (q.mode !== 'order-sentence' || q.type !== 'tiles') continue;
      expect(q.itemId).toBe('v:よみます');
      expect(checkAnswer(q, q.answer)).toBe(true);
      for (const alt of q.alternatives ?? []) expect(checkAnswer(q, [alt])).toBe(true);
      expect(checkAnswer(q, q.tiles)).toBe(false); // the shuffle is never already solved
    }
    expect(modes).toContain('order-sentence');
  });
});
