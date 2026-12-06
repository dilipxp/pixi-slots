import { BlurFilter, Container, Graphics, Sprite, type Texture, type Ticker } from 'pixi.js';
import type { SymbolId } from '../config/symbols.ts';
import { CELL, ROWS } from './layout.ts';
import { Ease, tween } from './tween.ts';

/**
 * One reel column. While spinning it builds a temporary strip:
 *   [target symbols] [filler from the reel strip] [currently visible symbols]
 * and scrolls it down until the target symbols sit in the window.
 */
export class ReelView extends Container {
  private readonly textures: Record<SymbolId, Texture>;
  private readonly strip: readonly SymbolId[];
  private readonly content = new Container();
  private readonly blur = new BlurFilter({ strength: 0, quality: 2 });
  private sprites: Sprite[] = [];
  private ids: SymbolId[] = [];

  constructor(textures: Record<SymbolId, Texture>, strip: readonly SymbolId[], initial: readonly SymbolId[]) {
    super();
    this.textures = textures;
    this.strip = strip;
    const mask = new Graphics().rect(0, 0, CELL, CELL * ROWS).fill(0xffffff);
    this.addChild(this.content, mask);
    this.content.mask = mask;
    this.setSymbols(initial);
  }

  /** The sprite shown in a visible row (for highlighting wins). */
  spriteAt(row: number): Sprite {
    return this.sprites[row]!;
  }

  setSymbols(ids: readonly SymbolId[]): void {
    this.content.removeChildren().forEach((c) => c.destroy());
    this.ids = [...ids];
    this.sprites = ids.map((id, row) => this.makeSprite(id, row));
    this.content.y = 0;
  }

  private makeSprite(id: SymbolId, slot: number): Sprite {
    const s = new Sprite(this.textures[id]);
    s.anchor.set(0.5);
    s.position.set(CELL / 2, slot * CELL + CELL / 2);
    this.content.addChild(s);
    return s;
  }

  /**
   * Spin to `target` (top to bottom). `stop` is the target's index on the
   * reel strip, used to show the real strip symbols scrolling past.
   */
  async spin(ticker: Ticker, target: readonly SymbolId[], stop: number, fillerCount: number, duration: number): Promise<void> {
    const len = this.strip.length;
    const filler = Array.from({ length: fillerCount }, (_, i) => this.strip[(stop + ROWS + i) % len]!);
    const sequence = [...target, ...filler, ...this.ids];
    const travel = (sequence.length - ROWS) * CELL;

    this.content.removeChildren().forEach((c) => c.destroy());
    sequence.forEach((id, i) => this.makeSprite(id, i));
    this.content.y = -travel;

    // Short wind-up, then a fast scroll that settles with a small bounce.
    await tween(ticker, 110, (t) => (this.content.y = -travel - 18 * t), Ease.outCubic);
    this.content.filters = [this.blur];
    this.blur.strengthX = 0;
    await tween(
      ticker,
      duration,
      (t) => {
        this.content.y = -travel - 18 + (travel + 18) * t;
        this.blur.strengthY = t < 0.85 ? 10 : 10 * (1 - (t - 0.85) / 0.15);
      },
      Ease.outBack,
    );
    this.content.filters = [];
    this.setSymbols(target);
  }
}
