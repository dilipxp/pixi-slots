/**
 * Monte-Carlo check of the example maths (return to player, hit rate, free
 * games frequency). Run with:  npm run simulate [spins]
 */
import { GAME_CONFIG } from '../src/config/game.ts';
import { PAYLINES } from '../src/config/paylines.ts';
import { PAYTABLE } from '../src/config/paytable.ts';
import { REEL_STRIPS } from '../src/config/reels.ts';
import { mulberry32 } from '../src/engine/rng.ts';
import { SlotMachine } from '../src/engine/SlotMachine.ts';

const spins = Number(process.argv[2] ?? 1_000_000);
const m = new SlotMachine({
  game: GAME_CONFIG,
  paylines: PAYLINES,
  paytable: PAYTABLE,
  strips: REEL_STRIPS,
  rng: mulberry32(12345),
  balance: Number.MAX_SAFE_INTEGER / 2,
});

let wagered = 0;
let baseWon = 0;
let freeWon = 0;
let hits = 0;
let triggers = 0;
const bigWins = new Map<string, number>(GAME_CONFIG.bigWinTiers.map((t) => [t.name, 0]));

for (let i = 0; i < spins; i++) {
  const o = m.startSpin();
  wagered += o.bet;
  baseWon += o.totalWin;
  if (o.totalWin > 0) hits++;
  // Cumulative: an EPIC win also counts as reaching MEGA and BIG.
  for (const t of GAME_CONFIG.bigWinTiers) {
    if (!o.isFreeGame && o.totalWin >= t.minMultiplier * o.bet) bigWins.set(t.name, bigWins.get(t.name)! + 1);
  }
  const s = m.finishSpin();
  if (s.freeGamesStarted) {
    triggers++;
    while (m.inFreeGames) {
      freeWon += m.startSpin().totalWin;
      m.finishSpin();
    }
  }
}

const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
console.log(`Spins:              ${spins.toLocaleString()}`);
console.log(`RTP (total):        ${pct((baseWon + freeWon) / wagered)}`);
console.log(`  base game:        ${pct(baseWon / wagered)}`);
console.log(`  free games:       ${pct(freeWon / wagered)}`);
console.log(`Hit rate:           ${pct(hits / spins)} (1 in ${(spins / hits).toFixed(1)})`);
for (const t of GAME_CONFIG.bigWinTiers) {
  const n = bigWins.get(t.name)!;
  console.log(`${(t.name + ' (≥' + t.minMultiplier + '×):').padEnd(20)}1 in ${n ? (spins / n).toFixed(0) : '∞'} paid spins`);
}
console.log(`Free games trigger: 1 in ${(spins / Math.max(1, triggers)).toFixed(0)} spins`);
