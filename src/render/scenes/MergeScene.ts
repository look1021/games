import type { Game } from '../../app/Game';
import type { Scene } from './Scene';
import type { BoardState, Cell, SceneName, TaskDef } from '../../core/types';
import { COLOR, LAYOUT, W, H, dist, gridCellCenter, gridCellRect, pointInRect } from '../../app/theme';
import {
  drawText,
  drawWrappedText,
  fillRoundRect,
  glowCircle,
  glowDot,
  hexWithAlpha,
  strokeRoundRect,
  textWidth,
} from '../primitives';
import { drawItemIcon } from '../sprites/items';
import { drawWorldTree } from '../sprites/tree';
import { drawUiIcon } from '../ui/icons';
import { BALANCE } from '../../content/balance';
import { CONTENT } from '../../content/registry';
import { maxEnergy, spawnCount, treeStageInfo } from '../../core';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const TREE_HIT_R = 42;
const TOP_PILLS = {
  level: { x: 8, y: 8, w: 66, h: 36 },
  energy: { x: 78, y: 8, w: 104, h: 36 },
  gold: { x: 186, y: 8, w: 62, h: 36 },
  gem: { x: 252, y: 8, w: 68, h: 36 },
} as const;
const CART = { x: 355, y: 26, r: 20 };
const RESET_BTN: Rect = { x: W - 122, y: H - 64, w: 106, h: 36 };
const GUIDE_BUBBLE: Rect = { x: 12, y: 194, w: 212, h: 84 };
const GUIDE_TEXT: Record<number, { title: string; text: string }> = {
  1: { title: '引导 1/4 · 唤醒母体', text: '点击左上角的世界树，唤醒沉睡的闪电母体。' },
  2: { title: '引导 2/4 · 生成子部件', text: '点击棋盘上发光的闪电母体，生成碎石子。' },
  3: { title: '引导 3/4 · 初次合成', text: '拖动刚生成的碎石子，放到冰冻的碎石子上解冻并合成。' },
  4: { title: '引导 4/4 · 自由合成', text: '两个相同图案拖到一起，合成更高一级，一路合成到地球！' },
};

/** 合成界面：顶栏经济、世界树、任务栏、7×9 合成棋盘与引导高亮。 */
export class MergeScene implements Scene {
  readonly name: SceneName = 'merge';
  private g: Game;
  private selected: number | null = null;
  private dragFrom: number | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragX = 0;
  private dragY = 0;
  private dragMoved = false;
  private lastVolId = '';

  constructor(g: Game) {
    this.g = g;
  }

  enter(): void {
    this.clearInteraction();
    this.lastVolId = this.g.volume.id;
    this.g.processEvents(this.g.core.enterMergeScene());
  }

  exit(): void {
    this.clearInteraction();
  }

  update(_now: number, _dt: number): void {
    if (this.lastVolId !== this.g.volume.id) {
      this.clearInteraction();
      this.lastVolId = this.g.volume.id;
      this.g.markDirty();
    }
  }

  needsAnimation(): boolean {
    return true;
  }

  private clearInteraction(): void {
    this.selected = null;
    this.dragFrom = null;
    this.dragMoved = false;
  }

  private cellIndexAt(x: number, y: number): number {
    const bottom = LAYOUT.gridY + LAYOUT.gridRows * LAYOUT.stride - LAYOUT.gap;
    if (x < LAYOUT.gridX || x > LAYOUT.gridX + LAYOUT.gridW || y < LAYOUT.gridY || y > bottom) return -1;
    const col = Math.floor((x - LAYOUT.gridX) / LAYOUT.stride);
    const row = Math.floor((y - LAYOUT.gridY) / LAYOUT.stride);
    if (col < 0 || col >= LAYOUT.gridCols || row < 0 || row >= LAYOUT.gridRows) return -1;
    const idx = row * LAYOUT.gridCols + col;
    return pointInRect(x, y, gridCellRect(idx)) ? idx : -1;
  }

