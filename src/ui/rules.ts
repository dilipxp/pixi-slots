import type { GameConfig } from '../config/game.ts';
import { PAYLINE_COLORS, type Payline } from '../config/paylines.ts';
import type { Paytable } from '../config/paytable.ts';
import { SYMBOL_IDS, SYMBOLS, type SymbolId } from '../config/symbols.ts';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const ordinal = (n: number) => `reel ${n + 1}`;
const listReels = (reels: readonly number[]) => {
  const names = reels.map((r) => String(r + 1));
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '');
};

/**
 * Builds the rules / paytable HTML straight from the game configuration, so
 * the rules always describe exactly what the code does.
 */
export function renderRules(
  game: GameConfig,
  paylines: readonly Payline[],
  paytable: Paytable,
  icons: Record<SymbolId, string>,
  lineBet: number,
): string {
  const fg = game.freeGames;
  const counts = [...new Set(Object.values(paytable).flatMap((p) => Object.keys(p).map(Number)))].sort((a, b) => a - b);
  const img = (id: SymbolId) => `<img src="${icons[id]}" alt="${SYMBOLS[id].name}" width="56" height="56" />`;

  const payRows = SYMBOL_IDS.filter((id) => SYMBOLS[id].kind !== 'scatter')
    .map((id) => {
      const pays = paytable[id as keyof Paytable];
      const kind = SYMBOLS[id].kind;
      const cells = counts
        .map((c) => {
          const m = pays[c];
          return m ? `<td><strong>×${m.toLocaleString()}</strong><small>${(m * lineBet).toLocaleString()} cr</small></td>` : '<td>–</td>';
        })
        .join('');
      return `<tr class="kind-${kind}"><td class="sym">${img(id)}<span>${SYMBOLS[id].name}<em>${kind}</em></span></td>${cells}</tr>`;
    })
    .join('');

  const lineDiagrams = paylines
    .map((line, i) => {
      const color = hex(PAYLINE_COLORS[i]!);
      const pts = line.map((row, reel) => `${reel * 10 + 5},${row * 10 + 5}`).join(' ');
      const cells = [0, 1, 2]
        .flatMap((row) => line.map((r, reel) => `<rect x="${reel * 10 + 0.5}" y="${row * 10 + 0.5}" width="9" height="9" rx="1.5" class="${r === row ? 'on' : ''}" style="${r === row ? `fill:${color}` : ''}"/>`))
        .join('');
      return `<figure class="line"><svg viewBox="0 0 50 30" aria-hidden="true">${cells}<polyline points="${pts}" style="stroke:${color}"/></svg><figcaption>Line ${i + 1}</figcaption></figure>`;
    })
    .join('');

  return `
  <section>
    <h3>How to play</h3>
    <ol>
      <li>Pick your total bet with <b>−</b> / <b>+</b>. The bet covers all ${paylines.length} fixed paylines; the line bet is the total bet ÷ ${paylines.length} (currently <b>${lineBet.toLocaleString()}</b> credit${lineBet === 1 ? '' : 's'}).</li>
      <li>Press <b>SPIN</b> (or the <kbd>Space</kbd> key). The bet is taken from your balance when a paid spin starts. The Spin button is locked until the spin and its win display have finished.</li>
      <li>A payline wins with ${counts[0]} or more matching symbols in a row on that line, starting on ${ordinal(0)} (the far left) and reading left to right.</li>
      <li>Wins pay the paytable multiplier × the line bet. Only the highest win on each payline is paid; wins on different paylines are added together and credited to your balance at the end of the spin.</li>
    </ol>
  </section>

  <section class="specials">
    <h3>Wild &amp; Scatter</h3>
    <div class="special">${img('WILD')}<p><b>WILD</b> substitutes for every symbol <b>except the Scatter</b>. ${counts[0]}+ Wilds starting on ${ordinal(0)} also pay on their own (see paytable); if a line could pay either as Wilds or as the symbol they substitute for, the higher pay is used.</p></div>
    <div class="special">${img('SCATTER')}<p><b>SCATTER</b> appears only on reels ${listReels(game.scatterReels)}. It never substitutes, is never replaced by Wild, does not count toward paylines and pays no credits itself. <b>${fg.scatterTrigger} or more Scatters anywhere</b> on the reels trigger <b>${fg.award} free games</b>.</p></div>
  </section>

  <section>
    <h3>Free games</h3>
    <ul>
      <li>${fg.award} free games play automatically at the same bet as the spin that triggered them. No bet is taken for free games.</li>
      <li>They use the same ${paylines.length} paylines, reels and paytable. The number of free games remaining is shown above the reels.</li>
      <li>Each free game's win is added to your balance straight away; the free games total is shown at the end.</li>
      <li>${
        fg.allowRetrigger
          ? `Free games <b>can</b> be retriggered: ${fg.scatterTrigger}+ Scatters during free games add another ${fg.award} free games.`
          : `Free games <b>cannot</b> be retriggered: Scatters landing during free games award nothing extra.`
      }</li>
      <li>The bet cannot be changed during free games.</li>
    </ul>
  </section>

  <section>
    <h3>Big wins (base game only)</h3>
    <p class="note">A paid spin whose total win reaches one of these levels is celebrated with a big win animation. The highest level reached is shown. Tap to skip the count-up. The celebration is only a presentation: the amount won is exactly the line wins shown.</p>
    <table class="paytable bigwins">
      <thead><tr><th>Celebration</th><th>Total win of at least</th><th>At your current bet</th></tr></thead>
      <tbody>${game.bigWinTiers
        .map(
          (t) =>
            `<tr><td><b>${t.name}</b></td><td>${t.minMultiplier}× total bet</td><td>${(t.minMultiplier * lineBet * paylines.length).toLocaleString()} cr</td></tr>`,
        )
        .join('')}</tbody>
    </table>
    <p class="note">Free games do not show big win celebrations; their wins are shown as normal and totalled at the end of the free games.</p>
  </section>

  <section>
    <h3>Paytable</h3>
    <p class="note">Multipliers are × line bet. Credit amounts are for your current bet.</p>
    <table class="paytable">
      <thead><tr><th>Symbol</th>${counts.map((c) => `<th>${c} in a row</th>`).join('')}</tr></thead>
      <tbody>${payRows}</tbody>
    </table>
  </section>

  <section>
    <h3>Paylines</h3>
    <p class="note">All ${paylines.length} lines are always active. Hover a numbered marker beside the reels to see that line in the game.</p>
    <div class="lines">${lineDiagrams}</div>
  </section>

  <section>
    <h3>Other</h3>
    <ul>
      <li>This is a demo using placeholder credits only. There are no deposits, withdrawals, payments or prizes.</li>
      <li>When your credits can no longer cover the smallest bet, use <b>Reset credits</b> to start again with ${game.startingBalance.toLocaleString()}.</li>
      <li>Results are decided by a random stop on each reel strip at the moment you spin; the animation only shows that result.</li>
    </ul>
  </section>`;
}
