/**
 * Symbol definitions. Exactly 15 symbol types:
 *   1 Wild, 1 Scatter, 5 high-paying and 8 low-paying symbols.
 *
 * The artwork for each id lives in `src/view/symbolArt.ts`; payouts live in
 * `paytable.ts`; how often a symbol appears is set in `reels.ts`.
 */
export const SYMBOL_IDS = [
  'WILD',
  'SCATTER',
  // high-paying
  'CROWN',
  'DIAMOND',
  'SEVEN',
  'BELL',
  'BAR',
  // low-paying
  'WATERMELON',
  'GRAPES',
  'STRAWBERRY',
  'APPLE',
  'ORANGE',
  'BLUEBERRY',
  'LEMON',
  'CHERRY',
] as const;

export type SymbolId = (typeof SYMBOL_IDS)[number];
export type SymbolKind = 'wild' | 'scatter' | 'high' | 'low';

export interface SymbolDef {
  readonly id: SymbolId;
  readonly name: string;
  readonly kind: SymbolKind;
  /** Accent colour used by the UI (rules, messages). */
  readonly color: number;
}

export const SYMBOLS: Readonly<Record<SymbolId, SymbolDef>> = {
  WILD: { id: 'WILD', name: 'Wild', kind: 'wild', color: 0x2fd27a },
  SCATTER: { id: 'SCATTER', name: 'Scatter', kind: 'scatter', color: 0xff5fd2 },
  CROWN: { id: 'CROWN', name: 'Crown', kind: 'high', color: 0xffd34d },
  DIAMOND: { id: 'DIAMOND', name: 'Diamond', kind: 'high', color: 0x4fd8ff },
  SEVEN: { id: 'SEVEN', name: 'Lucky 7', kind: 'high', color: 0xff3b3b },
  BELL: { id: 'BELL', name: 'Bell', kind: 'high', color: 0xffb02e },
  BAR: { id: 'BAR', name: 'Bar', kind: 'high', color: 0x9fb4ff },
  WATERMELON: { id: 'WATERMELON', name: 'Watermelon', kind: 'low', color: 0x3fbf4f },
  GRAPES: { id: 'GRAPES', name: 'Grapes', kind: 'low', color: 0xa45ee5 },
  STRAWBERRY: { id: 'STRAWBERRY', name: 'Strawberry', kind: 'low', color: 0xe8253a },
  APPLE: { id: 'APPLE', name: 'Green Apple', kind: 'low', color: 0x7fd63a },
  ORANGE: { id: 'ORANGE', name: 'Orange', kind: 'low', color: 0xff9a1f },
  BLUEBERRY: { id: 'BLUEBERRY', name: 'Blueberry', kind: 'low', color: 0x4f6ff0 },
  LEMON: { id: 'LEMON', name: 'Lemon', kind: 'low', color: 0xffe14d },
  CHERRY: { id: 'CHERRY', name: 'Cherry', kind: 'low', color: 0xd7193a },
};

export const WILD_ID = 'WILD' satisfies SymbolId;
export const SCATTER_ID = 'SCATTER' satisfies SymbolId;

export const isWild = (id: SymbolId): boolean => SYMBOLS[id].kind === 'wild';
export const isScatter = (id: SymbolId): boolean => SYMBOLS[id].kind === 'scatter';
