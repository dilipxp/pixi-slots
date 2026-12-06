import type { GameConfig } from '../config/game.ts';
import type { Payline } from '../config/paylines.ts';
import type { Paytable } from '../config/paytable.ts';
import { SYMBOL_IDS, SYMBOLS, type SymbolId } from '../config/symbols.ts';

/**
 * Checks the editable configuration for mistakes and returns a list of
 * problems (empty = valid). The game refuses to start on an invalid config,
 * and the unit tests run this too.
 */
export function validateConfig(
  game: GameConfig,
  paylines: readonly Payline[],
  paytable: Paytable,
  strips: readonly (readonly SymbolId[])[],
): string[] {
  const errors: string[] = [];
  const kinds = SYMBOL_IDS.map((id) => SYMBOLS[id].kind);
  const count = (k: string) => kinds.filter((x) => x === k).length;

  if (SYMBOL_IDS.length !== 15) errors.push(`Expected 15 symbols, found ${SYMBOL_IDS.length}.`);
  if (count('high') !== 5) errors.push(`Expected 5 high symbols, found ${count('high')}.`);
  if (count('low') !== 8) errors.push(`Expected 8 low symbols, found ${count('low')}.`);
  if (count('wild') !== 1) errors.push(`Expected 1 Wild, found ${count('wild')}.`);
  if (count('scatter') !== 1) errors.push(`Expected 1 Scatter, found ${count('scatter')}.`);

  for (const id of SYMBOL_IDS) {
    if (SYMBOLS[id].kind === 'scatter') continue;
    const pays = paytable[id as keyof Paytable];
    if (!pays || Object.keys(pays).length === 0) errors.push(`Symbol ${id} has no paytable entry.`);
  }

  const seen = new Set<string>();
  paylines.forEach((line, i) => {
    if (line.length !== game.reels) errors.push(`Payline ${i + 1} must cover ${game.reels} reels.`);
    if (line.some((r) => r < 0 || r >= game.rows || !Number.isInteger(r)))
      errors.push(`Payline ${i + 1} uses a row outside 0..${game.rows - 1}.`);
    const key = line.join(',');
    if (seen.has(key)) errors.push(`Payline ${i + 1} duplicates another payline.`);
    seen.add(key);
  });

  for (const bet of game.betLevels) {
    if (bet <= 0 || bet % paylines.length !== 0)
      errors.push(`Bet ${bet} must be positive and divisible by ${paylines.length} paylines.`);
  }

  game.bigWinTiers.forEach((tier, i) => {
    if (!(tier.minMultiplier > 0)) errors.push(`Big win tier "${tier.name}" needs a positive minMultiplier.`);
    const prev = game.bigWinTiers[i - 1];
    if (prev && tier.minMultiplier <= prev.minMultiplier)
      errors.push(`Big win tiers must be listed lowest first ("${tier.name}").`);
  });

  if (strips.length !== game.reels) errors.push(`Expected ${game.reels} reel strips.`);
  strips.forEach((strip, reel) => {
    if (strip.length < game.rows) errors.push(`Reel ${reel + 1} strip is too short.`);
    strip.forEach((id) => {
      if (!(id in SYMBOLS)) errors.push(`Reel ${reel + 1} has unknown symbol ${id}.`);
    });
    const hasScatter = strip.some((id) => SYMBOLS[id]?.kind === 'scatter');
    if (hasScatter && !game.scatterReels.includes(reel))
      errors.push(`Scatter is not allowed on reel ${reel + 1}.`);
  });

  return errors;
}
