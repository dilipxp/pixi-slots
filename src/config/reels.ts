import { buildStrip, type StripWeights } from '../engine/reelStrip.ts';
import type { SymbolId } from './symbols.ts';

/**
 * Reel behaviour. Each reel is a looping strip of symbols; a spin picks a
 * random stop position on every strip and shows 3 consecutive symbols.
 *
 * The weights below say how many copies of each symbol a strip holds. Strips
 * are shuffled with a fixed seed, so they are the same on every load, and
 * Scatters are spaced at least 3 apart so a reel never shows two at once.
 *
 * The Scatter must only appear on reels 2, 3 and 4 (`GAME_CONFIG.scatterReels`);
 * `validateConfig` refuses to start the game if it is placed anywhere else.
 */
const OUTER_REEL: StripWeights = {
  WILD: 2,
  CROWN: 2,
  DIAMOND: 2,
  SEVEN: 2,
  BELL: 3,
  BAR: 3,
  WATERMELON: 4,
  GRAPES: 4,
  STRAWBERRY: 5,
  APPLE: 5,
  ORANGE: 6,
  BLUEBERRY: 6,
  LEMON: 7,
  CHERRY: 7,
};

const INNER_REEL: StripWeights = {
  ...OUTER_REEL,
  WILD: 4,
  SCATTER: 4,
};

export const REEL_WEIGHTS: readonly StripWeights[] = [
  OUTER_REEL, // reel 1 – no Scatter
  INNER_REEL, // reel 2
  INNER_REEL, // reel 3
  INNER_REEL, // reel 4
  OUTER_REEL, // reel 5 – no Scatter
];

export const REEL_STRIPS: readonly (readonly SymbolId[])[] = REEL_WEIGHTS.map((weights, i) =>
  buildStrip(weights, 0x51a7 + i * 7919),
);
