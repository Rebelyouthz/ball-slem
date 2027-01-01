import { ANDROID, DEMO } from './edition';
import { bus } from './core/EventBus';
import { FixedLoop } from './core/FixedLoop';
import { watchStage } from './core/StageFit';
import { reshapeStage } from './game/dive/Reshape';
import { input } from './input/InputManager';
import { stayFresh } from './platform/Fresh';
import { gpuName, quality } from './platform/Quality';
import { rpg } from './rpg/Progression';
import { saveStore } from './rpg/SaveStore';
import { GameSimulation } from './game/GameSimulation';
import { WorldRenderer } from './rendering/WorldRenderer';
import { planArt } from './rendering/world/ArtPlan';
import { Film } from './story/film/Film';
import { Cover } from './ui/Cover';
import { Ident } from './ui/Ident';
import { meter } from './ui/Meter';
import { dressPage } from './ui/PageTexts';
import { UIController } from './ui/UIController';

/** Starts the game. Loaded by main.ts, once it is known which language to load it in. */
export function bootstrap(): void {
  dressPage();
  // The page around the demo has a button of its own in the lower right corner.
  if (DEMO && window.parent !== window) document.documentElement.classList.add('is-framed');
  saveStore.load();

  // Before the input is there, so a press that skips the logo never reaches the game.
  let start = () => {};
  const free = () => input.clearPresses();
  const fresh = Ident.wanted();
  if (fresh) void new Ident(() => start(), free).play();
  else Ident.remove();
  const cover = Cover.wanted(fresh) ? new Cover(free) : null;
  /** The start screen draws a few pictures behind the front page, so that it is ready, and then it rests. */
  let warm = 24;
  const hidden = () => Cover.covers && !(cover && cover.age > 1.2 && warm-- > 0);

  quality.begin(gpuName(), navigator.maxTouchPoints > 0);
  const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
  input.init(canvas);

  const sim = new GameSimulation();
  const world = new WorldRenderer(sim, canvas);
  const ui = new UIController(sim);
  bus.on('quality:chosen', () => world.tune());
  ui.init();
  watchStage(document.getElementById('game-shell')!, (shape, turned) => {
    reshapeStage(sim, shape);
    world.reshape();
    if (turned) ui.screenTurned();
  });

  let resting = 0;
  const loop = new FixedLoop({
    pollInput: (rawDt) => {
      if (!Cover.covers && !Film.on) input.poll(rawDt, sim.player.x, sim.player.y);
    },
    fixedUpdate: (dt) => {
      if (!ui.coversGame && !Cover.covers && !Film.on) sim.fixedUpdate(dt);
    },
    uiUpdate: (rawDt) => {
      if (!hidden()) ui.update(rawDt);
      meter(rawDt, loop.fps, loop.busy);
    },
    render: (alpha, rawDt) => {
      if (ui.coversGame || Cover.covers || Film.on) return;
      // Behind a card or a shop the shaft stands still, so a third of the frames is enough.
      if (ui.isScreenOpen() && !sim.home && ++resting % 3) return;
      world.render(alpha, rawDt, loop.busy);
    },
  });

  // Nothing moves behind the logo.
  start = () => {
    cover?.reveal();
    loop.start();
  };
  if (!fresh) start();
  // The menu first. The mine comes in behind it, when nobody is waiting for anything.
  const later = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 300));
  addEventListener('load', () => setTimeout(() => later(planArt, { timeout: 2000 }), 900), { once: true });
  if (document.readyState === 'complete') setTimeout(planArt, 900);

  // Phones may never fire anything after "hidden", so write the save there too.
  addEventListener('pagehide', saveStore.flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveStore.flush();
  });

  stayFresh(() => ui.atTitle && !Film.on);

  // The back gesture of the phone is Escape, and on the start screen it leaves the game.
  if (ANDROID) {
    (window as unknown as Record<string, unknown>).__back = (): boolean => {
      if (ui.atTitle && !Film.on) return true;
      for (const type of ['keydown', 'keyup']) (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(type, { key: 'Escape', code: 'Escape', bubbles: true }));
      return false;
    };
  }

  // Handle for browser tests and profiling. Removed from production builds.
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__abyss = { sim, ui, rpg, saveStore, loop, input, world };
  }
}
