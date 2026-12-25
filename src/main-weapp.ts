import { Game } from './app/Game';
import { createWeappPlatform, type WeappCanvas } from './platform/weapp';

/** 微信小程序入口：由页面传入 Canvas 2D 节点后启动游戏。 */
export function bootWeapp(canvas: WeappCanvas): Game {
  const platform = createWeappPlatform(canvas);
  platform.resizeCanvas();
  const game = new Game(platform);
  game.start();
  return game;
}
