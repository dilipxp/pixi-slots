import { isScatter, type SymbolId } from '../config/symbols.ts';
import { mulberry32, randomInt } from './rng.ts';

/** How many copies of each symbol a reel strip contains. */
export type StripWeights = Readonly<Partial<Record<SymbolId, number>>>;

/**
 * Builds a reel strip from symbol counts: expands the counts, shuffles them
 * with a seeded RNG (so the strip is stable between loads), then moves
 * Scatters so that no two are closer than `minScatterGap` positions apart
 * (the strip loops, so distance wraps around).
 */
export function buildStrip(weights: StripWeights, seed: number, minScatterGap = 3): SymbolId[] {
  const strip: SymbolId[] = [];
  for (const [id, count] of Object.entries(weights) as [SymbolId, number][]) {
    for (let i = 0; i < count; i++) strip.push(id);
  }
  const rng = mulberry32(seed);
  for (let i = strip.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    [strip[i], strip[j]] = [strip[j]!, strip[i]!];
  }
  spaceScatters(strip, minScatterGap, rng);
  return strip;
}

const circularDistance = (a: number, b: number, len: number) => {
  const d = Math.abs(a - b);
  return Math.min(d, len - d);
};

function spaceScatters(strip: SymbolId[], gap: number, rng: () => number): void {
  const len = strip.length;
  const scatterAt = () => strip.flatMap((s, i) => (isScatter(s) ? [i] : []));
  const fits = (pos: number, ignore: number) =>
    scatterAt().every((s) => s === ignore || circularDistance(s, pos, len) >= gap);

  for (let guard = 0; guard < 1000; guard++) {
    const crowded = scatterAt().find((i) => !fits(i, i));
    if (crowded === undefined) return;
    const start = randomInt(rng, len);
    let moved = false;
    for (let k = 0; k < len && !moved; k++) {
      const j = (start + k) % len;
      if (!isScatter(strip[j]!) && fits(j, crowded)) {
        [strip[crowded], strip[j]] = [strip[j]!, strip[crowded]!];
        moved = true;
      }
    }
    if (!moved) break;
  }
  if (scatterAt().some((i) => !fits(i, i))) {
    throw new Error(`Cannot space Scatters ${gap} apart on a strip of ${len}; add more symbols.`);
  }
}

/** Visible window: `rows` symbols starting at `stop` (wrapping). */
export function windowAt(strip: readonly SymbolId[], stop: number, rows: number): SymbolId[] {
  return Array.from({ length: rows }, (_, r) => strip[(stop + r) % strip.length]!);
}
