import { Game } from './app/Game';
import { createWebPlatform } from './platform/web';

declare global {
  // eslint-disable-next-line no-var
  var __TIMETRAVEL_GAME__: Game | undefined;
}

function boot(): void {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('缺少 #game-canvas');
  const platform = createWebPlatform(canvas);
  platform.resizeCanvas();
  const game = new Game(platform);
  globalThis.__TIMETRAVEL_GAME__ = game;
  game.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
