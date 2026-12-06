import { Application } from 'pixi.js';
import './style.css';
import { GAME_CONFIG } from './config/game.ts';
import { PAYLINES } from './config/paylines.ts';
import { PAYTABLE } from './config/paytable.ts';
import { REEL_STRIPS } from './config/reels.ts';
import { SYMBOL_IDS, type SymbolId } from './config/symbols.ts';
import { windowAt } from './engine/reelStrip.ts';
import { SlotMachine, type SpinOutcome } from './engine/SlotMachine.ts';
import { validateConfig } from './engine/validate.ts';
import { renderRules } from './ui/rules.ts';
import { SCENE_H, SCENE_W } from './view/layout.ts';
import { SlotScene } from './view/SlotScene.ts';
import { createSymbolTextures } from './view/symbolArt.ts';
import { wait } from './view/tween.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const ui = {
  stage: $<HTMLDivElement>('stage'),
  balance: $<HTMLSpanElement>('balance'),
  bet: $<HTMLSpanElement>('bet'),
  lineBet: $<HTMLSpanElement>('line-bet'),
  win: $<HTMLSpanElement>('win'),
  betDown: $<HTMLButtonElement>('bet-down'),
  betUp: $<HTMLButtonElement>('bet-up'),
  spin: $<HTMLButtonElement>('spin'),
  turbo: $<HTMLInputElement>('turbo'),
  rulesBtn: $<HTMLButtonElement>('rules-btn'),
  reset: $<HTMLButtonElement>('reset'),
  dialog: $<HTMLDialogElement>('rules-dialog'),
  rulesBody: $<HTMLDivElement>('rules-body'),
  announcer: $<HTMLDivElement>('announcer'),
  error: $<HTMLDivElement>('error'),
};

const fmt = (n: number) => n.toLocaleString();

