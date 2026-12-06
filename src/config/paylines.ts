/**
 * The 20 fixed paylines. Each entry lists the row (0 = top, 1 = middle,
 * 2 = bottom) used on reels 1..5. Wins are read left to right from reel 1.
 *
 * The rules screen and the line markers beside the reels are generated from
 * this list, so editing it updates the whole game.
 */
export type Payline = readonly [number, number, number, number, number];

export const PAYLINES: readonly Payline[] = [
  [1, 1, 1, 1, 1], //  1  middle row
  [0, 0, 0, 0, 0], //  2  top row
  [2, 2, 2, 2, 2], //  3  bottom row
  [0, 1, 2, 1, 0], //  4  V
  [2, 1, 0, 1, 2], //  5  inverted V
  [0, 0, 1, 2, 2], //  6  step down
  [2, 2, 1, 0, 0], //  7  step up
  [1, 0, 0, 0, 1], //  8
  [1, 2, 2, 2, 1], //  9
  [1, 0, 1, 2, 1], // 10  zig-zag
  [1, 2, 1, 0, 1], // 11  zag-zig
  [0, 1, 0, 1, 0], // 12  W (top)
  [2, 1, 2, 1, 2], // 13  M (bottom)
  [0, 1, 1, 1, 0], // 14
  [2, 1, 1, 1, 2], // 15
  [1, 1, 0, 1, 1], // 16
  [1, 1, 2, 1, 1], // 17
  [0, 0, 2, 0, 0], // 18
  [2, 2, 0, 2, 2], // 19
  [0, 2, 0, 2, 0], // 20
];

/** Distinct colour per payline (used for drawn lines, markers and the rules diagram). */
export const PAYLINE_COLORS: readonly number[] = PAYLINES.map((_, i) => {
  const hue = (i * 360) / PAYLINES.length;
  return hslToHex(hue, 0.85, 0.6);
});

function hslToHex(h: number, s: number, l: number): number {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to255 = (x: number) => Math.round(x * 255);
  return (to255(f(0)) << 16) | (to255(f(8)) << 8) | to255(f(4));
}
