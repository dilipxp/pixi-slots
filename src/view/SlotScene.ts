import { Container, Graphics, Text, type Sprite, type Texture, type Ticker } from 'pixi.js';
import { PAYLINE_COLORS, type Payline } from '../config/paylines.ts';
import { SYMBOLS, type SymbolId } from '../config/symbols.ts';
import type { Grid, LineWin, Position } from '../engine/evaluate.ts';
import type { SpinOutcome } from '../engine/SlotMachine.ts';
import { CELL, cellCenter, REEL_GAP, REELS, REELS_H, REELS_W, REELS_X, REELS_Y, SCENE_H, SCENE_W } from './layout.ts';
import { ReelView } from './ReelView.ts';
import { Ease, tween, wait } from './tween.ts';

const FONT = 'Segoe UI, Roboto, Helvetica, Arial, sans-serif';
const FRAME_NORMAL = 0xd9a930;
const FRAME_FREE = 0xff5fd2;

/** Cancels a running win presentation when the next spin starts. */
interface Token {
  cancelled: boolean;
}

/**
 * Everything drawn with PixiJS: reels, frame, payline markers and lines,
 * status text, win highlights and banners. It holds no game rules; it only
 * shows what the SlotMachine decided.
 */
export class SlotScene extends Container {
  private readonly ticker: Ticker;
  private readonly paylines: readonly Payline[];
  private readonly reels: ReelView[] = [];
  private readonly frame = new Graphics();
  private readonly lineLayer = new Graphics();
  private readonly boxLayer = new Graphics();
  private readonly previewLayer = new Graphics();
  private readonly statusText: Text;
  private readonly messageText: Text;
  private readonly popupLayer = new Container();
  private pulsing: Sprite[] = [];
  private pulseTime = 0;
  private token: Token = { cancelled: true };
  private freeMode = false;

  constructor(
    ticker: Ticker,
    textures: Record<SymbolId, Texture>,
    strips: readonly (readonly SymbolId[])[],
    paylines: readonly Payline[],
    initial: Grid,
  ) {
    super();
    this.ticker = ticker;
    this.paylines = paylines;

    this.addChild(this.frame);
    strips.forEach((strip, i) => {
      const reel = new ReelView(textures, strip, initial[i]!);
      reel.position.set(REELS_X + i * (CELL + REEL_GAP), REELS_Y);
      this.reels.push(reel);
      this.addChild(reel);
    });
    this.addChild(this.lineLayer, this.boxLayer, this.previewLayer);
    this.drawFrame();
    this.addLineMarkers();

    this.statusText = new Text({
      text: '',
      style: { fontFamily: FONT, fontSize: 26, fontWeight: '800', fill: 0xffe9a8, letterSpacing: 2, align: 'center' },
    });
    this.statusText.anchor.set(0.5);
    this.statusText.position.set(SCENE_W / 2, 58);

    this.messageText = new Text({
      text: '',
      style: { fontFamily: FONT, fontSize: 26, fontWeight: '700', fill: 0xffffff, align: 'center' },
    });
    this.messageText.anchor.set(0.5);
    this.messageText.position.set(SCENE_W / 2, REELS_Y + REELS_H + 52);

    this.addChild(this.statusText, this.messageText, this.popupLayer);

    ticker.add((tk) => {
      if (!this.pulsing.length) return;
      this.pulseTime += tk.deltaMS / 1000;
      const s = 1 + 0.07 * Math.sin(this.pulseTime * 7);
      for (const sp of this.pulsing) sp.scale.set(s);
    });
  }

  // ---------- static decoration ----------

  private drawFrame(): void {
    const pad = 14;
    const color = this.freeMode ? FRAME_FREE : FRAME_NORMAL;
    this.frame
      .clear()
      .roundRect(REELS_X - pad, REELS_Y - pad, REELS_W + pad * 2, REELS_H + pad * 2, 22)
      .fill({ color: this.freeMode ? 0x2a0d3d : 0x0b1026, alpha: 0.92 })
      .stroke({ width: 6, color });
    for (let i = 0; i < REELS; i++) {
      this.frame
        .roundRect(REELS_X + i * (CELL + REEL_GAP), REELS_Y, CELL, REELS_H, 10)
        .fill({ color: 0xffffff, alpha: 0.04 });
    }
  }

