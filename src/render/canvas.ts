import type { Platform } from '../platform/Platform';

/** 逻辑画布坐标变换：390×844 等比缩放居中，处理 DPR 与安全区。 */
export class Surface {
  readonly ctx: CanvasRenderingContext2D;
  cssW = 390;
  cssH = 844;
  dpr = 1;
  scale = 1;
  offsetX = 0;
  offsetY = 0;

  constructor(private platform: Platform) {
    const ctx = platform.canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建 2D 画布上下文');
    this.ctx = ctx;
    this.measure();
  }

  measure(): void {
    const { width, height } = this.platform.size();
    this.cssW = Math.max(1, width);
    this.cssH = Math.max(1, height);
    this.dpr = Math.max(0.5, Math.min(2, this.platform.dpr()));
    this.scale = Math.min(this.cssW / 390, this.cssH / 844);
    this.offsetX = (this.cssW - 390 * this.scale) / 2;
    this.offsetY = (this.cssH - 844 * this.scale) / 2;
  }

  /** 物理像素 → 逻辑像素。 */
  toLogical(cssX: number, cssY: number): { x: number; y: number } {
    return {
      x: (cssX - this.offsetX) / this.scale,
      y: (cssY - this.offsetY) / this.scale,
    };
  }

  /** 开始一帧：重置变换、填充深空底色，并进入逻辑坐标空间。 */
  begin(bg: string): void {
    this.measure();
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.cssW, this.cssH);
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);
  }

  end(): void {
    this.ctx.restore();
  }
}
