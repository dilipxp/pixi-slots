import type { Ticker } from 'pixi.js';

export type Ease = (t: number) => number;

export const Ease = {
  linear: (t: number) => t,
  outCubic: (t: number) => 1 - (1 - t) ** 3,
  inQuad: (t: number) => t * t,
  outBack: (t: number) => {
    const c1 = 1.2;
    const c3 = c1 + 1;
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  },
} satisfies Record<string, Ease>;

/** Runs `update(easedProgress)` every frame for `ms`, resolving at the end. */
export function tween(ticker: Ticker, ms: number, update: (t: number) => void, ease: Ease = Ease.linear): Promise<void> {
  return new Promise((resolve) => {
    let elapsed = 0;
    const step = (tk: Ticker) => {
      elapsed += tk.deltaMS;
      const p = ms <= 0 ? 1 : Math.min(1, elapsed / ms);
      update(ease(p));
      if (p >= 1) {
        ticker.remove(step);
        resolve();
      }
    };
    ticker.add(step);
  });
}

export const wait = (ticker: Ticker, ms: number) => tween(ticker, ms, () => {});
