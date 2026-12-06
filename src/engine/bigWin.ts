import type { BigWinTier } from '../config/game.ts';

/**
 * The big win tier a spin reaches, or null.
 * Big wins are a base-game feature: free games always return null.
 * A tier is reached when totalWin ≥ minMultiplier × total bet; the highest
 * tier reached wins.
 */
export function bigWinTier(
  spin: { readonly totalWin: number; readonly bet: number; readonly isFreeGame: boolean },
  tiers: readonly BigWinTier[],
): BigWinTier | null {
  if (spin.isFreeGame || spin.totalWin <= 0) return null;
  let reached: BigWinTier | null = null;
  for (const tier of tiers) {
    if (spin.totalWin >= tier.minMultiplier * spin.bet && (!reached || tier.minMultiplier > reached.minMultiplier)) {
      reached = tier;
    }
  }
  return reached;
}
