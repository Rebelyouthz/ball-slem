import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow/800.css';
import '@fontsource-variable/big-shoulders/wght.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/hud.css';
import './styles/home.css';
import './styles/title.css';
import './styles/lab.css';
import './styles/quests.css';
import './styles/codex.css';
import './styles/settings.css';
import './styles/run.css';
import './styles/reward.css';
import './styles/upright.css';
import { FixedLoop } from './core/FixedLoop';
import { watchStage } from './core/StageFit';
import { reshapeStage } from './game/dive/Reshape';
import { input } from './input/InputManager';
import { rpg } from './rpg/Progression';
import { saveStore } from './rpg/SaveStore';
import { GameSimulation } from './game/GameSimulation';
import { WorldRenderer } from './rendering/WorldRenderer';
import { UIController } from './ui/UIController';

function bootstrap(): void {
  saveStore.load();

  const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
  input.init(canvas);

  const sim = new GameSimulation();
  const world = new WorldRenderer(sim, canvas);
  const ui = new UIController(sim);
  ui.init();
  watchStage(document.getElementById('game-shell')!, (shape, turned) => {
    reshapeStage(sim, shape);
    world.reshape();
    if (turned) ui.screenTurned();
  });

  let resting = 0;
  const loop = new FixedLoop({
    pollInput: (rawDt) => {
      input.poll(rawDt, sim.player.x, sim.player.y);
    },
    fixedUpdate: (dt) => {
      if (!ui.coversGame) sim.fixedUpdate(dt);
    },
    uiUpdate: (rawDt) => {
      ui.update(rawDt);
    },
    render: (alpha, rawDt) => {
      if (ui.coversGame) return;
      // Behind a card or a shop the shaft stands still, so a third of the frames is enough.
      if (ui.isScreenOpen() && !sim.home && ++resting % 3) return;
      world.render(alpha, rawDt);
    },
  });

  loop.start();

  // Phones may never fire anything after "hidden", so write the save there too.
  addEventListener('pagehide', saveStore.flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveStore.flush();
  });

  // Handle for browser tests and profiling. Removed from production builds.
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__abyss = { sim, ui, rpg, saveStore, loop, input, world };
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