  private guideStep(): number {
    const vol = this.g.volume;
    const step = this.g.state.tutorial.step;
    if (!vol.tutorial?.enabled) return 5;
    if (this.g.state.volumeCompleted[vol.id] || step >= 5) return 5;
    return step;
  }

  pointerDown(x: number, y: number): void {
    const g = this.g;
    if (pointInRect(x, y, TOP_PILLS.level)) {
      g.openModal({ type: 'upgrade' });
      return;
    }
    if (pointInRect(x, y, TOP_PILLS.energy)) {
      g.openModal({ type: 'energy' });
      return;
    }
    if (pointInRect(x, y, TOP_PILLS.gold)) {
      g.openModal({ type: 'upgrade' });
      return;
    }
    if (pointInRect(x, y, TOP_PILLS.gem) || dist(x, y, CART.x, CART.y) <= CART.r + 6) {
      g.openModal({ type: 'shop' });
      return;
    }
    if (pointInRect(x, y, RESET_BTN)) {
      g.openModal({ type: 'resetConfirm' });
      return;
    }
    if (dist(x, y, LAYOUT.treeX, LAYOUT.treeY) <= TREE_HIT_R) {
      g.processEvents(g.core.clickTree());
      return;
    }

    const idx = this.cellIndexAt(x, y);
    if (idx < 0) {
      this.selected = null;
      return;
    }
    const cell = g.core.board.cells[idx];
    if (cell.kind === 'mother') {
      this.clearInteraction();
      g.spawnFromMother(idx);
      return;
    }
    if (cell.kind === 'item') {
      if (this.selected != null && this.selected !== idx) {
        const from = this.selected;
        this.clearInteraction();
        g.attemptMerge(from, idx);
        return;
      }
      this.selected = idx;
      this.dragFrom = idx;
      this.dragStartX = x;
      this.dragStartY = y;
      this.dragX = x;
      this.dragY = y;
      this.dragMoved = false;
      return;
    }
    if (cell.kind === 'empty') {
      if (this.selected != null) {
        this.selected = null;
        g.toast('请拖到相同图案的物品上', COLOR.textDim);
      }
      return;
    }
    // frozenItem
    if (this.selected != null) {
      const from = this.selected;
      this.clearInteraction();
      g.attemptMerge(from, idx);
    } else {
      g.toast('冰冻物品需要相同物品才能合成解冻', COLOR.textDim);
    }
  }

  pointerMove(x: number, y: number): void {
    if (this.dragFrom == null) return;
    this.dragX = x;
    this.dragY = y;
    if (Math.hypot(x - this.dragStartX, y - this.dragStartY) > 12) this.dragMoved = true;
  }

  pointerUp(x: number, y: number): void {
    if (this.dragFrom == null) return;
    const from = this.dragFrom;
    const moved = this.dragMoved;
    const target = moved ? this.cellIndexAt(x, y) : -1;
    this.dragFrom = null;
    this.dragMoved = false;
    if (!moved) return;
    this.selected = null;
    if (target >= 0 && target !== from) this.g.attemptMerge(from, target);
  }

  pointerCancel(): void {
    this.clearInteraction();
  }

