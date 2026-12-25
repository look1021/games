import type { Game } from '../../app/Game';
import type { Scene } from './Scene';
import { COLOR, W, H } from '../../app/theme';
import { drawText, glowCircle, hexWithAlpha } from '../primitives';
import { drawItemIcon } from '../sprites/items';

const STAGE_MS = 1800;
const TOTAL_MS = 9000;
const CAPTIONS = ['宇宙大爆炸', '空间急速膨胀', '旋臂银河成形', '太阳系诞生', '原始地球 · 生命萌芽'];

/** 开幕演出：5 段共约 9 秒，1.5 秒后右上角出现「跳过」。 */
export class OpeningScene implements Scene {
  readonly name = 'opening' as const;
  private startAt = 0;
  private accents: Array<{ x: number; y: number; r: number; a: number; phase: number }> = [];

  constructor(private g: Game) {}

  enter(): void {
    this.startAt = this.g.now();
    this.accents = [];
    for (let i = 0; i < 110; i++) {
      const a = i * 2.399963;
      const rr = Math.sqrt(i / 110);
      this.accents.push({
        x: Math.cos(a) * rr,
        y: Math.sin(a) * rr,
        r: 0.6 + ((i * 7) % 10) / 10 * 1.8,
        a: 0.25 + ((i * 13) % 10) / 10 * 0.65,
        phase: (i * 29) % 100,
      });
    }
  }

  exit(): void {}

  private elapsed(): number {
    return this.g.now() - this.startAt;
  }

  update(): void {
    if (this.elapsed() >= TOTAL_MS) this.finish();
  }

  needsAnimation(): boolean {
    return true;
  }

  private finish(): void {
    if (this.g.state.openingSeen && this.g.scene.name !== 'opening') return;
    this.g.state.openingSeen = true;
    this.g.scheduleSave();
    this.g.goScene('background');
  }

  private skipRect(): { x: number; y: number; w: number; h: number } {
    return { x: W - 82, y: 14, w: 68, h: 32 };
  }

