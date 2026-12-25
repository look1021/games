import { Engine, hash01 } from './engine';
import { COLORS, LOGICAL_HEIGHT, LOGICAL_WIDTH, clamp, font, rgba } from './theme';

export interface TextOpts {
  size?: number;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  weight?: number | string;
  serif?: boolean;
  alpha?: number;
  maxWidth?: number;
}

export function text(ctx: CanvasRenderingContext2D, content: string, x: number, y: number, opts: TextOpts = {}): void {
  const {
    size = 26,
    color = COLORS.text,
    align = 'left',
    baseline = 'middle',
    weight = 400,
    serif = false,
    alpha = 1,
    maxWidth,
  } = opts;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = font(size, weight, serif);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (maxWidth && ctx.measureText(content).width > maxWidth) {
    // 超宽时截断并加省略号
    let cut = content;
    while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
    ctx.fillText(`${cut}…`, x, y, maxWidth);
  } else {
    ctx.fillText(content, x, y);
  }
  ctx.restore();
}

/** 按宽度逐字换行（适配中文），返回实际绘制的行数 */
export function wrapText(
  ctx: CanvasRenderingContext2D,
  content: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  opts: TextOpts = {},
  maxLines = 6,
): number {
  const { size = 24, weight = 400, serif = false, ...rest } = opts;
  ctx.save();
  ctx.font = font(size, weight, serif);
  const lines: string[] = [];
  let current = '';
  for (const ch of content) {
    if (ch === '\n') {
      lines.push(current);
      current = '';
      continue;
    }
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = test;
    }
  }
  if (current.length > 0) lines.push(current);
  ctx.restore();
  const shown = lines.slice(0, maxLines);
  shown.forEach((line, i) => {
    text(ctx, line, x, y + i * lineHeight, { size, weight, serif, ...rest });
  });
  return shown.length;
}

export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 2,
): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function panel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { radius?: number; fill?: string; stroke?: string; glow?: string } = {},
): void {
  const { radius = 24, fill = COLORS.panel, stroke = COLORS.panelBorder, glow } = opts;
  if (glow) {
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = 28;
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }
  fillRoundRect(ctx, x, y, w, h, radius, fill, stroke, 2);
}

export interface ButtonOpts {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  onTap: () => void;
  disabled?: boolean;
  active?: boolean;
  variant?: 'gold' | 'ghost' | 'branch';
  accent?: string;
  fontSize?: number;
}

export function button(engine: Engine, opts: ButtonOpts): void {
  const ctx = engine.ctx;
  const { id, x, y, w, h, label, sub, onTap, disabled = false, active = false, variant = 'gold', accent = COLORS.gold, fontSize = 28 } = opts;
  const enabled = !disabled;
  const radius = Math.min(24, h / 2);

  ctx.save();
  if (variant === 'gold' && enabled) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#ffe9a8');
    g.addColorStop(1, '#e0a83c');
    ctx.shadowColor = 'rgba(255, 214, 107, 0.45)';
    ctx.shadowBlur = active ? 26 : 14;
    fillRoundRect(ctx, x, y, w, h, radius, g, 'rgba(255,255,255,0.5)', 2);
  } else if (variant === 'branch' && enabled) {
    fillRoundRect(ctx, x, y, w, h, radius, rgba(accent, 0.2), rgba(accent, 0.9), 2.5);
  } else if (variant === 'ghost') {
    fillRoundRect(ctx, x, y, w, h, radius, active ? rgba(COLORS.gold, 0.16) : 'rgba(15, 22, 48, 0.72)', active ? rgba(COLORS.gold, 0.7) : 'rgba(150, 163, 201, 0.3)', 2);
  } else {
    fillRoundRect(ctx, x, y, w, h, radius, 'rgba(40, 48, 80, 0.7)', 'rgba(150, 163, 201, 0.18)', 2);
  }
  ctx.restore();

  const labelColor = disabled
    ? 'rgba(220, 226, 245, 0.38)'
    : variant === 'gold'
      ? '#3b2606'
      : variant === 'branch'
        ? '#ffffff'
        : COLORS.goldSoft;
  if (sub) {
    text(ctx, label, x + w / 2, y + h / 2 - 11, { size: fontSize, weight: 700, align: 'center', color: labelColor });
    text(ctx, sub, x + w / 2, y + h / 2 + 15, { size: Math.max(16, fontSize - 9), align: 'center', color: disabled ? 'rgba(220,226,245,0.32)' : variant === 'gold' ? '#6b4a12' : COLORS.textMuted });
  } else {
    text(ctx, label, x + w / 2, y + h / 2 + 1, { size: fontSize, weight: 700, align: 'center', color: labelColor });
  }

  if (enabled) engine.hit({ id, x, y, w, h, onTap });
}

export function progressBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  color: string = COLORS.gold,
  bg = 'rgba(255,255,255,0.1)',
): void {
  fillRoundRect(ctx, x, y, w, h, h / 2, bg);
  const fillW = Math.max(0, Math.min(1, ratio)) * w;
  if (fillW > 0) {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, rgba(color, 0.7));
    g.addColorStop(1, color);
    fillRoundRect(ctx, x, y, Math.max(h, fillW), h, h / 2, g);
  }
}

