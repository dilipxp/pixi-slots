# Lucky Reels: a PixiJS slot

A playable 5×3, 20-payline video slot built with **PixiJS 8** and **TypeScript**, using **Vite** and **Vitest**.
Everything runs in the browser with placeholder demo credits. There is no backend and no real money.

## Quick start

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev        # http://localhost:5180
```

| Command            | What it does                                                        |
| ------------------ | ------------------------------------------------------------------- |
| `npm run dev`      | Dev server with hot reload                                          |
| `npm run build`    | Type-check, then production build to `dist/` (static, any host)     |
| `npm run preview`  | Serve the production build locally                                  |
| `npm test`         | Unit tests (line evaluation, Wild/Scatter rules, bets, free games)  |
| `npm run typecheck`| TypeScript only                                                     |
| `npm run simulate` | Monte-Carlo RTP check, e.g. `npm run simulate -- 2000000`           |

## Game features

- 5 reels × 3 rows, 20 fixed paylines, read left to right from reel 1.
- 15 symbols: 5 high (Crown, Diamond, Lucky 7, Bell, Bar), 8 low (fruits), 1 Wild, 1 Scatter.
- **Wild** substitutes for everything except the Scatter, and pays on its own for 3+ from reel 1.
- **Scatter** lands only on reels 2, 3 and 4. 3 Scatters anywhere award **6 free games**, played automatically at the triggering bet with no bet taken. By default free games **cannot be retriggered** (`allowRetrigger` in `src/config/game.ts`).
- Controls: Spin button or Space, bet −/+, balance, bet and line bet, win meter, Turbo toggle, and a Rules & paytable dialog with a payline diagram. Hover the numbered markers beside the reels to preview a line.
- **Big wins (base game only):** a paid spin winning at least 10× the total bet shows a BIG WIN celebration, 25× a MEGA WIN and 50× an EPIC WIN. The count-up escalates through the tiers, with a coin shower, and you can tap to skip. With the example maths, about 1 in 63 paid spins reaches BIG, 1 in 580 reaches MEGA and 1 in 2,700 reaches EPIC. Free games never show it. The tiers are editable in `bigWinTiers` in `src/config/game.ts`.
- Winning lines are drawn and their symbols highlighted, then cycled one by one with their pay.
- Guards against repeated spins: the UI locks during a spin, and `SlotMachine.startSpin()` throws if a spin is already pending.
- Responsive layout (desktop and mobile), keyboard support and a screen-reader live region for results.

The example maths (`npm run simulate`, 3M spins) gives an RTP of about **95.5%**: base game about 91.9% and free games about 3.6%. About 29% of spins win, and free games trigger about once every 150 spins.

## Editing the game

All tunable data lives in `src/config/`. The rules dialog is generated from these files, so it always matches the code.

| File                    | Contents                                                                 |
| ----------------------- | ------------------------------------------------------------------------ |
| `config/symbols.ts`     | The 15 symbol ids, names and kinds (high/low/wild/scatter)               |
| `config/paytable.ts`    | Pays as multipliers of the line bet, per count (add `2: n` for 2-of-a-kind)|
| `config/paylines.ts`    | The 20 paylines (row per reel) and their colours                         |
| `config/reels.ts`       | Symbol weights per reel strip (strips are seeded-shuffled and stable)    |
| `config/game.ts`        | Starting balance, bet levels, Scatter reels, free-games award and retrigger, big win tiers |
| `view/symbolArt.ts`     | Symbol artwork drawn with PixiJS Graphics (swap in image textures here)  |

`validateConfig()` runs at start-up and in the tests. It rejects mistakes such as a Scatter on reel 1 or 5, a bet that does not divide by 20 lines, duplicate paylines, or a missing paytable entry.

## Project structure

```
src/
  config/     editable game data (symbols, paytable, paylines, reels, settings)
  engine/     pure TypeScript logic, no rendering: RNG, reel strips, line evaluation, SlotMachine
  view/       PixiJS rendering: symbol art, reels, scene (lines, highlights, banners), tweens
  ui/         rules / paytable HTML generated from config
  main.ts     wires the engine, the Pixi scene and the HTML controls together
tests/        Vitest unit tests
scripts/      RTP simulation
```

In development builds, `window.__slot.forceScatters()` in the browser console makes the next spin trigger free games. This is useful for testing and is stripped from production builds.
