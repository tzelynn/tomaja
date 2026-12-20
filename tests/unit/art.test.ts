import { describe, expect, it } from 'vitest';
import { DETAILED_IDS, varietyDetail, varietyShape, type FruitShape, type VarietyDetail } from '../../src/app/ui/art/variety-shape';
import { realContent } from './helpers';

/** Details that are drawn on one fruit shape only; others are drawn on any shape. */
const SHAPE_OF: Partial<Record<keyof VarietyDetail, FruitShape>> = {
  stripes: 'round',
  shoulders: 'round',
  crease: 'round',
  pointed: 'oblong',
};

describe('variety art details', () => {
  const ids = new Set(realContent().index.varieties.map((v) => v.id));

  it('names only real varieties', () => {
    expect(DETAILED_IDS.filter((id) => !ids.has(id))).toEqual([]);
  });

  it('gives each detail to a fruit shape that draws it', () => {
    for (const id of DETAILED_IDS) {
      for (const key of Object.keys(varietyDetail(id)) as (keyof VarietyDetail)[]) {
        if (SHAPE_OF[key]) expect(`${id}: ${varietyShape(id)}`).toBe(`${id}: ${SHAPE_OF[key]}`);
      }
    }
  });

  it('has no details for unknown varieties', () => {
    expect(varietyDetail('future-variety')).toEqual({});
  });
});
