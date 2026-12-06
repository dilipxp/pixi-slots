import { describe, expect, it } from 'vitest';
import { PAYLINES } from '../src/config/paylines.ts';
import { PAYTABLE } from '../src/config/paytable.ts';
import type { SymbolId } from '../src/config/symbols.ts';
import { evaluateLine, evaluateLines, findScatters, type Grid } from '../src/engine/evaluate.ts';

const line = (...ids: SymbolId[]) => evaluateLine(ids, PAYTABLE);

describe('evaluateLine', () => {
  it('pays 3, 4 and 5 of a kind from reel 1', () => {
    expect(line('CROWN', 'CROWN', 'CROWN', 'LEMON', 'LEMON')).toEqual({
      symbol: 'CROWN',
      count: 3,
      multiplier: PAYTABLE.CROWN[3],
    });
    expect(line('BAR', 'BAR', 'BAR', 'BAR', 'CHERRY')?.count).toBe(4);
    expect(line('LEMON', 'LEMON', 'LEMON', 'LEMON', 'LEMON')?.multiplier).toBe(PAYTABLE.LEMON[5]);
  });

  it('does not pay runs that do not start on reel 1', () => {
    expect(line('CHERRY', 'CROWN', 'CROWN', 'CROWN', 'CROWN')).toBeNull();
  });

  it('does not pay two of a kind', () => {
    expect(line('CROWN', 'CROWN', 'LEMON', 'CROWN', 'CROWN')).toBeNull();
  });

  it('lets Wild substitute in any position', () => {
    expect(line('WILD', 'SEVEN', 'WILD', 'SEVEN', 'LEMON')).toMatchObject({ symbol: 'SEVEN', count: 4 });
    expect(line('SEVEN', 'WILD', 'WILD', 'BELL', 'BELL')).toMatchObject({ symbol: 'SEVEN', count: 3 });
  });

  it('never lets Wild substitute for Scatter', () => {
    expect(line('WILD', 'SCATTER', 'SCATTER', 'SCATTER', 'WILD')).toBeNull();
    expect(line('SCATTER', 'WILD', 'WILD', 'WILD', 'WILD')).toBeNull();
  });

  it('stops a run at a Scatter', () => {
    expect(line('CROWN', 'CROWN', 'SCATTER', 'CROWN', 'CROWN')).toBeNull();
    expect(line('CROWN', 'CROWN', 'CROWN', 'SCATTER', 'CROWN')?.count).toBe(3);
  });

  it('pays Wilds on their own and keeps the higher of the two readings', () => {
    // 5 Wilds pay the Wild 5-of-a-kind.
    expect(line('WILD', 'WILD', 'WILD', 'WILD', 'WILD')).toMatchObject({ symbol: 'WILD', count: 5 });
    // 3 Wilds (50) beat 4 Cherries (10).
    expect(line('WILD', 'WILD', 'WILD', 'CHERRY', 'LEMON')).toMatchObject({ symbol: 'WILD', count: 3 });
    // 5 Crowns (500) beat 3 Wilds (50).
    expect(line('WILD', 'WILD', 'WILD', 'CROWN', 'CROWN')).toMatchObject({ symbol: 'CROWN', count: 5 });
  });
});

describe('evaluateLines', () => {
  it('evaluates all 20 lines and pays multiplier × line bet', () => {
    const all = (id: SymbolId): Grid => Array.from({ length: 5 }, () => [id, id, id]);
    const wins = evaluateLines(all('CHERRY'), PAYLINES, PAYTABLE, 3);
    expect(wins).toHaveLength(20);
    for (const w of wins) expect(w.payout).toBe(PAYTABLE.CHERRY[5]! * 3);
  });

  it('reports the winning positions along the payline', () => {
    // Line 4 is the V shape [0,1,2,1,0].
    const grid: Grid = [
      ['DIAMOND', 'LEMON', 'CHERRY'],
      ['APPLE', 'DIAMOND', 'ORANGE'],
      ['GRAPES', 'BAR', 'WILD'],
      ['BELL', 'SEVEN', 'APPLE'],
      ['CROWN', 'GRAPES', 'LEMON'],
    ];
    const wins = evaluateLines(grid, PAYLINES, PAYTABLE, 1);
    const v = wins.find((w) => w.lineIndex === 3);
    expect(v).toMatchObject({ symbol: 'DIAMOND', count: 3, payout: PAYTABLE.DIAMOND[3] });
    expect(v?.positions).toEqual([
      { reel: 0, row: 0 },
      { reel: 1, row: 1 },
      { reel: 2, row: 2 },
    ]);
  });

  it('finds scatters anywhere', () => {
    const grid: Grid = [
      ['LEMON', 'LEMON', 'LEMON'],
      ['SCATTER', 'LEMON', 'APPLE'],
      ['APPLE', 'APPLE', 'SCATTER'],
      ['APPLE', 'SCATTER', 'APPLE'],
      ['BAR', 'BAR', 'BAR'],
    ];
    expect(findScatters(grid)).toHaveLength(3);
  });
});
