/**
 * A big win celebration level. A paid (base game) spin reaches a tier when
 * its total win is at least `minMultiplier` × the total bet.
 */
export interface BigWinTier {
  readonly name: string;
  readonly minMultiplier: number;
}

/** General game settings. All values are demo credits: there is no real money. */
export interface GameConfig {
  readonly reels: number;
  readonly rows: number;
  /** Demo credits given at start (and when the player resets credits). */
  readonly startingBalance: number;
  /** Selectable TOTAL bets. Each must be divisible by the number of paylines. */
  readonly betLevels: readonly number[];
  readonly defaultBetIndex: number;
  /** Zero-based reel indexes where the Scatter is allowed to appear. */
  readonly scatterReels: readonly number[];
  readonly freeGames: {
    /** Number of free games awarded. */
    readonly award: number;
    /** Scatters needed anywhere on the reels to trigger. */
    readonly scatterTrigger: number;
    /** If true, scatters during free games add another `award` free games. */
    readonly allowRetrigger: boolean;
  };
  /**
   * Big win celebration tiers, lowest first. Base game only: free games never
   * show a big win. The highest tier reached is shown.
   */
  readonly bigWinTiers: readonly BigWinTier[];
}

export const GAME_CONFIG: GameConfig = {
  reels: 5,
  rows: 3,
  startingBalance: 5000,
  betLevels: [20, 40, 60, 100, 200, 400],
  defaultBetIndex: 0,
  scatterReels: [1, 2, 3], // reels 2, 3 and 4
  freeGames: {
    award: 6,
    scatterTrigger: 3,
    allowRetrigger: false,
  },
  bigWinTiers: [
    { name: 'BIG WIN', minMultiplier: 10 }, //  win ≥ 10× total bet
    { name: 'MEGA WIN', minMultiplier: 25 }, // win ≥ 25× total bet
    { name: 'EPIC WIN', minMultiplier: 50 }, // win ≥ 50× total bet
  ],
};