/** 夜空装饰：星点 + 缓慢上升的萤火 */
export function drawStarfield(ctx: CanvasRenderingContext2D, t: number): void {
  ctx.save();
  for (let i = 0; i < 70; i++) {
    const x = hash01(i * 3.1) * LOGICAL_WIDTH;
    const y = hash01(i * 7.7 + 1) * LOGICAL_HEIGHT * 0.82;
    const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.6 + hash01(i) * 1.4) + i));
    const r = 1 + hash01(i * 2.3) * 2.2;
    ctx.globalAlpha = tw * 0.75;
    ctx.fillStyle = i % 5 === 0 ? COLORS.gold : '#dfe8ff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 14; i++) {
    const speed = 8 + hash01(i * 5.3) * 14;
    const x = (hash01(i * 11.3) * LOGICAL_WIDTH + Math.sin(t * 0.5 + i) * 26 + LOGICAL_WIDTH) % LOGICAL_WIDTH;
    const y = LOGICAL_HEIGHT - ((t * speed + hash01(i * 13.7) * LOGICAL_HEIGHT) % (LOGICAL_HEIGHT + 80));
    const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.8 + i * 2));
    ctx.globalAlpha = a;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 14);
    g.addColorStop(0, 'rgba(255, 226, 150, 0.95)');
    g.addColorStop(1, 'rgba(255, 226, 150, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 远景世界树剪影：restoration 0~1 控制树冠茂盛/发光程度 */
export function drawTreeSilhouette(
  ctx: CanvasRenderingContext2D,
  t: number,
  restoration: number,
  full = false,
): void {
  const cx = LOGICAL_WIDTH / 2;
  const baseY = full ? 1060 : 980;
  const level = clamp(restoration, 0, 1);
  ctx.save();
  // 背光
  const halo = ctx.createRadialGradient(cx, baseY - 380, 20, cx, baseY - 380, 420);
  const haloAlpha = 0.1 + level * 0.32;
  halo.addColorStop(0, `rgba(255, 214, 107, ${haloAlpha})`);
  halo.addColorStop(0.5, `rgba(140, 120, 255, ${haloAlpha * 0.35})`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, baseY - 800, LOGICAL_WIDTH, 800);

  // 树干与主枝
  const trunk = ctx.createLinearGradient(cx - 60, 0, cx + 60, 0);
  trunk.addColorStop(0, '#1a1730');
  trunk.addColorStop(0.5, `rgb(${44 + Math.round(level * 24)}, ${34 + Math.round(level * 18)}, ${64 + Math.round(level * 10)})`);
  trunk.addColorStop(1, '#151226');
  ctx.fillStyle = trunk;
  ctx.beginPath();
  ctx.moveTo(cx - 46, baseY);
  ctx.bezierCurveTo(cx - 32, baseY - 160, cx - 44, baseY - 300, cx - 26, baseY - 390);
  ctx.bezierCurveTo(cx - 120, baseY - 470, cx - 200, baseY - 520, cx - 250, baseY - 600);
  ctx.lineTo(cx - 214, baseY - 618);
  ctx.bezierCurveTo(cx - 150, baseY - 545, cx - 80, baseY - 500, cx - 6, baseY - 470);
  ctx.bezierCurveTo(cx - 30, baseY - 560, cx - 40, baseY - 650, cx - 8, baseY - 720);
  ctx.lineTo(cx + 46, baseY - 716);
  ctx.bezierCurveTo(cx + 22, baseY - 620, cx + 26, baseY - 540, cx + 46, baseY - 470);
  ctx.bezierCurveTo(cx + 110, baseY - 510, cx + 160, baseY - 560, cx + 216, baseY - 624);
  ctx.lineTo(cx + 250, baseY - 602);
  ctx.bezierCurveTo(cx + 200, baseY - 520, cx + 120, baseY - 460, cx + 40, baseY - 386);
  ctx.bezierCurveTo(cx + 52, baseY - 280, cx + 40, baseY - 140, cx + 54, baseY);
  ctx.closePath();
  ctx.fill();

  // 树冠叶簇：随复苏度增加数量与亮度
  const total = full ? 46 : 34;
  const activeCount = Math.round(total * (0.18 + level * 0.82));
  for (let i = 0; i < total; i++) {
    const angle = -Math.PI + hash01(i * 3.3 + 2) * Math.PI * 2;
    const dist = 140 + hash01(i * 5.1) * 280;
    const x = cx + Math.cos(angle) * dist * 1.15;
    const y = baseY - 480 + Math.sin(angle) * dist * 0.62;
    const r = 34 + hash01(i * 9.7) * 46;
    const lit = i < activeCount;
    const pulse = 0.75 + 0.25 * Math.sin(t * 1.3 + i);
    const hue = i % 4;
    const palette = ['rgba(126, 217, 160,', 'rgba(255, 154, 98,', 'rgba(244, 208, 111,', 'rgba(159, 201, 255,'];
    ctx.globalAlpha = lit ? (0.28 + level * 0.28) * pulse : 0.12;
    ctx.fillStyle = `${palette[hue]}${lit ? 0.85 : 0.5})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (lit && i % 3 === 0) {
      ctx.globalAlpha = 0.35 + 0.4 * pulse;
      ctx.fillStyle = 'rgba(255, 240, 190, 0.9)';
      ctx.beginPath();
      ctx.arc(x - r * 0.2, y - r * 0.25, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // 树冠顶部曦光
  if (level > 0.55 || full) {
    const crownGlow = ctx.createRadialGradient(cx, baseY - 640, 0, cx, baseY - 640, 220);
    crownGlow.addColorStop(0, `rgba(255, 236, 170, ${0.35 + 0.3 * Math.sin(t * 1.1) * 0.5 + 0.15})`);
    crownGlow.addColorStop(1, 'rgba(255, 236, 170, 0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = crownGlow;
    ctx.beginPath();
    ctx.arc(cx, baseY - 640, 220, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
