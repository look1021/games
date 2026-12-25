import type { Game } from '../../app/Game';
import type { Scene } from './Scene';
import type { SceneName, VolumeDef } from '../../core/types';
import { COLOR, W, H, LAYOUT, clamp, pointInRect } from '../../app/theme';
import {
  drawText,
  fillRoundRect,
  glowCircle,
  glowDot,
  hexWithAlpha,
  strokeRoundRect,
  textWidth,
} from '../primitives';
import { drawMapBackground, mapMarkerPos } from '../sprites/maps';
import { drawItemIcon } from '../sprites/items';
import { drawUiIcon } from '../ui/icons';
import { CONTENT } from '../../content/registry';

const SCALE = 0.68;
const SWITCH_RECT = { x: W - 104, y: 14, w: 90, h: 34 };

/** 背景界面：可拖动卷地图、章节节点与卷切换；引导前仅显示「黑暗中的微光」序幕。 */
export class BackgroundScene implements Scene {
  readonly name: SceneName = 'background';
  private g: Game;
  private offsetX = 0;
  private offsetY = 0;
  private dragging = false;
  private lastPX = 0;
  private lastPY = 0;
  private dragged = false;
  private lastVolId = '';

  constructor(g: Game) {
    this.g = g;
  }

  enter(): void {
    this.resetView();
  }

  exit(): void {
    this.dragging = false;
  }

  update(_now: number, _dt: number): void {
    if (this.lastVolId !== this.g.volume.id) this.resetView();
  }

  needsAnimation(): boolean {
    return true;
  }

  private mapVisible(): boolean {
    const vol = this.g.volume;
    const st = this.g.state;
    if (vol.tutorial?.enabled && !st.volumeCompleted[vol.id] && st.tutorial.step < 5) return false;
    return true;
  }

  private chapterIndex(): number {
    const vol = this.g.volume;
    const done = this.g.state.volumeProgress[vol.id]?.chaptersCompleted ?? [];
    for (let i = 0; i < vol.chapters.length; i++) {
      if (!done.includes(vol.chapters[i].id)) return i;
    }
    return Math.max(0, vol.chapters.length - 1);
  }

  private clampPan(): void {
    const vol = this.g.volume;
    const dw = vol.map.width * SCALE;
    const dh = vol.map.height * SCALE;
    this.offsetX = clamp(this.offsetX, Math.min(0, W - dw), 0);
    this.offsetY = clamp(this.offsetY, Math.min(0, H - dh), 0);
  }

  private resetView(): void {
    const vol = this.g.volume;
    this.lastVolId = vol.id;
    const idx = this.chapterIndex();
    const m = mapMarkerPos(vol.map.theme, idx);
    this.offsetX = W / 2 - m.x * SCALE;
    this.offsetY = H * 0.44 - m.y * SCALE;
    this.clampPan();
    this.dragging = false;
    this.dragged = false;
  }

  pointerDown(x: number, y: number): void {
    if (!this.mapVisible()) return;
    if (pointInRect(x, y, SWITCH_RECT)) {
      this.g.openModal({ type: 'volume' });
      return;
    }
    this.dragging = true;
    this.lastPX = x;
    this.lastPY = y;
  }

  pointerMove(x: number, y: number): void {
    if (!this.dragging || !this.mapVisible()) return;
    const dx = x - this.lastPX;
    const dy = y - this.lastPY;
    this.lastPX = x;
    this.lastPY = y;
    this.offsetX += dx;
    this.offsetY += dy;
    this.clampPan();
    if (Math.abs(dx) + Math.abs(dy) > 1.5) this.dragged = true;
  }

  pointerUp(_x: number, _y: number): void {
    this.dragging = false;
  }

  pointerCancel(): void {
    this.dragging = false;
  }

  draw(g: Game): void {
    const ctx = g.surface.ctx;
    const time = g.now();
    if (!this.mapVisible()) {
      this.drawPrelude(ctx, time);
      return;
    }
    const vol = g.volume;
    this.clampPan();

    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(SCALE, SCALE);
    drawMapBackground(ctx, vol.map.theme, vol.map.width, vol.map.height, time);
    this.drawRoute(ctx, vol, time);
    ctx.restore();

    this.drawHud(ctx, vol);
  }

