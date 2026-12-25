/** 平台抽象接口：唯一接触 window/document/wx 的层实现此接口。 */

export interface PointerSample {
  x: number;
  y: number;
  id: number;
  kind: 'down' | 'move' | 'up' | 'cancel';
}

export type CanvasLike = {
  width: number;
  height: number;
  getContext(type: '2d'): CanvasRenderingContext2D | null;
};

export interface Platform {
  readonly kind: 'web' | 'weapp';
  readonly canvas: CanvasLike;
  /** 视口 CSS 像素尺寸。 */
  size(): { width: number; height: number };
  /** 设备像素比（上限 2）。 */
  dpr(): number;
  /** 按当前尺寸与 DPR 调整画布物理像素。 */
  resizeCanvas(): void;
  requestFrame(cb: (time: number) => void): number;
  cancelFrame(id: number): void;
  now(): number;
  storageGet(key: string): string | null;
  storageSet(key: string, value: string): void;
  onPointer(cb: (sample: PointerSample) => void): void;
  onResize(cb: () => void): void;
  onShow(cb: () => void): void;
  onHide(cb: () => void): void;
}
