import type { BigWinTier, GameConfig } from '../config/game.ts';
import type { Payline } from '../config/paylines.ts';
import type { Paytable } from '../config/paytable.ts';
import type { SymbolId } from '../config/symbols.ts';
import { bigWinTier } from './bigWin.ts';
import { evaluateLines, findScatters, type Grid, type LineWin, type Position } from './evaluate.ts';
import { windowAt } from './reelStrip.ts';
import { cryptoRng, randomInt, type Rng } from './rng.ts';

export interface SlotSetup {
  readonly game: GameConfig;
  readonly paylines: readonly Payline[];
  readonly paytable: Paytable;
  readonly strips: readonly (readonly SymbolId[])[];
  readonly rng?: Rng;
  readonly balance?: number;
}

export interface SpinOutcome {
  readonly isFreeGame: boolean;
  /** 1-based number of this free game (0 for a paid spin). */
  readonly freeGameNumber: number;
  readonly bet: number;
  readonly lineBet: number;
  readonly stops: readonly number[];
  readonly grid: Grid;
  readonly lineWins: readonly LineWin[];
  readonly totalWin: number;
  readonly scatters: readonly Position[];
  /** Free games awarded by this spin (0 if none). */
  readonly freeGamesAwarded: number;
  /** Big win tier reached (base game only; always null in free games). */
  readonly bigWin: BigWinTier | null;
}

export interface SpinSettlement {
  readonly outcome: SpinOutcome;
  readonly balance: number;
  readonly freeGamesRemaining: number;
  readonly freeGamesStarted: boolean;
  readonly freeGamesEnded: boolean;
  /** Total won across the current/just-finished free games session. */
  readonly freeGamesTotalWin: number;
}

export interface FreeGamesState {
  readonly remaining: number;
  readonly played: number;
  readonly awarded: number;
  readonly bet: number;
  readonly totalWin: number;
}

/**
 * Pure game logic (no rendering). A spin is two steps so the UI can animate
 * in between:
 *   1. startSpin()  – takes the bet (paid spins only) and decides the result.
 *   2. finishSpin() – pays the win and moves the free games on.
 * A second startSpin() before finishSpin() throws, so a spin can never be
 * started twice.
 */
export class SlotMachine {
  private readonly setup: SlotSetup;
  private readonly rng: Rng;
  private _balance: number;
  private _betIndex: number;
  private pending: SpinOutcome | null = null;
  private fg: FreeGamesState = { remaining: 0, played: 0, awarded: 0, bet: 0, totalWin: 0 };

  constructor(setup: SlotSetup) {
    this.setup = setup;
    this.rng = setup.rng ?? cryptoRng;
    this._balance = setup.balance ?? setup.game.startingBalance;
    this._betIndex = setup.game.defaultBetIndex;
  }

  get balance(): number {
    return this._balance;
  }
  get betIndex(): number {
    return this._betIndex;
  }
  get betLevels(): readonly number[] {
    return this.setup.game.betLevels;
  }
  /** Current total bet. During free games: the bet of the triggering spin. */
  get bet(): number {
    return this.inFreeGames ? this.fg.bet : this.betLevels[this._betIndex]!;
  }
  get lineBet(): number {
    return this.bet / this.setup.paylines.length;
  }
  get isSpinning(): boolean {
    return this.pending !== null;
  }
  get inFreeGames(): boolean {
    return this.fg.remaining > 0;
  }
  get freeGames(): FreeGamesState {
    return { ...this.fg };
  }

  canSpin(): boolean {
    return !this.isSpinning && (this.inFreeGames || this._balance >= this.bet);
  }

  canChangeBet(): boolean {
    return !this.isSpinning && !this.inFreeGames;
  }

  setBetIndex(index: number): void {
    if (!this.canChangeBet()) throw new Error('The bet cannot change during a spin or free games.');
    this._betIndex = Math.max(0, Math.min(this.betLevels.length - 1, index));
  }

  /** Demo credits only: tops the balance back up once it can no longer cover the minimum bet. */
  canResetCredits(): boolean {
    return !this.isSpinning && !this.inFreeGames && this._balance < Math.min(...this.betLevels);
  }

  resetCredits(): void {
    if (!this.canResetCredits()) throw new Error('Credits can only be reset when they run out.');
    this._balance = this.setup.game.startingBalance;
  }

  startSpin(forcedStops?: readonly number[]): SpinOutcome {
    if (this.pending) throw new Error('A spin is already in progress.');
    const { game, strips, paylines, paytable } = this.setup;

    const isFreeGame = this.inFreeGames;
    const bet = this.bet;
    if (isFreeGame) {
      this.fg = { ...this.fg, remaining: this.fg.remaining - 1, played: this.fg.played + 1 };
    } else {
      if (this._balance < bet) throw new Error('Not enough credits for this bet.');
      this._balance -= bet;
    }

    const stops = forcedStops
      ? strips.map((s, i) => ((forcedStops[i] ?? 0) % s.length + s.length) % s.length)
      : strips.map((s) => randomInt(this.rng, s.length));
    const grid = strips.map((strip, i) => windowAt(strip, stops[i]!, game.rows));
    const lineBet = bet / paylines.length;
    const lineWins = evaluateLines(grid, paylines, paytable, lineBet);
    const scatters = findScatters(grid);
    const triggered = scatters.length >= game.freeGames.scatterTrigger;
    const freeGamesAwarded =
      triggered && (!isFreeGame || game.freeGames.allowRetrigger) ? game.freeGames.award : 0;

    const totalWin = lineWins.reduce((sum, w) => sum + w.payout, 0);
    this.pending = {
      isFreeGame,
      freeGameNumber: isFreeGame ? this.fg.played : 0,
      bet,
      lineBet,
      stops,
      grid,
      lineWins,
      totalWin,
      scatters,
      freeGamesAwarded,
      bigWin: bigWinTier({ totalWin, bet, isFreeGame }, game.bigWinTiers),
    };
    return this.pending;
  }

  finishSpin(): SpinSettlement {
    const outcome = this.pending;
    if (!outcome) throw new Error('No spin in progress.');
    this.pending = null;

    this._balance += outcome.totalWin;
    let freeGamesStarted = false;

    if (outcome.isFreeGame) {
      this.fg = { ...this.fg, totalWin: this.fg.totalWin + outcome.totalWin };
    }
    if (outcome.freeGamesAwarded > 0) {
      if (outcome.isFreeGame) {
        this.fg = {
          ...this.fg,
          remaining: this.fg.remaining + outcome.freeGamesAwarded,
          awarded: this.fg.awarded + outcome.freeGamesAwarded,
        };
      } else {
        this.fg = {
          remaining: outcome.freeGamesAwarded,
          played: 0,
          awarded: outcome.freeGamesAwarded,
          bet: outcome.bet,
          totalWin: 0,
        };
        freeGamesStarted = true;
      }
    }

    return {
      outcome,
      balance: this._balance,
      freeGamesRemaining: this.fg.remaining,
      freeGamesStarted,
      freeGamesEnded: outcome.isFreeGame && this.fg.remaining === 0,
      freeGamesTotalWin: this.fg.totalWin,
    };
  }
}