  /** Numbered line markers: left side by start row, right side by end row. Hover to preview. */
  private addLineMarkers(): void {
    const sides: Array<{ x: number; rowOf: (l: Payline) => number }> = [
      { x: REELS_X - 52, rowOf: (l) => l[0] },
      { x: REELS_X + REELS_W + 22, rowOf: (l) => l[4] },
    ];
    for (const side of sides) {
      for (let row = 0; row < 3; row++) {
        const lines = this.paylines.map((l, i) => ({ l, i })).filter(({ l }) => side.rowOf(l) === row);
        const step = Math.min(19, (CELL - 4) / lines.length);
        lines.forEach(({ i }, k) => {
          const y = REELS_Y + row * CELL + CELL / 2 + (k - (lines.length - 1) / 2) * step;
          const badge = new Container();
          badge.addChild(
            new Graphics().roundRect(0, -step / 2 + 1, 30, step - 2, 4).fill(PAYLINE_COLORS[i]!),
          );
          const t = new Text({
            text: String(i + 1),
            style: { fontFamily: FONT, fontSize: Math.min(13, step - 4), fontWeight: '800', fill: 0x0b1026 },
          });
          t.anchor.set(0.5);
          t.position.set(15, 0);
          badge.addChild(t);
          badge.position.set(side.x, y);
          badge.eventMode = 'static';
          badge.cursor = 'help';
          badge.on('pointerover', () => this.previewLine(i));
          badge.on('pointerout', () => this.previewLine(null));
          this.addChild(badge);
        });
      }
    }
  }

  // ---------- status ----------

  setStatus(text: string, free = false): void {
    this.statusText.text = text;
    this.statusText.style.fill = free ? 0xffb3ef : 0xffe9a8;
    this.statusText.scale.set(1);
    this.statusText.scale.set(Math.min(1, (SCENE_W - 60) / this.statusText.width));
    if (free !== this.freeMode) {
      this.freeMode = free;
      this.drawFrame();
    }
  }

  setMessage(text: string): void {
    this.messageText.text = text;
    this.messageText.scale.set(1);
    this.messageText.scale.set(Math.min(1, (SCENE_W - 60) / Math.max(1, this.messageText.width)));
  }

  // ---------- spinning ----------

  async spin(grid: Grid, stops: readonly number[], turbo = false): Promise<void> {
    this.clearWins();
    this.setMessage('');
    const base = turbo ? 380 : 700;
    await Promise.all(
      this.reels.map(async (reel, i) => {
        await wait(this.ticker, i * (turbo ? 60 : 130));
        await reel.spin(this.ticker, grid[i]!, stops[i]!, 14 + i * 4, base + i * (turbo ? 60 : 140));
      }),
    );
  }

  // ---------- wins ----------

  clearWins(): void {
    this.token.cancelled = true;
    this.lineLayer.clear();
    this.boxLayer.clear();
    for (const sp of this.pulsing) sp.scale.set(1);
    this.pulsing = [];
    this.reels.forEach((r) => [0, 1, 2].forEach((row) => (r.spriteAt(row).alpha = 1)));
  }

  private drawLine(index: number, g: Graphics, width = 6): void {
    const pts = this.paylines[index]!.map((row, reel) => cellCenter(reel, row));
    const color = PAYLINE_COLORS[index]!;
    const path = (gr: Graphics) => {
      gr.moveTo(REELS_X - 18, pts[0]!.y);
      for (const p of pts) gr.lineTo(p.x, p.y);
      gr.lineTo(REELS_X + REELS_W + 18, pts[4]!.y);
    };
    path(g);
    g.stroke({ width: width + 4, color: 0x000000, alpha: 0.55, join: 'round', cap: 'round' });
    path(g);
    g.stroke({ width, color, join: 'round', cap: 'round' });
  }

  private highlight(positions: readonly Position[], color: number): void {
    const key = (p: Position) => `${p.reel}:${p.row}`;
    const on = new Set(positions.map(key));
    for (const sp of this.pulsing) sp.scale.set(1);
    this.pulsing = [];
    this.boxLayer.clear();
    this.reels.forEach((reel, r) =>
      [0, 1, 2].forEach((row) => {
        const lit = on.has(`${r}:${row}`);
        reel.spriteAt(row).alpha = lit ? 1 : 0.35;
        if (lit) {
          this.pulsing.push(reel.spriteAt(row));
          const c = cellCenter(r, row);
          this.boxLayer.roundRect(c.x - CELL / 2 + 3, c.y - CELL / 2 + 3, CELL - 6, CELL - 6, 16).stroke({ width: 5, color });
        }
      }),
    );
  }

  private describe(w: LineWin): string {
    return `Line ${w.lineIndex + 1}: ${w.count} × ${SYMBOLS[w.symbol].name} pays ${w.payout.toLocaleString()}`;
  }

