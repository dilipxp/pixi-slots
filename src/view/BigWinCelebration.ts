import { Container, Graphics, GraphicsContext, Text, type Ticker } from 'pixi.js';
import type { BigWinTier } from '../config/game.ts';
import { SCENE_H, SCENE_W } from './layout.ts';
import { Ease, tween } from './tween.ts';

const FONT = 'Segoe UI, Roboto, Helvetica, Arial, sans-serif';
/** Colour per tier index (lowest first); extra tiers reuse the last colour. */
const TIER_COLORS = [0xffe066, 0xff5fd2, 0x4fd8ff];
const TIER_STROKES = [0x7a3d00, 0x5e0b4c, 0x0b3d5e];

/** Shared coin drawing, reused by every coin sprite. */
const COIN = new GraphicsContext()
  .circle(0, 0, 13)
  .fill(0xffc93c)
  .stroke({ width: 3, color: 0xa66f00 })
  .circle(0, 0, 8)
  .stroke({ width: 2, color: 0xfff1a8 })
  .star(0, 0, 5, 5, 2.5)
  .fill(0xfff1a8);

interface Coin {
  g: Graphics;
  vx: number;
  vy: number;
  spin: number;
  flip: number;
}

/**
 * Base-game big win celebration. The amount counts up from 0; the title moves
 * up through the tiers (BIG → MEGA → EPIC) as the count passes each threshold,
 * finishing on the tier the spin reached. Rays, a coin shower that grows with
 * the tier, and tap/click to skip the count. Resolves when it has closed.
 */
export function playBigWin(
  parent: Container,
  ticker: Ticker,
  amount: number,
  bet: number,
  tiers: readonly BigWinTier[],
): Promise<void> {
  const reached = tiers.filter((t) => amount >= t.minMultiplier * bet);
  if (!reached.length) return Promise.resolve();
  const top = reached.length - 1;

  const layer = new Container();
  const dim = new Graphics().rect(-SCENE_W * 2, -SCENE_H * 2, SCENE_W * 5, SCENE_H * 5).fill({ color: 0x000000, alpha: 0.7 });
  dim.eventMode = 'static';
  dim.cursor = 'pointer';

  const cx = SCENE_W / 2;
  const cy = SCENE_H / 2 - 40;
  const rays = new Graphics();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    rays.moveTo(0, 0).lineTo(Math.cos(a - 0.09) * 700, Math.sin(a - 0.09) * 700).lineTo(Math.cos(a + 0.09) * 700, Math.sin(a + 0.09) * 700);
  }
  rays.fill({ color: 0xffffff, alpha: 0.07 });
  rays.position.set(cx, cy);

  const coins = new Container();
  const box = new Container();
  box.position.set(cx, cy);
  const title = new Text({
    text: reached[0]!.name,
    style: { fontFamily: FONT, fontSize: 96, fontWeight: '900', fill: TIER_COLORS[0]!, stroke: { color: TIER_STROKES[0]!, width: 12, join: 'round' }, letterSpacing: 4 },
  });
  const value = new Text({
    text: '0',
    style: { fontFamily: FONT, fontSize: 76, fontWeight: '900', fill: 0xffffff, stroke: { color: 0x000000, width: 10, join: 'round' } },
  });
  const multiple = new Text({ text: '', style: { fontFamily: FONT, fontSize: 24, fontWeight: '700', fill: 0xdfe4ff } });
  const hint = new Text({ text: 'Tap to skip', style: { fontFamily: FONT, fontSize: 18, fill: 0xb7bfe6 } });
  for (const t of [title, value, multiple, hint]) t.anchor.set(0.5);
  title.y = -70;
  value.y = 30;
  multiple.y = 92;
  hint.y = 150;
  box.addChild(title, value, multiple, hint);

  layer.addChild(dim, rays, coins, box);
  parent.addChild(layer);

  // ---- tier display ----
  let shownTier = 0;
  const setTier = (i: number) => {
    shownTier = i;
    const c = Math.min(i, TIER_COLORS.length - 1);
    title.text = reached[i]!.name;
    title.style.fill = TIER_COLORS[c]!;
    title.style.stroke = { color: TIER_STROKES[c]!, width: 12, join: 'round' };
    title.scale.set(1);
    title.scale.set(Math.min(1, (SCENE_W - 80) / title.width));
    pop = 1; // triggers the "punch" in the frame loop
  };
  const setValue = (v: number) => {
    value.text = Math.round(v).toLocaleString();
    multiple.text = `${(Math.round(v) / bet).toFixed(1)}× your bet`;
    // Escalate the title as the count passes each tier's threshold.
    while (shownTier < top && v >= reached[shownTier + 1]!.minMultiplier * bet) setTier(shownTier + 1);
  };

  // ---- per-frame effects: rays, coins, title punch ----
  const pool: Coin[] = [];
  let pop = 1;
  let spawnCarry = 0;
  let spawning = true;
  const frame = (tk: Ticker) => {
    const dt = tk.deltaMS / 1000;
    rays.rotation += dt * 0.35;
    if (pop > 0) {
      pop = Math.max(0, pop - dt * 3);
      const base = Math.min(1, (SCENE_W - 80) / (title.width / title.scale.x));
      title.scale.set(base * (1 + 0.25 * Ease.outCubic(pop)));
    }
    if (spawning) {
      spawnCarry += dt * (25 + shownTier * 30);
      while (spawnCarry >= 1 && pool.length < 160) {
        spawnCarry -= 1;
        const g = new Graphics(COIN);
        g.position.set(cx + (Math.random() - 0.5) * 120, cy + 30);
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
        const speed = 520 + Math.random() * 380;
        pool.push({ g, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, spin: 6 + Math.random() * 8, flip: Math.random() * Math.PI });
        coins.addChild(g);
      }
    }
    for (let i = pool.length - 1; i >= 0; i--) {
      const c = pool[i]!;
      c.vy += 1100 * dt;
      c.g.x += c.vx * dt;
      c.g.y += c.vy * dt;
      c.flip += dt * c.spin;
      c.g.scale.x = Math.cos(c.flip); // coin "flip"
      if (c.g.y > SCENE_H + 40) {
        c.g.destroy();
        pool.splice(i, 1);
      }
    }
  };
  ticker.add(frame);

  return new Promise((resolve) => {
    let skipped = false;
    let closing = false;
    dim.on('pointertap', () => {
      if (!skipped) skipped = true;
      else close();
    });

    const close = () => {
      if (closing) return;
      closing = true;
      spawning = false;
      void tween(ticker, 300, (p) => (layer.alpha = 1 - p)).then(() => {
        ticker.remove(frame);
        layer.destroy({ children: true });
        resolve();
      });
    };

    void (async () => {
      setTier(0);
      await tween(ticker, 280, (p) => box.scale.set(0.3 + 0.7 * p), Ease.outBack);
      // Longer count for bigger tiers.
      const countMs = 1800 + top * 1100;
      let elapsed = 0;
      await new Promise<void>((done) => {
        const count = (tk: Ticker) => {
          elapsed += tk.deltaMS;
          const p = skipped ? 1 : Math.min(1, elapsed / countMs);
          setValue(amount * Ease.outCubic(p));
          if (p >= 1) {
            ticker.remove(count);
            done();
          }
        };
        ticker.add(count);
      });
      setValue(amount);
      skipped = true; // next tap closes
      hint.text = 'Tap to continue';
      await tween(ticker, 2200, () => {});
      spawning = false;
      close();
    })();
  });
}