  private drawRoute(ctx: CanvasRenderingContext2D, vol: VolumeDef, time: number): void {
    const done = this.g.state.volumeProgress[vol.id]?.chaptersCompleted ?? [];
    const positions = vol.chapters.map((_, i) => mapMarkerPos(vol.map.theme, i));

    // 章节点之间的虚线星路
    if (positions.length > 1) {
      ctx.save();
      ctx.setLineDash([10, 9]);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(140, 210, 255, 0.26)';
      ctx.beginPath();
      positions.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.restore();

      // 已完成的路径段高亮
      ctx.save();
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.strokeStyle = hexWithAlpha(COLOR.green, 0.42);
      for (let i = 0; i < positions.length - 1; i++) {
        if (!done.includes(vol.chapters[i].id)) continue;
        ctx.beginPath();
        ctx.moveTo(positions[i].x, positions[i].y);
        ctx.lineTo(positions[i + 1].x, positions[i + 1].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    const curIdx = this.chapterIndex();
    vol.chapters.forEach((ch, i) => {
      const p = positions[i];
      const isDone = done.includes(ch.id);
      const isCurrent = !isDone && i === curIdx;
      const color = isDone ? COLOR.green : isCurrent ? COLOR.cyan : '#6b84a8';
      const pulse = 0.5 + 0.5 * Math.sin(time / 380 + i * 1.3);
      const r = 24;

      glowCircle(ctx, p.x, p.y, isCurrent ? 66 + pulse * 12 : 52, color, isDone ? 0.34 : isCurrent ? 0.4 : 0.16);

      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8, 20, 40, 0.92)';
      ctx.fill();
      ctx.strokeStyle = isDone ? hexWithAlpha(COLOR.green, 0.82) : isCurrent ? hexWithAlpha(COLOR.cyan, 0.5 + 0.42 * pulse) : 'rgba(110, 140, 180, 0.42)';
      ctx.lineWidth = isCurrent ? 3.4 : 2.2;
      ctx.stroke();

      const itemId = ch.milestones[ch.milestones.length - 1];
      const item = CONTENT.getItem(itemId);
      drawItemIcon(ctx, item?.icon ?? 'spark', p.x, p.y, 17, isDone ? item?.color ?? color : color, isDone ? 1 : isCurrent ? 0.95 : 0.5);
      if (isDone) drawUiIcon(ctx, 'check', p.x + 18, p.y - 18, 12, COLOR.green);

      const label = ch.title;
      const tw = textWidth(ctx, label, 18, true);
      const pw = tw + 30;
      const ph = 30;
      const ly = p.y + 36;
      fillRoundRect(ctx, p.x - pw / 2, ly, pw, ph, 15, isDone ? 'rgba(8, 32, 30, 0.9)' : 'rgba(8, 18, 36, 0.9)');
      strokeRoundRect(ctx, p.x - pw / 2, ly, pw, ph, 15, hexWithAlpha(color, isCurrent ? 0.55 + 0.3 * pulse : 0.46), 1.6);
      drawText(ctx, label, p.x, ly + ph / 2 + 1, 18, isDone ? COLOR.green : isCurrent ? COLOR.text : COLOR.textDim, 'center', true);

      if (isCurrent) {
        drawText(ctx, '正在探索', p.x, ly + ph + 20, 15, hexWithAlpha(COLOR.cyan, 0.72 + 0.28 * pulse), 'center', true);
      }
    });
  }

  private drawHud(ctx: CanvasRenderingContext2D, vol: VolumeDef): void {
    const g = this.g;
    const done = g.state.volumeProgress[vol.id]?.chaptersCompleted ?? [];
    const doneCount = vol.chapters.filter((c) => done.includes(c.id)).length;

    const grad = ctx.createLinearGradient(0, 0, 0, 112);
    grad.addColorStop(0, 'rgba(3, 6, 14, 0.95)');
    grad.addColorStop(0.65, 'rgba(3, 6, 14, 0.6)');
    grad.addColorStop(1, 'rgba(3, 6, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 112);

    drawText(ctx, vol.title, 16, 26, 15.5, COLOR.text, 'left', true);
    drawText(ctx, `${vol.map.title} · 章节 ${doneCount}/${vol.chapters.length}`, 16, 47, 11, COLOR.textDim, 'left');

    fillRoundRect(ctx, SWITCH_RECT.x, SWITCH_RECT.y, SWITCH_RECT.w, SWITCH_RECT.h, 17, 'rgba(10, 22, 44, 0.92)');
    strokeRoundRect(ctx, SWITCH_RECT.x, SWITCH_RECT.y, SWITCH_RECT.w, SWITCH_RECT.h, 17, hexWithAlpha(COLOR.cyan, 0.48), 1.2);
    drawUiIcon(ctx, 'volume', SWITCH_RECT.x + 19, SWITCH_RECT.y + 17, 9, COLOR.cyan);
    drawText(ctx, '切换卷', SWITCH_RECT.x + 33, SWITCH_RECT.y + 18, 11.5, COLOR.text, 'left', true);

    if (!this.dragged) {
      drawText(ctx, '拖动查看地图', W - 16, H - 30, 10.5, COLOR.textFaint, 'right');
    }
  }

  private drawPrelude(ctx: CanvasRenderingContext2D, time: number): void {
    const pulse = 0.5 + 0.5 * Math.sin(time / 520);
    const cx = W / 2;
    const cy = H / 2 - 40;

    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 430);
    bg.addColorStop(0, 'rgba(16, 38, 72, 0.55)');
    bg.addColorStop(1, 'rgba(3, 5, 12, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    glowCircle(ctx, cx, cy, 150 + pulse * 38, '#7fd0ff', 0.14 + 0.06 * pulse);
    glowCircle(ctx, cx, cy, 48 + pulse * 10, '#ffe6a6', 0.5 + 0.16 * pulse);
    glowDot(ctx, cx, cy, 3.2 + pulse * 1.4, '#fff7dc', 12);

    drawText(ctx, this.g.volume.act, cx, H / 2 + 58, 13, hexWithAlpha(COLOR.cyan, 0.88), 'center', true);
    drawText(ctx, '黑暗之中，一点微光正在呼吸…', cx, H / 2 + 86, 12, COLOR.textDim, 'center');

    drawText(ctx, '点击左下角 · 进入合成', cx, H - 126, 16, hexWithAlpha(COLOR.gold, 0.66 + 0.34 * pulse), 'center', true);
    drawText(ctx, '让星尘凝成第一块碎石子', cx, H - 100, 11.5, COLOR.textDim, 'center');

    // 指向左下角导航的呼吸箭头
    const ax = LAYOUT.dockX;
    const ay = LAYOUT.dockY - LAYOUT.dockR - 18;
    ctx.save();
    ctx.globalAlpha = 0.45 + 0.5 * pulse;
    ctx.strokeStyle = COLOR.gold;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ax - 7, ay - 7);
    ctx.lineTo(ax, ay + 1);
    ctx.lineTo(ax + 7, ay - 7);
    ctx.stroke();
    ctx.restore();
  }
}
