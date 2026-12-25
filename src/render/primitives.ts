import { COLOR, font } from '../app/theme';

export type Ctx = CanvasRenderingContext2D;

export function roundRectPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export function fillRoundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function strokeRoundRect(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stroke: string,
  lineWidth = 1,
): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

/** 圆形光晕（径向渐变）。 */
export function glowCircle(ctx: Ctx, x: number, y: number, r: number, color: string, alpha = 0.6): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexWithAlpha(color, alpha));
  g.addColorStop(0.55, hexWithAlpha(color, alpha * 0.35));
  g.addColorStop(1, hexWithAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** 带辉光的实心圆。 */
export function glowDot(ctx: Ctx, x: number, y: number, r: number, color: string, glow = 14): void {
  if (glow > 0) glowCircle(ctx, x, y, r + glow, color, 0.45);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha));
  if (hex.startsWith('rgb')) return hex;
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}

export function drawText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  bold = false,
  baseline: CanvasTextBaseline = 'middle',
): void {
  ctx.font = font(size, bold);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(text, x, y);
}

export function textWidth(ctx: Ctx, text: string, size: number, bold = false): number {
  ctx.font = font(size, bold);
  return ctx.measureText(text).width;
}

/** 按宽度折行（中文按字符断行，英文单词尽量整体保留）。 */
export function wrapText(ctx: Ctx, text: string, size: number, maxWidth: number, bold = false): string[] {
  ctx.font = font(size, bold);
  const lines: string[] = [];
  let cur = '';
  for (const ch of text) {
    if (ch === '\n') {
      lines.push(cur);
      cur = '';
      continue;
    }
    const test = cur + ch;
    if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
      lines.push(cur);
      cur = ch;
    } else {
      cur = test;
    }
  }
  if (cur.length > 0) lines.push(cur);
  return lines;
}

export function drawWrappedText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  color: string,
  lineHeight: number,
  align: CanvasTextAlign = 'left',
  bold = false,
  maxLines = 4,
): number {
  const lines = wrapText(ctx, text, size, maxWidth, bold).slice(0, maxLines);
  ctx.font = font(size, bold);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, y + i * lineHeight);
  }
  return lines.length * lineHeight;
}

/** 按钮：返回是否命中。 */
export interface ButtonOpts {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  color?: string;
  textColor?: string;
  disabled?: boolean;
  fontSize?: number;
}

export function drawButton(ctx: Ctx, o: ButtonOpts): void {
  const r = Math.min(o.h / 2, 16);
  const base = o.color ?? COLOR.cyanDeep;
  if (o.disabled) {
    fillRoundRect(ctx, o.x, o.y, o.w, o.h, r, 'rgba(60, 80, 110, 0.45)');
    strokeRoundRect(ctx, o.x, o.y, o.w, o.h, r, 'rgba(120, 150, 190, 0.25)', 1);
    drawText(ctx, o.label, o.x + o.w / 2, o.y + o.h / 2, o.fontSize ?? 14, 'rgba(190, 210, 235, 0.55)', 'center', true);
    return;
  }
  const g = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h);
  g.addColorStop(0, hexWithAlpha(base, 0.95));
  g.addColorStop(1, hexWithAlpha(base, 0.62));
  fillRoundRect(ctx, o.x, o.y, o.w, o.h, r, g);
  strokeRoundRect(ctx, o.x, o.y, o.w, o.h, r, 'rgba(255,255,255,0.28)', 1);
  drawText(ctx, o.label, o.x + o.w / 2, o.y + o.h / 2, o.fontSize ?? 14, o.textColor ?? '#f4fbff', 'center', true);
}

/** 半透明遮罩 + 居中面板。 */
export function drawModalPanel(ctx: Ctx, w: number, h: number, title: string, titleColor: string = COLOR.cyan): { x: number; y: number } {
  const x = (390 - w) / 2;
  const y = (844 - h) / 2;
  ctx.fillStyle = COLOR.overlay;
  ctx.fillRect(0, 0, 390, 844);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(18, 32, 62, 0.98)');
  g.addColorStop(1, 'rgba(8, 16, 34, 0.98)');
  fillRoundRect(ctx, x, y, w, h, 20, g);
  strokeRoundRect(ctx, x, y, w, h, 20, hexWithAlpha(titleColor, 0.45), 1.5);
  glowCircle(ctx, 195, y, 130, titleColor, 0.12);
  drawText(ctx, title, 195, y + 30, 18, titleColor, 'center', true);
  return { x, y };
}