  /** All wins at once (awaited), used after every spin. */
  async showWinSummary(o: SpinOutcome, scattersTriggered: boolean): Promise<void> {
    const token: Token = { cancelled: false };
    this.token = token;
    const positions = o.lineWins.flatMap((w) => w.positions);
    if (scattersTriggered) positions.push(...o.scatters);
    if (!positions.length) return;

    this.lineLayer.clear();
    for (const w of o.lineWins) this.drawLine(w.lineIndex, this.lineLayer);
    this.highlight(positions, scattersTriggered && !o.lineWins.length ? 0xff5fd2 : 0xffe066);

    const parts: string[] = [];
    if (o.totalWin > 0) {
      parts.push(
        o.lineWins.length === 1
          ? this.describe(o.lineWins[0]!)
          : `${o.lineWins.length} winning lines · Total win ${o.totalWin.toLocaleString()}`,
      );
    }
    if (scattersTriggered) parts.push(`${o.scatters.length} Scatters!`);
    this.setMessage(parts.join('   ·   '));

    if (o.totalWin >= o.bet * 10) await this.bigWin(o.totalWin, o.totalWin >= o.bet * 25 ? 'MEGA WIN' : 'BIG WIN');
    await wait(this.ticker, o.lineWins.length ? 1300 : 900);
  }

  /** Cycles through winning lines one at a time until the next spin. */
  async cycleWins(o: SpinOutcome): Promise<void> {
    if (o.lineWins.length < 2) return;
    const token = this.token;
    while (!token.cancelled) {
      for (const w of o.lineWins) {
        if (token.cancelled) return;
        this.lineLayer.clear();
        this.drawLine(w.lineIndex, this.lineLayer, 7);
        this.highlight(w.positions, PAYLINE_COLORS[w.lineIndex]!);
        this.setMessage(this.describe(w));
        await wait(this.ticker, 1500);
      }
    }
  }

  previewLine(index: number | null): void {
    this.previewLayer.clear();
    if (index !== null) this.drawLine(index, this.previewLayer, 8);
  }

  // ---------- popups ----------

  private async bigWin(amount: number, title: string): Promise<void> {
    const box = new Container();
    const t = new Text({
      text: title,
      style: { fontFamily: FONT, fontSize: 72, fontWeight: '900', fill: 0xffe066, stroke: { color: 0x7a3d00, width: 10 } },
    });
    const n = new Text({
      text: '0',
      style: { fontFamily: FONT, fontSize: 56, fontWeight: '900', fill: 0xffffff, stroke: { color: 0x000000, width: 8 } },
    });
    t.anchor.set(0.5);
    n.anchor.set(0.5);
    n.y = 74;
    box.addChild(t, n);
    box.position.set(SCENE_W / 2, REELS_Y + REELS_H / 2 - 30);
    this.popupLayer.addChild(box);
    await tween(this.ticker, 1400, (p) => {
      box.scale.set(0.4 + 0.6 * Math.min(1, p * 2.5));
      n.text = Math.round(amount * p).toLocaleString();
    }, Ease.outCubic);
    await wait(this.ticker, 700);
    await tween(this.ticker, 250, (p) => (box.alpha = 1 - p));
    box.destroy({ children: true });
  }

  /** Full-screen banner; resolves on click/tap or after `autoMs`. */
  showBanner(title: string, subtitle: string, autoMs = 4000): Promise<void> {
    return new Promise((resolve) => {
      const layer = new Container();
      // Oversized so it covers the whole canvas whatever the window's aspect ratio.
      const dim = new Graphics().rect(-SCENE_W * 2, -SCENE_H * 2, SCENE_W * 5, SCENE_H * 5).fill({ color: 0x000000, alpha: 0.6 });
      dim.eventMode = 'static';
      dim.cursor = 'pointer';
      const w = 600;
      const h = 250;
      const panel = new Graphics()
        .roundRect(-w / 2, -h / 2, w, h, 24)
        .fill(0x2a0d3d)
        .stroke({ width: 6, color: FRAME_FREE });
      const t = new Text({
        text: title,
        style: { fontFamily: FONT, fontSize: 52, fontWeight: '900', fill: 0xffe066, stroke: { color: 0x45136b, width: 8 } },
      });
      const s = new Text({
        text: subtitle,
        style: { fontFamily: FONT, fontSize: 22, fill: 0xffffff, align: 'center', wordWrap: true, wordWrapWidth: w - 60 },
      });
      const hint = new Text({ text: 'Click or tap to continue', style: { fontFamily: FONT, fontSize: 16, fill: 0xffb3ef } });
      for (const x of [t, s, hint]) x.anchor.set(0.5);
      t.y = -62;
      s.y = 12;
      hint.y = 88;
      const box = new Container();
      box.addChild(panel, t, s, hint);
      box.position.set(SCENE_W / 2, SCENE_H / 2 - 20);
      layer.addChild(dim, box);
      this.popupLayer.addChild(layer);

      let done = false;
      const close = () => {
        if (done) return;
        done = true;
        layer.destroy({ children: true });
        resolve();
      };
      dim.on('pointertap', close);
      void tween(this.ticker, 300, (p) => box.scale.set(0.6 + 0.4 * p), Ease.outBack);
      void wait(this.ticker, autoMs).then(close);
    });
  }
}
