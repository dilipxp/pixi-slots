import { Container, Graphics, Rectangle, Text, type Renderer, type Texture } from 'pixi.js';
import { SYMBOL_IDS, SYMBOLS, type SymbolId } from '../config/symbols.ts';
import { CELL } from './layout.ts';

/**
 * Symbol artwork, drawn with PixiJS Graphics and baked into textures once at
 * start-up. Each symbol is drawn in a 140×140 box. To use image files
 * instead, load them with `Assets.load` and return those textures here.
 */
type Painter = (g: Graphics, c: Container) => void;

const TILE = {
  high: { fill: 0x1d1640, stroke: 0xd9a930 },
  low: { fill: 0x13233d, stroke: 0x3c5a85 },
  wild: { fill: 0x0c5c3a, stroke: 0x6ff0a8 },
  scatter: { fill: 0x45136b, stroke: 0xff7be0 },
} as const;

const label = (text: string, size: number, fill: number, y: number, stroke = 0x000000, sw = 6) => {
  const t = new Text({
    text,
    style: {
      fontFamily: 'Arial Black, Arial, sans-serif',
      fontWeight: '900',
      fontSize: size,
      fill,
      stroke: { color: stroke, width: sw, join: 'round' },
      align: 'center',
    },
  });
  t.anchor.set(0.5);
  t.position.set(CELL / 2, y);
  return t;
};

const shine = (g: Graphics, x: number, y: number, rx: number, ry: number) =>
  g.ellipse(x, y, rx, ry).fill({ color: 0xffffff, alpha: 0.45 });

