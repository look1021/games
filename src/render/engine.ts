import { COLORS, LOGICAL_HEIGHT, LOGICAL_WIDTH, clamp } from './theme';
import type { CanvasLike, Platform } from '../platform/types';

export interface HitRegion {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  onTap: () => void;
}

/** 逻辑分辨率 720×1280 的画布引擎：负责 DPR 缩放、居中留白、输入坐标换算与点击热区派发 */
export class Engine {
  readonly canvas: CanvasLike;
  readonly ctx: CanvasRenderingContext2D;
  readonly platform: Platform;
  width = LOGICAL_WIDTH;
  height = LOGICAL_HEIGHT;
  /** 逻辑坐标 → CSS 像素的缩放 */
  scale = 1;
  offX = 0;
  offY = 0;
  private dpr = 1;
  private hits: HitRegion[] = [];

  constructor(platform: Platform, canvas: CanvasLike) {
    this.platform = platform;
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法获取 2D 渲染上下文');
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    const vp = this.platform.getViewport();
    this.dpr = vp.dpr;
    this.canvas.width = Math.round(vp.width * vp.dpr);
    this.canvas.height = Math.round(vp.height * vp.dpr);
    if (this.canvas.style) {
      this.canvas.style.width = `${vp.width}px`;
      this.canvas.style.height = `${vp.height}px`;
    }
    this.scale = Math.min(vp.width / LOGICAL_WIDTH, vp.height / LOGICAL_HEIGHT);
    this.offX = (vp.width - LOGICAL_WIDTH * this.scale) / 2;
    this.offY = (vp.height - LOGICAL_HEIGHT * this.scale) / 2;
  }

  /** 绑定输入并派发到当前帧登记的热区 */
  bindInput(): void {
    this.platform.bindPointer(this.canvas, (clientX, clientY) => {
      const x = (clientX - this.offX) / this.scale;
      const y = (clientY - this.offY) / this.scale;
      this.dispatch(x, y);
    });
  }

  dispatch(x: number, y: number): boolean {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const hit = this.hits[i];
      if (x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h) {
        hit.onTap();
        return true;
      }
    }
    return false;
  }

  hit(region: HitRegion): void {
    this.hits.push(region);
  }

  clearHits(): void {
    this.hits.length = 0;
  }

  /** 当前帧的可点击热区（供自动化测试定位） */
  debugHits(): Array<{ id: string; x: number; y: number; w: number; h: number }> {
    return this.hits.map(({ id, x, y, w, h }) => ({ id, x, y, w, h }));
  }

  /** 每帧开始：重置热区、设置变换、清屏并铺上夜空底色 */
  beginFrame(): CanvasRenderingContext2D {
    this.hits.length = 0;
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, this.dpr * this.offX, this.dpr * this.offY);
    ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
    g.addColorStop(0, COLORS.bgTop);
    g.addColorStop(0.55, COLORS.bgMid);
    g.addColorStop(1, COLORS.bgBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    return ctx;
  }
}

/** 轻量确定性伪随机，用于星点/萤火等纯装饰元素的位置生成 */
export function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function safeRatio(value: number, max: number): number {
  if (max <= 0) return 0;
  return clamp(value / max, 0, 1);
}
