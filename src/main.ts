import { Game, SAVE_KEY } from './app/Game';
import { createWeappPlatform, createWebPlatform, isWeappRuntime } from './platform';
import type { Platform } from './platform/types';

function boot(): void {
  const weapp = isWeappRuntime();

  if (weapp) {
    const platform = createWeappPlatform();
    const game = new Game(platform, platform.canvas, SAVE_KEY);
    (globalThis as unknown as { __LUMEN__?: Game }).__LUMEN__ = game;
    return;
  }

  const canvas = document.getElementById('game') as HTMLCanvasElement | null;
  if (!canvas) throw new Error('缺少 #game 画布');
  const platform: Platform = createWebPlatform();
  const game = new Game(platform, canvas, SAVE_KEY);
  (globalThis as unknown as { __LUMEN__?: Game }).__LUMEN__ = game;

  const bootEl = document.getElementById('boot');
  if (bootEl) {
    bootEl.classList.add('hidden');
    setTimeout(() => bootEl.remove(), 600);
  }

  // 页面隐藏 / 关闭时兜底存档
  window.addEventListener('pagehide', () => game.save());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') game.save();
  });
}

boot();