async function boot(): Promise<void> {
  const problems = validateConfig(GAME_CONFIG, PAYLINES, PAYTABLE, REEL_STRIPS);
  if (problems.length) {
    ui.error.hidden = false;
    ui.error.textContent = `Invalid game configuration:\n${problems.join('\n')}`;
    throw new Error(problems.join('\n'));
  }

  const app = new Application();
  await app.init({
    resizeTo: ui.stage,
    backgroundAlpha: 0,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
  });
  ui.stage.appendChild(app.canvas);

  const textures = createSymbolTextures(app.renderer);
  const icons = {} as Record<SymbolId, string>;
  for (const id of SYMBOL_IDS) icons[id] = await app.renderer.extract.base64(textures[id]);

  const machine = new SlotMachine({ game: GAME_CONFIG, paylines: PAYLINES, paytable: PAYTABLE, strips: REEL_STRIPS });
  // Start on a random, real position of every strip.
  const initialGrid = REEL_STRIPS.map((s) => windowAt(s, Math.floor(Math.random() * s.length), GAME_CONFIG.rows));
  const scene = new SlotScene(app.ticker, textures, REEL_STRIPS, PAYLINES, initialGrid);
  app.stage.addChild(scene);

  const layout = () => {
    const { width, height } = app.screen;
    const scale = Math.min(width / SCENE_W, height / SCENE_H);
    scene.scale.set(scale);
    scene.position.set((width - SCENE_W * scale) / 2, (height - SCENE_H * scale) / 2);
  };
  new ResizeObserver(() => {
    app.resize();
    layout();
  }).observe(ui.stage);
  layout();

  // ---------------- state & HUD ----------------
  let busy = false;
  let shownBalance = machine.balance;
  /** Dev-only: reel stops to use for the next spin (see the bottom of boot()). */
  let forcedStops: number[] | null = null;

  const idleStatus = () =>
    `${PAYLINES.length} LINES  ·  WILD SUBSTITUTES  ·  ${GAME_CONFIG.freeGames.scatterTrigger} SCATTERS = ${GAME_CONFIG.freeGames.award} FREE GAMES`;

  const syncHud = () => {
    ui.balance.textContent = fmt(shownBalance);
    ui.bet.textContent = fmt(machine.bet);
    ui.lineBet.textContent = `${fmt(machine.lineBet)} per line`;
    const canBet = !busy && machine.canChangeBet();
    ui.betDown.disabled = !canBet || machine.betIndex === 0;
    ui.betUp.disabled = !canBet || machine.betIndex === machine.betLevels.length - 1;
    ui.spin.disabled = busy || !machine.canSpin();
    ui.spin.textContent = machine.inFreeGames ? 'FREE GAMES' : busy ? 'SPINNING…' : 'SPIN';
    ui.spin.classList.toggle('free', machine.inFreeGames);
    ui.reset.hidden = busy || !machine.canResetCredits();
    if (!busy && !machine.inFreeGames && !machine.canSpin() && machine.balance < machine.bet) {
      scene.setMessage(machine.canResetCredits() ? 'Out of credits – press Reset credits' : 'Lower your bet to keep playing');
    }
  };

  const announce = (text: string) => (ui.announcer.textContent = text);

  const countBalanceTo = async (target: number) => {
    const from = shownBalance;
    if (target <= from) {
      shownBalance = target;
      syncHud();
      return;
    }
    const steps = 20;
    for (let i = 1; i <= steps; i++) {
      shownBalance = Math.round(from + ((target - from) * i) / steps);
      ui.balance.textContent = fmt(shownBalance);
      await wait(app.ticker, 25);
    }
  };

  const freeStatus = () => {
    const f = machine.freeGames;
    return `FREE GAME ${f.played} OF ${f.awarded}  ·  ${f.remaining} REMAINING  ·  WON ${fmt(f.totalWin)}`;
  };

  /** One spin from start to finished presentation. Returns the outcome. */
  const playOne = async (): Promise<SpinOutcome> => {
    const outcome = machine.startSpin(forcedStops ?? undefined);
    forcedStops = null;
    shownBalance = machine.balance;
    ui.win.textContent = '0';
    if (outcome.isFreeGame) scene.setStatus(freeStatus(), true);
    syncHud();

    await scene.spin(outcome.grid, outcome.stops, ui.turbo.checked);
    const result = machine.finishSpin();
    if (outcome.isFreeGame) scene.setStatus(freeStatus(), true);

    if (!outcome.bigWin) ui.win.textContent = fmt(outcome.totalWin);
    announce(
      outcome.bigWin
        ? `${outcome.bigWin.name}! You won ${fmt(outcome.totalWin)} credits.`
        : outcome.totalWin > 0
        ? `You won ${fmt(outcome.totalWin)} credits on ${outcome.lineWins.length} line${outcome.lineWins.length > 1 ? 's' : ''}.`
        : 'No win.',
    );
    const triggered = outcome.freeGamesAwarded > 0;
    const showScatters = triggered || (outcome.isFreeGame && outcome.scatters.length >= GAME_CONFIG.freeGames.scatterTrigger);
    if (outcome.bigWin) {
      // Reveal the win and balance only once the big win count-up is done.
      await scene.showWinSummary(outcome, showScatters, GAME_CONFIG.bigWinTiers);
      ui.win.textContent = fmt(outcome.totalWin);
      await countBalanceTo(result.balance);
    } else {
      const counting = countBalanceTo(result.balance);
      await scene.showWinSummary(outcome, showScatters, GAME_CONFIG.bigWinTiers);
      await counting;
    }
    if (outcome.totalWin === 0 && !showScatters) scene.setMessage(outcome.isFreeGame ? '' : 'No win – try again!');

    if (result.freeGamesStarted) {
      announce(`${outcome.freeGamesAwarded} free games won.`);
      await scene.showBanner(
        `${outcome.freeGamesAwarded} FREE GAMES!`,
        `${outcome.scatters.length} Scatters landed. Free games play automatically at your bet of ${fmt(outcome.bet)} – no credits are taken.`,
      );
      scene.setStatus(freeStatus(), true);
    } else if (outcome.isFreeGame && triggered) {
      await scene.showBanner('+ FREE GAMES', `${outcome.freeGamesAwarded} more free games added.`, 2500);
    }

    if (result.freeGamesEnded) {
      announce(`Free games finished. Total ${fmt(result.freeGamesTotalWin)} credits.`);
      await scene.showBanner(
        'FREE GAMES OVER',
        result.freeGamesTotalWin > 0
          ? `You won ${fmt(result.freeGamesTotalWin)} credits in free games.`
          : 'No wins in the free games this time.',
      );
      scene.setStatus(idleStatus());
    }
    return outcome;
  };

  const spin = async () => {
    // Guard 1: UI lock. Guard 2: the SlotMachine itself refuses overlapping spins.
    if (busy || !machine.canSpin()) return;
    busy = true;
    syncHud();
    let last: SpinOutcome | null = null;
    try {
      last = await playOne();
      while (machine.inFreeGames) {
        await wait(app.ticker, 500);
        last = await playOne();
      }
    } catch (err) {
      console.error(err);
      scene.setMessage('Something went wrong – please try again.');
    } finally {
      busy = false;
      syncHud();
    }
    if (last && !last.isFreeGame) void scene.cycleWins(last);
  };

  const changeBet = (delta: number) => {
    if (busy || !machine.canChangeBet()) return;
    machine.setBetIndex(machine.betIndex + delta);
    scene.clearWins();
    scene.setMessage('');
    syncHud();
  };

  ui.spin.addEventListener('click', () => void spin());
  ui.betDown.addEventListener('click', () => changeBet(-1));
  ui.betUp.addEventListener('click', () => changeBet(1));
  ui.reset.addEventListener('click', () => {
    if (!machine.canResetCredits()) return;
    machine.resetCredits();
    shownBalance = machine.balance;
    scene.setMessage('Demo credits reset. Good luck!');
    syncHud();
  });
  ui.rulesBtn.addEventListener('click', () => {
    ui.rulesBody.innerHTML = renderRules(GAME_CONFIG, PAYLINES, PAYTABLE, icons, machine.lineBet);
    ui.dialog.showModal();
  });
  ui.dialog.addEventListener('click', (e) => {
    if (e.target === ui.dialog) ui.dialog.close(); // click on backdrop
  });
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || ui.dialog.open) return;
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT' || t.tagName === 'BUTTON') return; // native activation handles these
    e.preventDefault();
    void spin();
  });

  scene.setStatus(idleStatus());
  scene.setMessage('Press SPIN to play');
  syncHud();

  if (import.meta.env.DEV) {
    // Dev-only console helpers. `__slot.forceScatters()` makes the next spin trigger free games.
    const forceScatters = () => {
      forcedStops = REEL_STRIPS.map((s, i) => (GAME_CONFIG.scatterReels.includes(i) ? s.indexOf('SCATTER') : 0));
    };
    const force = (stops: number[]) => (forcedStops = stops);
    Object.assign(window, { __slot: { machine, spin, force, forceScatters } });
  }
}

boot().catch((err) => {
  console.error(err);
  ui.error.hidden = false;
  ui.error.textContent ||= `The game failed to start: ${String(err)}`;
});
