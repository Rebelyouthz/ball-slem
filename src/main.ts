import './styles/main.css';
import { FixedLoop } from './core/FixedLoop';
import { input } from './input/InputManager';
import { rpg, saveStore } from './rpg/Progression';
import { GameSimulation } from './game/GameSimulation';
import { UIController } from './ui/RipperAndMenus';

function bootstrap(): void {
  saveStore.load();

  const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
  input.init(canvas);

  const sim = new GameSimulation(canvas);
  const ui = new UIController(sim);
  ui.init();

  const loop = new FixedLoop({
    pollInput: (rawDt) => {
      input.poll(rawDt, sim.player.x, sim.player.y);
    },
    fixedUpdate: (dt) => {
      sim.fixedUpdate(dt);
    },
    uiUpdate: (rawDt) => {
      ui.update(rawDt);
    },
    render: (alpha) => {
      sim.render(alpha);
    },
  });

  loop.start();

  // Handle for browser tests and profiling. Removed from production builds.
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__abyss = { sim, ui, rpg, saveStore, loop, input };
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
