import { hexWithAlpha, glowCircle, type Ctx } from '../primitives';

/** 世界树程序化绘制：10 个阶段（0–9），随 stage 逐步生长。cx/cy 为树根上方基准点，size 约 60。 */
export function drawWorldTree(ctx: Ctx, stage: number, cx: number, cy: number, size: number, time: number): void {
  const s = size / 60;
  const pulse = 0.5 + 0.5 * Math.sin(time / 600);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stage <= 0) {
    // 阶段 0：黑暗中一点呼吸微光
    glowCircle(ctx, 0, 6, 30 + pulse * 8, '#8fd8ff', 0.28 + pulse * 0.12);
    glowCircle(ctx, 0, 6, 14 + pulse * 4, '#ffe9a8', 0.65);
    ctx.fillStyle = '#fffbe6';
    ctx.beginPath();
    ctx.arc(0, 6, 3.2 + pulse * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // 根部光晕
  glowCircle(ctx, 0, 22, 30, '#5ee0a0', 0.16 + (stage >= 4 ? 0.08 : 0));
  if (stage >= 8) glowCircle(ctx, 0, 2, 40, '#ffd166', 0.12 + pulse * 0.08);

  // 根须（stage>=1）
  ctx.strokeStyle = '#7f8f6a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.quadraticCurveTo(-6, 24, -13, 26);
  ctx.moveTo(0, 20);
  ctx.quadraticCurveTo(6, 24, 13, 26);
  ctx.moveTo(0, 21);
  ctx.quadraticCurveTo(0, 26, 0, 27);
  ctx.stroke();

  // 主干（stage 2 细芽 → 阶段 3+ 主干）
  const trunkW = stage <= 2 ? 3 : 3.6 + Math.min(3, (stage - 2) * 0.8);
  ctx.strokeStyle = '#8a6a44';
  ctx.lineWidth = trunkW;
  ctx.beginPath();
  ctx.moveTo(0, 22);
  if (stage === 2) {
    ctx.quadraticCurveTo(-2, 10, 1, 0);
  } else {
    const top = stage >= 6 ? -10 : -6;
    ctx.quadraticCurveTo(-3, 6, 0, top);
  }
  ctx.stroke();
  // 树干高光
  ctx.strokeStyle = 'rgba(220, 190, 140, 0.35)';
  ctx.lineWidth = Math.max(1, trunkW * 0.3);
  ctx.beginPath();
  ctx.moveTo(-1, 20);
  ctx.lineTo(-1.5, 2);
  ctx.stroke();

  if (stage === 2) {
    // 嫩芽两片小叶
    leaf(ctx, 1, 0, -8, -7, 8, 4.5, '#6fe6a0', -0.5);
    leaf(ctx, 1, 0, 9, -6, 7.5, 4.2, '#8fffc0', 0.3);
  }

  if (stage >= 3) {
    // 顶部主枝
    ctx.strokeStyle = '#8a6a44';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(0, -11, 2, -16);
    ctx.stroke();
  }

  if (stage >= 4) {
    // 分枝
    ctx.strokeStyle = '#8a6a44';
    ctx.lineWidth = 2.2;
    const branches: Array<[number, number, number, number, number, number]> = [
      [-1, 0, -10, -5, -15, -12],
      [1, -1, 10, -6, 15, -13],
      [0, -6, -6, -13, -10, -19],
      [1, -7, 8, -13, 11, -19],
    ];
    for (const [x0, y0, qx, qy, x1, y1] of branches) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(qx, qy, x1, y1);
      ctx.stroke();
    }
  }

  // 树叶/树冠
  if (stage >= 5) {
    const leafSpots: Array<[number, number, number, string]> = [
      [-14, -13, 6.5, '#5ee0a0'],
      [14, -14, 6.5, '#6fe6a0'],
      [-9, -20, 6.5, '#8fffc0'],
      [10, -20, 6.5, '#5ec8a0'],
      [1, -17, 7, '#7bffa8'],
    ];
    for (const [x, y, rr, c] of leafSpots) {
      leaf(ctx, x, y, x - 1, y - 4, rr * 1.6, rr, c, 0);
    }
  }
  if (stage >= 6) {
    const canopy: Array<[number, number, number, string]> = [
      [-17, -8, 7, '#48c18a'],
      [17, -9, 7, '#48c18a'],
      [-11, -22, 7.5, '#6fe6a0'],
      [11, -23, 7.5, '#6fe6a0'],
      [0, -25, 9, '#7bffa8'],
      [-5, -14, 7, '#5bd39a'],
      [6, -13, 7, '#5bd39a'],
    ];
    for (const [x, y, rr, c] of canopy) {
      const g = ctx.createRadialGradient(x - rr * 0.3, y - rr * 0.35, 1, x, y, rr);
      g.addColorStop(0, '#eaffd8');
      g.addColorStop(0.45, c);
      g.addColorStop(1, hexWithAlpha(c, 0.55));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 灵光繁花（stage>=7）
  if (stage >= 7) {
    const flowers: Array<[number, number]> = [
      [-15, -12],
      [14, -13],
      [-9, -21],
      [9, -22],
      [0, -16],
      [2, -27],
      [-18, -6],
      [18, -7],
    ];
    flowers.forEach(([x, y], i) => {
      const tw = 0.6 + 0.4 * Math.sin(time / 400 + i * 1.7);
      ctx.fillStyle = hexWithAlpha('#ffe08a', 0.75 * tw + 0.2);
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      glowCircle(ctx, x, y, 6, '#ffd166', 0.35 * tw);
    });
  }

  // 星光流转（stage>=8）
  if (stage >= 8) {
    for (let i = 0; i < 5; i++) {
      const t = ((time / 2200 + i / 5) % 1);
      const a = t * Math.PI * 2;
      const rr = 22 + Math.sin(t * Math.PI * 2) * 3;
      const x = Math.cos(a) * rr;
      const y = -8 + Math.sin(a) * rr * 0.55;
      ctx.fillStyle = hexWithAlpha('#9fe8ff', Math.sin(t * Math.PI) * 0.9);
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = hexWithAlpha('#7fd4ff', 0.16 + pulse * 0.1);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -8, 24, 13, -0.15, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 完整世界树（stage>=9）：金色光环
  if (stage >= 9) {
    glowCircle(ctx, 0, -6, 34, '#ffd166', 0.22 + pulse * 0.1);
    ctx.strokeStyle = hexWithAlpha('#ffe9a8', 0.45);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -6, 28, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function leaf(ctx: Ctx, x0: number, y0: number, x: number, y: number, rw: number, rh: number, color: string, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = ctx.createLinearGradient(-rw, -rh, rw, rh);
  g.addColorStop(0, '#f0ffe0');
  g.addColorStop(0.4, color);
  g.addColorStop(1, hexWithAlpha(color, 0.55));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-rw, 0);
  ctx.quadraticCurveTo(0, -rh * 1.6, rw, 0);
  ctx.quadraticCurveTo(0, rh * 1.6, -rw, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-rw * 0.8, 0);
  ctx.lineTo(rw * 0.8, 0);
  ctx.stroke();
  ctx.restore();
  void x0;
  void y0;
}
