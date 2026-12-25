/** 平台适配层：屏蔽 Web 与微信小游戏在存储、画布、输入、帧循环上的差异 */

export interface Viewport {
  /** CSS 像素宽 */
  width: number;
  /** CSS 像素高 */
  height: number;
  dpr: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface CanvasLike {
  width: number;
  height: number;
  style?: { width: string; height: string };
  getContext(type: '2d'): CanvasRenderingContext2D | null;
}

export type PointerCallback = (clientX: number, clientY: number) => void;

export interface Platform {
  readonly name: 'web' | 'weapp';
  readonly storage: StorageLike;
  getViewport(): Viewport;
  /** 页面/窗口尺寸变化时回调 */
  onResize(cb: () => void): void;
  /** 绑定指针/触摸按下事件，返回取消绑定的函数 */
  bindPointer(canvas: CanvasLike, cb: PointerCallback): () => void;
  requestFrame(cb: (time: number) => void): void;
  now(): number;
}