  draw(g: Game): void {
    const ctx = g.surface.ctx;
    const time = g.now();
    this.drawBoard(g, time);
    this.drawTree(g, time);
    this.drawTasks(g, time);
    this.drawTopBar(g);
    this.drawGuide(g);
    this.drawReset(g);
    this.drawDragGhost(g);
  }
  private drawBoard(g: Game, time: number): void {
    const ctx = g.surface.ctx;
    const board = g.core.board;
    const step = this.guideStep();
    const pulse = 0.5 + 0.5 * Math.sin(time / 360);
    const gridH = LAYOUT.gridRows * LAYOUT.stride - LAYOUT.gap;

    fillRoundRect(ctx, LAYOUT.gridX - 7, LAYOUT.gridY - 7, LAYOUT.gridW + 14, gridH + 14, 18, 'rgba(6, 14, 30, 0.72)');
    strokeRoundRect(ctx, LAYOUT.gridX - 7, LAYOUT.gridY - 7, LAYOUT.gridW + 14, gridH + 14, 18, hexWithAlpha(COLOR.cyan, 0.16), 1);

    const dragCell = this.dragFrom != null ? board.cells[this.dragFrom] : null;
    const dragItemId = dragCell && dragCell.kind === 'item' ? dragCell.itemId : null;
    const hoverIdx = this.dragFrom != null && this.dragMoved ? this.cellIndexAt(this.dragX, this.dragY) : -1;

    const guideSource = new Set<number>();
    const guideTarget = new Set<number>();
    if (step === 3 || step === 4) {
      for (let i = 0; i < board.cells.length; i++) {
        const c = board.cells[i];
        if (c.kind !== 'item') continue;
        let partner = false;
        let frozenPartner = false;
        for (let j = 0; j < board.cells.length; j++) {
          if (j === i) continue;
          const o = board.cells[j];
          if (o.kind === 'item' && o.itemId === c.itemId) partner = true;
          if (o.kind === 'frozenItem' && o.itemId === c.itemId) {
            partner = true;
            frozenPartner = true;
          }
        }
        if (partner) guideSource.add(i);
        if (frozenPartner) {
          for (let j = 0; j < board.cells.length; j++) {
            const o = board.cells[j];
            if (o.kind === 'frozenItem' && o.itemId === c.itemId) guideTarget.add(j);
          }
        }
      }
    }

    for (let i = 0; i < board.cells.length; i++) {
      const r = gridCellRect(i);
      const c = board.cells[i];
      fillRoundRect(ctx, r.x, r.y, r.w, r.h, 10, 'rgba(13, 26, 52, 0.78)');
      strokeRoundRect(ctx, r.x, r.y, r.w, r.h, 10, 'rgba(86, 132, 196, 0.16)', 1);

      if (c.kind === 'empty') continue;
      const ctr = gridCellCenter(i);

      if (c.kind === 'item') {
        const item = CONTENT.getItem(c.itemId);
        if (!item) continue;
        const draggingThis = this.dragFrom === i && this.dragMoved;
        const isSel = this.selected === i && !draggingThis;
        glowCircle(ctx, ctr.x, ctr.y, 30, item.color, draggingThis ? 0.12 : isSel ? 0.4 : 0.22);
        drawItemIcon(ctx, item.icon, ctr.x, ctr.y, 19, item.color, draggingThis ? 0.28 : 1);
        if (isSel) {
          strokeRoundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 10, hexWithAlpha(COLOR.cyan, 0.95), 2.2);
        } else if (step === 3 && guideSource.has(i)) {
          strokeRoundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 10, hexWithAlpha(COLOR.gold, 0.5 + 0.42 * pulse), 2.2);
        } else if (dragItemId === c.itemId && this.dragFrom !== i) {
          strokeRoundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 10, hexWithAlpha(COLOR.green, 0.55 + 0.35 * pulse), 2);
        } else if (step === 4 && guideSource.has(i)) {
          strokeRoundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 10, hexWithAlpha(COLOR.cyan, 0.45 + 0.35 * pulse), 2);
        }
        continue;
      }

      if (c.kind === 'frozenItem') {
        const item = CONTENT.getItem(c.itemId);
        if (item) {
          glowCircle(ctx, ctr.x, ctr.y, 26, '#9fe0ff', 0.14);
          drawItemIcon(ctx, item.icon, ctr.x, ctr.y, 19, item.color, 0.4);
        }
        this.drawIce(ctx, r);
        const valid = (dragItemId != null && dragItemId === c.itemId) || guideTarget.has(i);
        if (valid) {
          strokeRoundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 10, hexWithAlpha(COLOR.green, 0.48 + 0.4 * pulse), 2.2);
        }
        continue;
      }

      // mother
      const mother = g.volume.mother;
      if (c.frozen) {
        glowCircle(ctx, ctr.x, ctr.y, 28, COLOR.textFaint, 0.18);
        drawItemIcon(ctx, mother.icon, ctr.x, ctr.y, 20, mother.color, 0.35);
        this.drawIce(ctx, r);
        continue;
      }
      const enough = g.state.energy >= mother.spawnCost;
      const guideOn = step === 2;
      glowCircle(ctx, ctr.x, ctr.y, guideOn ? 36 + pulse * 6 : 28, mother.color, guideOn ? 0.42 + 0.16 * pulse : 0.28);
      drawItemIcon(ctx, mother.icon, ctr.x, ctr.y - 2, 20, mother.color, enough ? 1 : 0.55);
      drawUiIcon(ctx, 'energy', r.x + 12, r.y + r.h - 10, 5, enough ? COLOR.energy : COLOR.red);
      drawText(ctx, `${mother.spawnCost}`, r.x + 19, r.y + r.h - 9, 9.5, enough ? COLOR.energy : COLOR.red, 'left', true);
      if (guideOn) {
        strokeRoundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 10, hexWithAlpha(COLOR.gold, 0.55 + 0.4 * pulse), 2.2);
      }
    }

    if (hoverIdx >= 0 && hoverIdx !== this.dragFrom) {
      const hr = gridCellRect(hoverIdx);
      const hc = board.cells[hoverIdx];
      let ok = false;
      if (dragItemId && (hc.kind === 'item' || hc.kind === 'frozenItem')) ok = hc.itemId === dragItemId;
      if (ok) {
        strokeRoundRect(ctx, hr.x - 1, hr.y - 1, hr.w + 2, hr.h + 2, 11, hexWithAlpha(COLOR.green, 0.92), 2.6);
      } else if (hc.kind === 'empty') {
        strokeRoundRect(ctx, hr.x - 1, hr.y - 1, hr.w + 2, hr.h + 2, 11, hexWithAlpha(COLOR.red, 0.35), 1.6);
      }
    }
  }

  private drawIce(ctx: CanvasRenderingContext2D, r: Rect): void {
    const grad = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    grad.addColorStop(0, 'rgba(175, 234, 255, 0.36)');
    grad.addColorStop(0.5, 'rgba(108, 188, 255, 0.16)');
    grad.addColorStop(1, 'rgba(206, 246, 255, 0.32)');
    fillRoundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 9, grad);
    strokeRoundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 9, 'rgba(176, 232, 255, 0.58)', 1.2);
    ctx.save();
    ctx.strokeStyle = 'rgba(234, 250, 255, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r.x + 8, r.y + 15);
    ctx.lineTo(r.x + 15, r.y + 8);
    ctx.moveTo(r.x + 29, r.y + 37);
    ctx.lineTo(r.x + 37, r.y + 29);
    ctx.stroke();
    ctx.restore();
    drawUiIcon(ctx, 'lock', r.x + r.w - 12, r.y + r.h - 12, 6.2, '#d8f2ff');
  }

  private drawDragGhost(g: Game): void {
    if (this.dragFrom == null || !this.dragMoved) return;
    const cell = g.core.board.cells[this.dragFrom];
    if (cell.kind !== 'item') return;
    const item = CONTENT.getItem(cell.itemId);
    if (!item) return;
    const ctx = g.surface.ctx;
    glowCircle(ctx, this.dragX, this.dragY, 46, item.color, 0.4);
    drawItemIcon(ctx, item.icon, this.dragX, this.dragY - 6, 24, item.color, 0.96);
  }
  private drawTree(g: Game, time: number): void {
    const ctx = g.surface.ctx;
    const stage = g.state.worldTreeStage;
    const step = this.guideStep();
    const pulse = 0.5 + 0.5 * Math.sin(time / 380);
    const cx = LAYOUT.treeX;
    const cy = LAYOUT.treeY;

    glowCircle(ctx, cx, cy + 22, 48, COLOR.green, 0.15);
    ctx.save();
    if (step !== 1) ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 38 + (step === 1 ? pulse * 3 : 0), 0, Math.PI * 2);
    ctx.strokeStyle = step === 1 ? hexWithAlpha(COLOR.gold, 0.48 + 0.42 * pulse) : hexWithAlpha(COLOR.cyan, 0.22);
    ctx.lineWidth = step === 1 ? 2.4 : 1;
    ctx.stroke();
    ctx.restore();
    if (step === 1) glowCircle(ctx, cx, cy, 52 + pulse * 8, COLOR.gold, 0.26 + 0.12 * pulse);

    drawWorldTree(ctx, stage, cx, cy, 60, time);

    const info = treeStageInfo(stage);
    const label = `世界树 · ${info.name}`;
    const tw = textWidth(ctx, label, 10, true);
    const pw = tw + 18;
    const px = Math.max(6, cx - pw / 2);
    fillRoundRect(ctx, px, 166, pw, 22, 11, 'rgba(8, 20, 38, 0.88)');
    strokeRoundRect(ctx, px, 166, pw, 22, 11, hexWithAlpha(step === 1 ? COLOR.gold : COLOR.green, step === 1 ? 0.55 : 0.3), 1);
    drawText(ctx, label, px + pw / 2, 178, 10, step === 1 ? COLOR.gold : COLOR.textDim, 'center', true);
  }

  private drawTasks(g: Game, time: number): void {
    const tasks = CONTENT.tasksForVolume(g.volume.id);
    let y = LAYOUT.railY;
    for (const task of tasks) {
      const multi = (task.nodes?.length ?? task.targets.length) > 1;
      const h = multi ? 104 : 70;
      this.drawTaskCard(g, task, { x: LAYOUT.railX, y, w: LAYOUT.railW, h }, time);
      y += h + 8;
    }
  }

  private drawTaskCard(g: Game, task: TaskDef, r: Rect, time: number): void {
    const ctx = g.surface.ctx;
    const done = !!g.state.tasks[task.id]?.completed;
    const synthesized = g.state.volumeProgress[g.volume.id]?.synthesized ?? [];
    const pulse = 0.5 + 0.5 * Math.sin(time / 520);
    const nodes = task.nodes ?? task.targets;

    fillRoundRect(ctx, r.x, r.y, r.w, r.h, 12, done ? 'rgba(10, 36, 34, 0.9)' : 'rgba(9, 20, 40, 0.88)');
    strokeRoundRect(
      ctx,
      r.x,
      r.y,
      r.w,
      r.h,
      12,
      done ? hexWithAlpha(COLOR.green, 0.55) : hexWithAlpha(COLOR.cyan, 0.24 + (nodes.length === 1 && !done ? 0.12 * pulse : 0)),
      done ? 1.4 : 1.1,
    );
    drawText(ctx, task.title, r.x + 10, r.y + 16, 11.5, done ? COLOR.green : COLOR.text, 'left', true);
    if (done) {
      ctx.beginPath();
      ctx.arc(r.x + r.w - 14, r.y + 15, 7, 0, Math.PI * 2);
      ctx.fillStyle = hexWithAlpha(COLOR.green, 0.22);
      ctx.fill();
      drawUiIcon(ctx, 'check', r.x + r.w - 14, r.y + 15, 5, COLOR.green);
    }

    if (nodes.length > 1) {
      const n = nodes.length;
      const gap = 32;
      const startX = r.x + r.w / 2 - ((n - 1) * gap) / 2;
      const cy = r.y + 49;
      for (let i = 0; i < n; i++) {
        const nx = startX + i * gap;
        const node = CONTENT.getItem(nodes[i]);
        const got = synthesized.includes(nodes[i]);
        const nc = node?.color ?? COLOR.green;
        if (i > 0) {
          ctx.strokeStyle = got ? hexWithAlpha(COLOR.green, 0.42) : 'rgba(96, 132, 188, 0.26)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(nx - gap + 13, cy);
          ctx.lineTo(nx - 13, cy);
          ctx.stroke();
        }
        glowCircle(ctx, nx, cy, 19, got ? nc : '#44608a', got ? 0.34 : 0.14);
        ctx.beginPath();
        ctx.arc(nx, cy, 12, 0, Math.PI * 2);
        ctx.fillStyle = got ? hexWithAlpha(nc, 0.24) : 'rgba(20, 36, 64, 0.9)';
        ctx.fill();
        ctx.strokeStyle = got ? hexWithAlpha(nc, 0.72) : 'rgba(96, 132, 188, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        drawItemIcon(ctx, node?.icon ?? 'spark', nx, cy, 8.5, node?.color ?? COLOR.textFaint, got ? 1 : 0.38);
      }
      this.drawReward(ctx, task, r.x + r.w / 2, r.y + 79, 'center', done);
      return;
    }

    const nodeId = nodes[0];
    const node = CONTENT.getItem(nodeId);
    const got = done || synthesized.includes(nodeId);
    const nc = node?.color ?? COLOR.cyan;
    const nx = r.x + 25;
    const cy = r.y + 42;
    glowCircle(ctx, nx, cy, 21, nc, got ? 0.34 : 0.16);
    ctx.beginPath();
    ctx.arc(nx, cy, 13, 0, Math.PI * 2);
    ctx.fillStyle = got ? hexWithAlpha(nc, 0.24) : 'rgba(20, 36, 64, 0.9)';
    ctx.fill();
    ctx.strokeStyle = got ? hexWithAlpha(nc, 0.72) : 'rgba(96, 132, 188, 0.35)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    drawItemIcon(ctx, node?.icon ?? 'spark', nx, cy, 9, node?.color ?? COLOR.textFaint, got ? 1 : 0.42);

    const gold = task.reward.gold ?? 0;
    const gems = task.reward.gems ?? 0;
    drawUiIcon(ctx, 'gold', r.x + 48, r.y + 34, 6, done ? COLOR.textDim : COLOR.gold);
    drawText(ctx, `${gold} 金币`, r.x + 58, r.y + 35, 10.5, done ? COLOR.textDim : COLOR.gold, 'left', true);
    if (gems > 0) {
      drawUiIcon(ctx, 'gem', r.x + 48, r.y + 53, 6, done ? COLOR.textDim : COLOR.gem);
      drawText(ctx, `${gems} 宝石`, r.x + 58, r.y + 54, 10.5, done ? COLOR.textDim : COLOR.gem, 'left', true);
    }
  }

  private drawReward(ctx: CanvasRenderingContext2D, task: TaskDef, cx: number, cy: number, align: CanvasTextAlign, done: boolean): void {
    const gold = task.reward.gold ?? 0;
    const gems = task.reward.gems ?? 0;
    const parts: string[] = [];
    if (gold > 0) parts.push(`+${gold} 金币`);
    if (gems > 0) parts.push(`+${gems} 宝石`);
    drawText(ctx, parts.join('  '), cx, cy, 10.2, done ? COLOR.textDim : COLOR.gold, align, true);
  }

  private drawTopBar(g: Game): void {
    const ctx = g.surface.ctx;
    const s = g.state;
    ctx.fillStyle = 'rgba(6, 12, 26, 0.94)';
    ctx.fillRect(0, 0, W, LAYOUT.topH);
    ctx.fillStyle = 'rgba(96, 150, 230, 0.22)';
    ctx.fillRect(0, LAYOUT.topH - 1, W, 1);

    const pill = (r: Rect, stroke: string, fill = 'rgba(13, 28, 52, 0.95)') => {
      fillRoundRect(ctx, r.x, r.y, r.w, r.h, r.h / 2, fill);
      strokeRoundRect(ctx, r.x, r.y, r.w, r.h, r.h / 2, stroke, 1);
    };

    pill(TOP_PILLS.level, hexWithAlpha(COLOR.cyan, 0.32));
    drawUiIcon(ctx, 'up', TOP_PILLS.level.x + 15, TOP_PILLS.level.y + 18, 6.5, COLOR.cyan);
    drawText(ctx, `Lv.${s.level}`, TOP_PILLS.level.x + 25, TOP_PILLS.level.y + 19, 11.5, COLOR.text, 'left', true);

    const max = maxEnergy(s.level, BALANCE);
    const frac = Math.max(0, Math.min(1, s.energy / max));
    pill(TOP_PILLS.energy, hexWithAlpha(frac >= 1 ? COLOR.green : COLOR.energy, 0.34));
    drawUiIcon(ctx, 'energy', TOP_PILLS.energy.x + 14, TOP_PILLS.energy.y + 17, 7, COLOR.energy);
    drawText(ctx, `${Math.floor(s.energy)}/${max}`, TOP_PILLS.energy.x + 25, TOP_PILLS.energy.y + 18, 11, COLOR.text, 'left', true);
    fillRoundRect(ctx, TOP_PILLS.energy.x + 10, TOP_PILLS.energy.y + TOP_PILLS.energy.h - 8, TOP_PILLS.energy.w - 20, 3, 1.5, 'rgba(96, 150, 230, 0.25)');
    if (frac > 0.02) {
      fillRoundRect(ctx, TOP_PILLS.energy.x + 10, TOP_PILLS.energy.y + TOP_PILLS.energy.h - 8, (TOP_PILLS.energy.w - 20) * frac, 3, 1.5, frac >= 1 ? COLOR.green : COLOR.energy);
    }

    pill(TOP_PILLS.gold, hexWithAlpha(COLOR.gold, 0.32));
    drawUiIcon(ctx, 'gold', TOP_PILLS.gold.x + 14, TOP_PILLS.gold.y + 18, 7, COLOR.gold);
    drawText(ctx, `${s.gold}`, TOP_PILLS.gold.x + 25, TOP_PILLS.gold.y + 19, 11, COLOR.gold, 'left', true);

    pill(TOP_PILLS.gem, hexWithAlpha(COLOR.gem, 0.32));
    drawUiIcon(ctx, 'gem', TOP_PILLS.gem.x + 14, TOP_PILLS.gem.y + 18, 7, COLOR.gem);
    drawText(ctx, `${s.gems}`, TOP_PILLS.gem.x + 25, TOP_PILLS.gem.y + 19, 11, COLOR.gem, 'left', true);

    glowCircle(ctx, CART.x, CART.y, 30, COLOR.gold, 0.2);
    const grad = ctx.createLinearGradient(CART.x, CART.y - CART.r, CART.x, CART.y + CART.r);
    grad.addColorStop(0, 'rgba(42, 66, 108, 0.96)');
    grad.addColorStop(1, 'rgba(14, 28, 54, 0.96)');
    ctx.beginPath();
    ctx.arc(CART.x, CART.y, CART.r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = hexWithAlpha(COLOR.gold, 0.45);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawUiIcon(ctx, 'cart', CART.x, CART.y, 10, COLOR.gold);
  }

  private drawGuide(g: Game): void {
    const step = this.guideStep();
    const info = GUIDE_TEXT[step];
    if (!info) return;
    const ctx = g.surface.ctx;
    const b = GUIDE_BUBBLE;
    const pulse = 0.5 + 0.5 * Math.sin(g.now() / 420);
    fillRoundRect(ctx, b.x, b.y, b.w, b.h, 14, 'rgba(8, 20, 42, 0.93)');
    strokeRoundRect(ctx, b.x, b.y, b.w, b.h, 14, hexWithAlpha(COLOR.cyan, 0.4 + 0.3 * pulse), 1.4);
    glowDot(ctx, b.x + 17, b.y + 19, 3, COLOR.gold, 8);
    drawText(ctx, info.title, b.x + 27, b.y + 19, 11.5, COLOR.cyan, 'left', true);
    drawWrappedText(ctx, info.text, b.x + 14, b.y + 34, b.w - 28, 11, COLOR.text, 16.5, 'left', false, 3);
  }

  private drawReset(g: Game): void {
    const ctx = g.surface.ctx;
    const r = RESET_BTN;
    fillRoundRect(ctx, r.x, r.y, r.w, r.h, 18, 'rgba(10, 22, 44, 0.9)');
    strokeRoundRect(ctx, r.x, r.y, r.w, r.h, 18, 'rgba(110, 150, 205, 0.3)', 1);
    drawUiIcon(ctx, 'reset', r.x + 19, r.y + 18, 7, COLOR.textDim);
    drawText(ctx, '重置棋盘', r.x + 33, r.y + 19, 11.5, COLOR.textDim, 'left', true);
  }


}