  draw(g: Game): void {
    const ctx = g.surface.ctx;
    const t = Math.min(TOTAL_MS, this.elapsed());
    const stage = Math.min(4, Math.floor(t / STAGE_MS));
    const local = stage === 4 && t >= TOTAL_MS ? STAGE_MS : Math.min(STAGE_MS, t - stage * STAGE_MS);
    const fade = Math.min(1, local / 260) * Math.min(1, Math.max(0, (STAGE_MS - local) / 260));
    const p = local / STAGE_MS;

    ctx.fillStyle = '#02030a';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = fade;
    switch (stage) {
      case 0:
        this.drawBigBang(ctx, p);
        break;
      case 1:
        this.drawExpand(ctx, p);
        break;
      case 2:
        this.drawGalaxy(ctx, p);
        break;
      case 3:
        this.drawSolar(ctx, p);
        break;
      default:
        this.drawEarth(ctx, p);
        break;
    }
    ctx.restore();

    // 字幕
    ctx.save();
    ctx.globalAlpha = Math.min(1, fade + 0.15);
    const caption = CAPTIONS[stage];
    const words = caption.length;
    const cw = 28 + words * 17;
    ctx.fillStyle = 'rgba(4, 8, 18, 0.55)';
    this.pill(ctx, (W - cw) / 2, 752, cw, 34, 17);
    drawText(ctx, caption, W / 2, 770, 15, '#dceeff', 'center', true);
    ctx.restore();

    // 进度点
    for (let i = 0; i < 5; i++) {
      const cx = W / 2 - 28 + i * 14;
      ctx.fillStyle = i === stage ? COLOR.cyan : 'rgba(120, 160, 210, 0.3)';
      ctx.beginPath();
      ctx.arc(cx, 806, i === stage ? 3 : 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 跳过按钮（1.5 秒后）
    if (t >= 1500) {
      const r = this.skipRect();
      ctx.fillStyle = 'rgba(10, 18, 36, 0.72)';
      this.pill(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.strokeStyle = 'rgba(140, 190, 255, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      drawText(ctx, '跳过 ›', r.x + r.w / 2, r.y + r.h / 2 + 1, 13, '#cfe6ff', 'center', true);
    }
  }

  private pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x + r, y + h);
    ctx.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
    ctx.fill();
  }

  private drawBigBang(ctx: CanvasRenderingContext2D, p: number): void {
    const cx = W / 2;
    const cy = 380;
    // 闪光
    const flash = Math.max(0, 1 - p * 3.2);
    glowCircle(ctx, cx, cy, 240 + p * 120, '#ffe9b0', 0.35 * flash + 0.12);
    glowCircle(ctx, cx, cy, 90 + p * 80, '#ffffff', 0.5 * flash + 0.1);
    // 奇点脉动
    const pulse = 0.5 + 0.5 * Math.sin(p * Math.PI * 6);
    glowCircle(ctx, cx, cy, 46 + pulse * 10, '#ffd166', 0.9);
    ctx.fillStyle = '#fffdf2';
    ctx.beginPath();
    ctx.arc(cx, cy, 9 + pulse * 3, 0, Math.PI * 2);
    ctx.fill();
    // 冲击波环
    for (let i = 0; i < 4; i++) {
      const k = (p * 1.8 + i * 0.25) % 1;
      const rr = 12 + k * 230;
      ctx.strokeStyle = hexWithAlpha(i % 2 === 0 ? '#ffd166' : '#8fd8ff', (1 - k) * 0.65);
      ctx.lineWidth = 2.4 - k * 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 迸射粒子
    for (const a of this.accents.slice(0, 70)) {
      const rr = 14 + p * 220 * (0.35 + (a.phase / 100) * 0.65);
      const x = cx + a.x * rr;
      const y = cy + a.y * rr;
      ctx.fillStyle = hexWithAlpha(a.phase % 3 === 0 ? '#ffe9b0' : '#bfe4ff', a.a * fadeInOut(p));
      ctx.beginPath();
      ctx.arc(x, y, a.r * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    // 中心标注
    drawText(ctx, '∞', cx, cy - 1, 34, '#3a2a10', 'center', true);
  }

  private drawExpand(ctx: CanvasRenderingContext2D, p: number): void {
    const cx = W / 2;
    const cy = 380;
    const ease = 1 - Math.pow(1 - p, 2.2);
    const rad = 30 + ease * 320;
    // 球壳
    const g = ctx.createRadialGradient(cx, cy, rad * 0.2, cx, cy, rad);
    g.addColorStop(0, 'rgba(30, 60, 140, 0.05)');
    g.addColorStop(0.7, 'rgba(70, 110, 220, 0.16)');
    g.addColorStop(0.94, 'rgba(180, 220, 255, 0.55)');
    g.addColorStop(1, 'rgba(120, 180, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexWithAlpha('#9fd8ff', 0.5 * (1 - p * 0.5));
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
    // 内部星点
    for (const a of this.accents) {
      const rr = rad * 0.92 * Math.sqrt((a.phase + 8) / 108);
      const sp = a.phase / 100;
      const ang = (sp * Math.PI * 2 + p * 0.8) % (Math.PI * 2);
      const x = cx + Math.cos(ang) * rr;
      const y = cy + Math.sin(ang) * rr;
      ctx.fillStyle = hexWithAlpha(sp > 0.6 ? '#ffe9b0' : '#d6efff', a.a);
      ctx.beginPath();
      ctx.arc(x, y, a.r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
    // 核心
    glowCircle(ctx, cx, cy, 60, '#8fd8ff', 0.25 * (1 - p));
  }

  private drawGalaxy(ctx: CanvasRenderingContext2D, p: number): void {
    const cx = W / 2;
    const cy = 380;
    const zoom = 0.55 + p * 0.9;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.45 + p * 0.35);
    ctx.scale(zoom, zoom);
    for (let arm = 0; arm < 3; arm++) {
      ctx.save();
      ctx.rotate((arm / 3) * Math.PI * 2);
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const tt = i / 40;
        const ang = tt * Math.PI * 1.55;
        const rr = 6 + tt * 130;
        const x = Math.cos(ang) * rr;
        const y = Math.sin(ang) * rr * 0.62;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const grad = ctx.createLinearGradient(0, 0, 130, 0);
      grad.addColorStop(0, 'rgba(255, 235, 190, 0.75)');
      grad.addColorStop(0.5, 'rgba(170, 150, 255, 0.65)');
      grad.addColorStop(1, 'rgba(90, 140, 255, 0.1)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 16;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
    glowCircle(ctx, 0, 0, 70, '#ffe9b0', 0.9);
    ctx.fillStyle = '#fff8e6';
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    // 星点
    for (let i = 0; i < 90; i++) {
      const a = i * 2.399963 + p * 0.4;
      const rr = 12 + Math.sqrt(i / 90) * 145;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr * 0.62;
      ctx.fillStyle = hexWithAlpha(i % 4 === 0 ? '#ffe9b0' : '#ffffff', 0.35 + (i % 5) * 0.12);
      ctx.beginPath();
      ctx.arc(x, y, 1 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // 穿过旋臂时的星流
    for (const a of this.accents.slice(0, 50)) {
      const x = (a.x * 0.5 + 0.5) * W;
      const y = (a.y * 0.5 + 0.5) * H;
      ctx.strokeStyle = hexWithAlpha('#bfe4ff', a.a * 0.35 * p);
      ctx.lineWidth = a.r * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (x - cx) * 0.12, y + (y - cy) * 0.12);
      ctx.stroke();
    }
  }

  private drawSolar(ctx: CanvasRenderingContext2D, p: number): void {
    const cx = W / 2;
    const cy = 380;
    const zoom = 2.4 - Math.min(1, p * 1.15) * 1.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(zoom, zoom);
    glowCircle(ctx, 0, 0, 110, '#ffb347', 0.5);
    const g = ctx.createRadialGradient(-8, -8, 2, 0, 0, 34);
    g.addColorStop(0, '#fffbe8');
    g.addColorStop(0.5, '#ffd166');
    g.addColorStop(1, '#ff8a3c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    // 轨道与行星
    const orbits: Array<[number, number, number, string, number]> = [
      [62, 26, 4.5, '#c7b8a8', 0.6],
      [92, 40, 6.5, '#ffd9a0', 1.2],
      [122, 54, 8, '#4fd1ff', 1.9],
      [152, 68, 5.5, '#ff9a7a', 2.6],
      [186, 84, 11, '#e8c08a', 3.4],
    ];
    orbits.forEach(([rx, ry, rr, c, phase], i) => {
      ctx.strokeStyle = 'rgba(160, 200, 255, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      const a = phase + p * 2.2;
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      glowCircle(ctx, x, y, rr * 2.6, c, 0.4);
      drawItemIcon(ctx, i === 2 ? 'earth' : 'life', x, y, rr * 1.2, c);
      if (i !== 2) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  private drawEarth(ctx: CanvasRenderingContext2D, p: number): void {
    const cx = W / 2;
    const cy = 370;
    const rad = 110 + Math.min(1, p * 1.6) * 55;
    glowCircle(ctx, cx, cy, rad * 1.9, '#4fd1ff', 0.35);
    drawItemIcon(ctx, 'earth', cx, cy, rad, '#4fd1ff');
    // 地表绿光微点
    const ga = Math.min(1, Math.max(0, (p - 0.35) * 2.4));
    if (ga > 0) {
      const gx = cx + 28;
      const gy = cy + 34;
      const tw = 0.6 + 0.4 * Math.sin(p * Math.PI * 10);
      glowCircle(ctx, gx, gy, 34 * (0.7 + p * 0.5), '#7dffb0', 0.65 * ga * tw);
      ctx.fillStyle = hexWithAlpha('#d6ffe6', ga);
      ctx.beginPath();
      ctx.arc(gx, gy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // 大气弧光
    ctx.strokeStyle = hexWithAlpha('#aee8ff', 0.35 * (1 - p * 0.4));
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, rad + 12, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    // 背景星
    for (const a of this.accents.slice(0, 60)) {
      const x = (a.x * 0.55 + 0.5) * W;
      const y = (a.y * 0.55 + 0.5) * H;
      if (Math.hypot(x - cx, y - cy) < rad * 1.2) continue;
      ctx.fillStyle = hexWithAlpha('#ffffff', a.a * 0.7);
      ctx.beginPath();
      ctx.arc(x, y, a.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  pointerDown(x: number, y: number): void {
    const t = this.elapsed();
    if (t < 1500) return;
    const r = this.skipRect();
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      this.finish();
    }
  }

  pointerMove(): void {}
  pointerUp(): void {}
  pointerCancel(): void {}
}

function fadeInOut(p: number): number {
  return Math.min(1, p * 4) * Math.min(1, Math.max(0, (1 - p) * 3 + 0.2));
}
