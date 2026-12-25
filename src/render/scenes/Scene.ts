import type { SceneName } from '../../core/types';
import type { Game } from '../../app/Game';

export interface Scene {
  readonly name: SceneName;
  enter(): void;
  exit(): void;
  update(now: number, dt: number): void;
  /** 是否需要持续重绘（动画进行中）。 */
  needsAnimation(): boolean;
  draw(g: Game): void;
  pointerDown(x: number, y: number): void;
  pointerMove(x: number, y: number): void;
  pointerUp(x: number, y: number): void;
  pointerCancel(): void;
}
