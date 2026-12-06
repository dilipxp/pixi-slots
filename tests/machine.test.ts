import { describe, expect, it } from 'vitest';
import { GAME_CONFIG, type GameConfig } from '../src/config/game.ts';
import { PAYLINES } from '../src/config/paylines.ts';
import { PAYTABLE } from '../src/config/paytable.ts';
import { REEL_STRIPS } from '../src/config/reels.ts';
import { isScatter, SYMBOL_IDS, type SymbolId } from '../src/config/symbols.ts';
import { mulberry32 } from '../src/engine/rng.ts';
import { SlotMachine } from '../src/engine/SlotMachine.ts';
import { validateConfig } from '../src/engine/validate.ts';

const newMachine = (game: GameConfig = GAME_CONFIG, balance?: number) =>
  new SlotMachine({ game, paylines: PAYLINES, paytable: PAYTABLE, strips: REEL_STRIPS, rng: mulberry32(7), balance });

/** Stops that put a Scatter in the top row of reels 2, 3 and 4. */
const scatterStops = (): number[] =>
  REEL_STRIPS.map((strip, reel) => (reel >= 1 && reel <= 3 ? strip.findIndex((s) => isScatter(s)) : 0));

describe('configuration', () => {
  it('is valid', () => {
    expect(validateConfig(GAME_CONFIG, PAYLINES, PAYTABLE, REEL_STRIPS)).toEqual([]);
  });

  it('has 15 symbols and 20 distinct paylines', () => {
    expect(SYMBOL_IDS).toHaveLength(15);
    expect(PAYLINES).toHaveLength(20);
    expect(new Set(PAYLINES.map((l) => l.join())).size).toBe(20);
  });

  it('only places Scatters on reels 2, 3 and 4, never two in view on one reel', () => {
    REEL_STRIPS.forEach((strip, reel) => {
      const idx = strip.flatMap((s, i) => (isScatter(s) ? [i] : []));
      if (reel === 0 || reel === 4) expect(idx).toEqual([]);
      else expect(idx.length).toBeGreaterThan(0);
      for (let i = 0; i < strip.length; i++) {
        const view = [0, 1, 2].map((r) => strip[(i + r) % strip.length]!);
        expect(view.filter((s: SymbolId) => isScatter(s)).length).toBeLessThanOrEqual(1);
      }
    });
  });

  it('reports a Scatter on reel 1 as an error', () => {
    const bad = [['SCATTER', 'LEMON', 'LEMON'] as SymbolId[], ...REEL_STRIPS.slice(1)];
    expect(validateConfig(GAME_CONFIG, PAYLINES, PAYTABLE, bad)).toContain('Scatter is not allowed on reel 1.');
  });
});

describe('SlotMachine', () => {
  it('deducts the bet when a paid spin starts and pays the win when it finishes', () => {
    const m = newMachine();
    const start = m.balance;
    const o = m.startSpin();
    expect(m.balance).toBe(start - m.bet);
    const s = m.finishSpin();
    expect(s.balance).toBe(start - o.bet + o.totalWin);
    expect(o.totalWin).toBe(o.lineWins.reduce((t, w) => t + w.payout, 0));
  });

  it('refuses to start a second spin while one is in progress', () => {
    const m = newMachine();
    m.startSpin();
    expect(m.canSpin()).toBe(false);
    expect(() => m.startSpin()).toThrow(/already in progress/);
    m.finishSpin();
    expect(m.canSpin()).toBe(true);
  });

  it('refuses a spin the balance cannot cover', () => {
    const m = newMachine(GAME_CONFIG, 10);
    expect(m.canSpin()).toBe(false);
    expect(() => m.startSpin()).toThrow(/Not enough credits/);
    expect(m.canResetCredits()).toBe(true);
    m.resetCredits();
    expect(m.balance).toBe(GAME_CONFIG.startingBalance);
  });

  it('awards 6 free games for 3 Scatters, without charging for them', () => {
    const m = newMachine();
    m.setBetIndex(2);
    const bet = m.bet;
    const trigger = m.startSpin(scatterStops());
    expect(trigger.scatters).toHaveLength(3);
    expect(trigger.freeGamesAwarded).toBe(6);
    const s = m.finishSpin();
    expect(s.freeGamesStarted).toBe(true);
    expect(m.inFreeGames).toBe(true);
    expect(m.freeGames.remaining).toBe(6);
    expect(() => m.setBetIndex(0)).toThrow();

    let totalWin = 0;
    for (let n = 1; n <= 6; n++) {
      const before = m.balance;
      const o = m.startSpin();
      expect(o.isFreeGame).toBe(true);
      expect(o.freeGameNumber).toBe(n);
      expect(o.bet).toBe(bet);
      expect(m.balance).toBe(before); // no bet taken
      expect(m.freeGames.remaining).toBe(6 - n);
      const fs = m.finishSpin();
      totalWin += o.totalWin;
      expect(fs.balance).toBe(before + o.totalWin);
      expect(fs.freeGamesEnded).toBe(n === 6);
    }
    expect(m.inFreeGames).toBe(false);
    expect(m.freeGames.totalWin).toBe(totalWin);
  });

  it('does not retrigger free games (default rule)', () => {
    const m = newMachine();
    m.startSpin(scatterStops());
    m.finishSpin();
    const o = m.startSpin(scatterStops());
    expect(o.scatters).toHaveLength(3);
    expect(o.freeGamesAwarded).toBe(0);
    m.finishSpin();
    expect(m.freeGames.remaining).toBe(5);
  });

  it('can retrigger when the config allows it', () => {
    const game = { ...GAME_CONFIG, freeGames: { ...GAME_CONFIG.freeGames, allowRetrigger: true } };
    const m = newMachine(game);
    m.startSpin(scatterStops());
    m.finishSpin();
    m.startSpin(scatterStops());
    m.finishSpin();
    expect(m.freeGames.remaining).toBe(5 + 6);
  });
});