const PAINTERS: Record<SymbolId, Painter> = {
  WILD: (g, c) => {
    g.star(70, 64, 5, 46, 22, 0).fill({ color: 0xffe066, alpha: 0.25 });
    c.addChild(label('WILD', 38, 0xffe066, 70, 0x0a3a24, 8));
  },
  SCATTER: (g, c) => {
    g.star(70, 58, 8, 42, 22).fill(0xff5fd2).stroke({ width: 3, color: 0xffd1f4 });
    g.circle(70, 58, 16).fill(0xffe9fa);
    g.star(70, 58, 5, 11, 5).fill(0xff2fb4);
    c.addChild(label('SCATTER', 19, 0xffffff, 114, 0x45136b, 5));
  },
  CROWN: (g) => {
    g.poly([30, 96, 26, 50, 50, 72, 70, 38, 90, 72, 114, 50, 110, 96])
      .fill(0xffd34d)
      .stroke({ width: 4, color: 0xa87400, join: 'round' });
    g.roundRect(28, 92, 84, 16, 4).fill(0xe8b520).stroke({ width: 3, color: 0xa87400 });
    g.circle(26, 47, 7).fill(0xff3b5c);
    g.circle(70, 34, 8).fill(0x4fd8ff);
    g.circle(114, 47, 7).fill(0xff3b5c);
    g.circle(52, 100, 4).fill(0x4fd8ff);
    g.circle(70, 100, 5).fill(0xff3b5c);
    g.circle(88, 100, 4).fill(0x4fd8ff);
    shine(g, 48, 82, 6, 3);
  },
  DIAMOND: (g) => {
    g.poly([46, 40, 94, 40, 116, 62, 70, 114, 24, 62]).fill(0x4fd8ff).stroke({ width: 4, color: 0x1b7fa8, join: 'round' });
    g.poly([24, 62, 116, 62, 70, 114]).fill(0x2fb3e8);
    g.poly([46, 40, 58, 62, 70, 40, 82, 62, 94, 40]).fill(0x9beaff);
    g.moveTo(58, 62).lineTo(70, 114).lineTo(82, 62).stroke({ width: 2, color: 0x1b7fa8 });
    shine(g, 56, 48, 7, 3);
  },
  SEVEN: (_g, c) => {
    c.addChild(label('7', 104, 0xff3b3b, 72, 0xffd34d, 10));
  },
  BELL: (g) => {
    g.circle(70, 32, 8).fill(0xffc93c).stroke({ width: 3, color: 0x9a6200 });
    g.moveTo(34, 98)
      .quadraticCurveTo(44, 90, 44, 70)
      .quadraticCurveTo(44, 38, 70, 38)
      .quadraticCurveTo(96, 38, 96, 70)
      .quadraticCurveTo(96, 90, 106, 98)
      .closePath()
      .fill(0xffc93c)
      .stroke({ width: 4, color: 0x9a6200, join: 'round' });
    g.roundRect(30, 96, 80, 10, 5).fill(0xe8a81e).stroke({ width: 3, color: 0x9a6200 });
    g.circle(70, 112, 8).fill(0xb87800);
    shine(g, 58, 58, 6, 12);
  },
  BAR: (g, c) => {
    g.roundRect(22, 48, 96, 46, 10).fill(0x1d2b64).stroke({ width: 5, color: 0xc0c8e0 });
    g.rect(22, 38, 96, 4).fill(0xc0c8e0);
    g.rect(22, 100, 96, 4).fill(0xc0c8e0);
    c.addChild(label('BAR', 32, 0xffffff, 72, 0x0d1533, 4));
  },
  WATERMELON: (g) => {
    g.moveTo(24, 52).arc(70, 52, 48, 0, Math.PI).closePath().fill(0x2e9e3e);
    g.moveTo(30, 52).arc(70, 52, 40, 0, Math.PI).closePath().fill(0xe9f7d0);
    g.moveTo(35, 52).arc(70, 52, 35, 0, Math.PI).closePath().fill(0xf2404f);
    for (const [x, y] of [[52, 62], [70, 66], [88, 62], [62, 78], [80, 78], [71, 90]] as const) {
      g.ellipse(x, y, 2.5, 4).fill(0x1a1a1a);
    }
  },
  GRAPES: (g) => {
    g.moveTo(70, 40).lineTo(74, 24).stroke({ width: 5, color: 0x6b4a1f, cap: 'round' });
    g.ellipse(88, 30, 14, 8).fill(0x3fbf4f);
    const berries = [[50, 52], [70, 50], [90, 52], [60, 70], [80, 70], [50, 88], [70, 88], [90, 88], [60, 104], [80, 104], [70, 118]] as const;
    for (const [x, y] of berries.slice(0, 10)) {
      g.circle(x, y, 12).fill(0x8e3fd0).stroke({ width: 2, color: 0x5a1f8f });
      g.circle(x - 4, y - 4, 3).fill({ color: 0xffffff, alpha: 0.5 });
    }
  },
  STRAWBERRY: (g) => {
    g.moveTo(70, 118)
      .quadraticCurveTo(28, 90, 34, 58)
      .quadraticCurveTo(70, 40, 106, 58)
      .quadraticCurveTo(112, 90, 70, 118)
      .closePath()
      .fill(0xe8253a)
      .stroke({ width: 3, color: 0x9c0f20 });
    for (const [x, y] of [[52, 66], [70, 62], [88, 66], [60, 82], [80, 82], [70, 98], [50, 84], [90, 84]] as const) {
      g.ellipse(x, y, 2, 3).fill(0xffe066);
    }
    g.star(70, 50, 6, 22, 8).fill(0x2fa83e);
    g.rect(68, 26, 4, 16).fill(0x2fa83e);
  },
  APPLE: (g) => {
    g.circle(56, 76, 30).fill(0x7fd63a);
    g.circle(84, 76, 30).fill(0x7fd63a);
    g.circle(70, 92, 26).fill(0x7fd63a);
    g.moveTo(70, 50).quadraticCurveTo(72, 36, 78, 28).stroke({ width: 5, color: 0x6b4a1f, cap: 'round' });
    g.ellipse(90, 38, 14, 7).fill(0x2f8a2a);
    shine(g, 50, 66, 7, 11);
  },
  ORANGE: (g) => {
    g.circle(70, 76, 38).fill(0xff9a1f).stroke({ width: 3, color: 0xc8650a });
    for (const [x, y] of [[56, 70], [80, 64], [66, 92], [88, 88], [50, 90], [72, 78]] as const) {
      g.circle(x, y, 1.6).fill(0xd9700a);
    }
    g.ellipse(84, 38, 15, 7).fill(0x2fa83e);
    g.circle(70, 40, 4).fill(0x6b4a1f);
    shine(g, 54, 62, 8, 11);
  },
  BLUEBERRY: (g) => {
    g.circle(98, 98, 18).fill(0x3550c8).stroke({ width: 2, color: 0x1c2c7a });
    g.circle(64, 70, 36).fill(0x4f6ff0).stroke({ width: 3, color: 0x1c2c7a });
    g.star(64, 40, 5, 12, 5).fill(0x1c2c7a);
    g.star(98, 82, 5, 6, 3).fill(0x1c2c7a);
    shine(g, 50, 62, 7, 10);
  },
  LEMON: (g) => {
    g.ellipse(70, 74, 42, 30).fill(0xffe14d).stroke({ width: 3, color: 0xc9a800 });
    g.ellipse(28, 74, 7, 6).fill(0xffe14d).stroke({ width: 3, color: 0xc9a800 });
    g.ellipse(112, 74, 7, 6).fill(0xffe14d).stroke({ width: 3, color: 0xc9a800 });
    g.ellipse(70, 74, 40, 28).fill(0xffe14d);
    shine(g, 56, 62, 14, 6);
  },
  CHERRY: (g) => {
    g.moveTo(50, 80).quadraticCurveTo(58, 46, 82, 30).stroke({ width: 4, color: 0x2f8a2a, cap: 'round' });
    g.moveTo(92, 86).quadraticCurveTo(88, 52, 82, 30).stroke({ width: 4, color: 0x2f8a2a, cap: 'round' });
    g.ellipse(98, 32, 16, 7).fill(0x3fbf4f);
    g.circle(48, 94, 20).fill(0xd7193a).stroke({ width: 3, color: 0x8a0c22 });
    g.circle(92, 98, 20).fill(0xd7193a).stroke({ width: 3, color: 0x8a0c22 });
    shine(g, 41, 87, 5, 4);
    shine(g, 85, 91, 5, 4);
  },
};

export function drawSymbol(id: SymbolId): Container {
  const c = new Container();
  const kind = SYMBOLS[id].kind;
  const tile = new Graphics()
    .roundRect(5, 5, CELL - 10, CELL - 10, 18)
    .fill(TILE[kind].fill)
    .stroke({ width: kind === 'low' ? 2 : 4, color: TILE[kind].stroke });
  const art = new Graphics();
  c.addChild(tile, art);
  PAINTERS[id](art, c);
  return c;
}

export function createSymbolTextures(renderer: Renderer): Record<SymbolId, Texture> {
  const out = {} as Record<SymbolId, Texture>;
  for (const id of SYMBOL_IDS) {
    const view = drawSymbol(id);
    out[id] = renderer.generateTexture({
      target: view,
      frame: new Rectangle(0, 0, CELL, CELL),
      resolution: 2,
      antialias: true,
    });
    view.destroy({ children: true });
  }
  return out;
}
