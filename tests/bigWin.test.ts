import { describe, expect, it } from 'vitest';
import { GAME_CONFIG } from '../src/config/game.ts';
import { PAYLINES } from '../src/config/paylines.ts';
import { PAYTABLE } from '../src/config/paytable.ts';
import { REEL_STRIPS } from '../src/config/reels.ts';
import { bigWinTier } from '../src/engine/bigWin.ts';
import { mulberry32 } from '../src/engine/rng.ts';
import { SlotMachine } from '../src/engine/SlotMachine.ts';
import { validateConfig } from '../src/engine/validate.ts';

const tiers = GAME_CONFIG.bigWinTiers;
const tier = (totalWin: number, isFreeGame = false) => bigWinTier({ totalWin, bet: 20, isFreeGame }, tiers)?.name ?? null;

describe('big win tiers', () => {
  it('uses total win ÷ total bet thresholds of 10×, 25× and 50×', () => {
    expect(tier(0)).toBeNull();
    expect(tier(199)).toBeNull(); // 9.95×
    expect(tier(200)).toBe('BIG WIN'); // 10×
    expect(tier(499)).toBe('BIG WIN');
    expect(tier(500)).toBe('MEGA WIN'); // 25×
    expect(tier(999)).toBe('MEGA WIN');
    expect(tier(1000)).toBe('EPIC WIN'); // 50×
    expect(tier(100000)).toBe('EPIC WIN');
  });

  it('never applies in free games', () => {
    expect(tier(200, true)).toBeNull();
    expect(tier(100000, true)).toBeNull();
  });

  it('is attached to base game outcomes only', () => {
    const m = new SlotMachine({ game: GAME_CONFIG, paylines: PAYLINES, paytable: PAYTABLE, strips: REEL_STRIPS, rng: mulberry32(99), balance: 1e9 });
    let baseBig = 0;
    for (let i = 0; i < 20000; i++) {
      const o = m.startSpin();
      expect(o.bigWin?.name ?? null).toBe(bigWinTier(o, tiers)?.name ?? null);
      if (o.isFreeGame) expect(o.bigWin).toBeNull();
      else if (o.bigWin) baseBig++;
      m.finishSpin();
    }
    expect(baseBig).toBeGreaterThan(0);
  });

  it('rejects tiers that are not in ascending order', () => {
    const game = { ...GAME_CONFIG, bigWinTiers: [{ name: 'A', minMultiplier: 25 }, { name: 'B', minMultiplier: 10 }] };
    expect(validateConfig(game, PAYLINES, PAYTABLE, REEL_STRIPS).join()).toMatch(/lowest first/);
  });
});
