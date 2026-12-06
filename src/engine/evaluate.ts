import type { Payline } from '../config/paylines.ts';
import type { PayingSymbolId, Paytable } from '../config/paytable.ts';
import { isScatter, isWild, WILD_ID, type SymbolId } from '../config/symbols.ts';

/** grid[reel][row] */
export type Grid = readonly (readonly SymbolId[])[];

export interface Position {
  readonly reel: number;
  readonly row: number;
}

export interface LineWin {
  /** Zero-based index into PAYLINES. */
  readonly lineIndex: number;
  /** The symbol the line pays as (WILD when the Wilds' own pay is higher). */
  readonly symbol: PayingSymbolId;
  /** Symbols in a row from reel 1. */
  readonly count: number;
  readonly multiplier: number;
  /** multiplier × line bet, in credits. */
  readonly payout: number;
  /** The cells that make up the win (the first `count` cells of the line). */
  readonly positions: readonly Position[];
}

interface LinePay {
  symbol: PayingSymbolId;
  count: number;
  multiplier: number;
}

/**
 * Best pay for one line of symbols read left to right from reel 1.
 *
 * - Wild substitutes for every symbol except Scatter.
 * - A Scatter never pays on a line and breaks the run.
 * - If the line starts with Wilds, both readings are checked: the Wilds' own
 *   pay and the pay of the first non-Wild symbol (with the Wilds substituting).
 *   Only the higher one is paid.
 */
export function evaluateLine(symbols: readonly SymbolId[], paytable: Paytable): LinePay | null {
  const first = symbols[0];
  if (first === undefined || isScatter(first)) return null;

  let wildRun = 0;
  while (wildRun < symbols.length && isWild(symbols[wildRun]!)) wildRun++;

  let best: LinePay | null = null;
  const wildMultiplier = paytable[WILD_ID][wildRun] ?? 0;
  if (wildMultiplier > 0) best = { symbol: WILD_ID, count: wildRun, multiplier: wildMultiplier };

  const target = symbols[wildRun];
  if (target !== undefined && !isScatter(target)) {
    let count = wildRun;
    while (count < symbols.length && (symbols[count] === target || isWild(symbols[count]!))) count++;
    const multiplier = paytable[target as PayingSymbolId][count] ?? 0;
    if (multiplier > (best?.multiplier ?? 0)) {
      best = { symbol: target as PayingSymbolId, count, multiplier };
    }
  }
  return best;
}

export function evaluateLines(
  grid: Grid,
  paylines: readonly Payline[],
  paytable: Paytable,
  lineBet: number,
): LineWin[] {
  const wins: LineWin[] = [];
  paylines.forEach((line, lineIndex) => {
    const symbols = line.map((row, reel) => grid[reel]![row]!);
    const pay = evaluateLine(symbols, paytable);
    if (!pay) return;
    wins.push({
      lineIndex,
      ...pay,
      payout: pay.multiplier * lineBet,
      positions: line.slice(0, pay.count).map((row, reel) => ({ reel, row })),
    });
  });
  return wins;
}

/** Every visible Scatter, anywhere on the reels. */
export function findScatters(grid: Grid): Position[] {
  const found: Position[] = [];
  grid.forEach((column, reel) =>
    column.forEach((id, row) => {
      if (isScatter(id)) found.push({ reel, row });
    }),
  );
  return found;
}
