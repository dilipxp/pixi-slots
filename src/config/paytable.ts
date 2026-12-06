import type { SymbolId } from './symbols.ts';

/** Every symbol except the Scatter pays on paylines. */
export type PayingSymbolId = Exclude<SymbolId, 'SCATTER'>;

/** Map of "number of symbols in a row from reel 1" -> multiplier. */
export type Pays = Readonly<Partial<Record<number, number>>>;

export type Paytable = Readonly<Record<PayingSymbolId, Pays>>;

/**
 * Line pays, as multipliers of the LINE bet (total bet / 20).
 *
 * Edit freely: add a `2: n` entry to make a symbol pay for two in a row,
 * or change any value. The rules screen is generated from this table, so it
 * always shows exactly what the game pays.
 */
export const PAYTABLE: Paytable = {
  // Wild also pays on its own when 3+ Wilds start a line.
  WILD: { 3: 150, 4: 750, 5: 3000 },

  // High-paying symbols
  CROWN: { 3: 100, 4: 400, 5: 1500 },
  DIAMOND: { 3: 80, 4: 300, 5: 1200 },
  SEVEN: { 3: 70, 4: 250, 5: 1000 },
  BELL: { 3: 50, 4: 200, 5: 700 },
  BAR: { 3: 40, 4: 160, 5: 500 },

  // Low-paying symbols
  WATERMELON: { 3: 30, 4: 100, 5: 350 },
  GRAPES: { 3: 28, 4: 90, 5: 300 },
  STRAWBERRY: { 3: 22, 4: 75, 5: 250 },
  APPLE: { 3: 22, 4: 70, 5: 220 },
  ORANGE: { 3: 18, 4: 55, 5: 200 },
  BLUEBERRY: { 3: 16, 4: 55, 5: 175 },
  LEMON: { 3: 14, 4: 45, 5: 140 },
  CHERRY: { 3: 14, 4: 40, 5: 125 },
};
