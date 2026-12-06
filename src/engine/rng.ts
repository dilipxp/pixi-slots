/** Returns a float in [0, 1). */
export type Rng = () => number;

/** Default RNG for play: the browser's cryptographic generator. */
export const cryptoRng: Rng = () => {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0]! / 0x1_0000_0000;
};

/** Small deterministic RNG, used to shuffle reel strips and in tests. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}

export const randomInt = (rng: Rng, maxExclusive: number): number =>
  Math.floor(rng() * maxExclusive);
