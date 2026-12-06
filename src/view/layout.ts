/** Logical layout of the game scene (scaled to fit the window). */
export const CELL = 140;
export const REEL_GAP = 10;
export const ROWS = 3;
export const REELS = 5;

export const REELS_W = REELS * CELL + (REELS - 1) * REEL_GAP;
export const REELS_H = ROWS * CELL;

export const SCENE_W = REELS_W + 2 * 90;
export const SCENE_H = 640;

export const REELS_X = (SCENE_W - REELS_W) / 2;
export const REELS_Y = 108;

export const cellCenter = (reel: number, row: number) => ({
  x: REELS_X + reel * (CELL + REEL_GAP) + CELL / 2,
  y: REELS_Y + row * CELL + CELL / 2,
});
