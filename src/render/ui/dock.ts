import type { Game } from '../../app/Game';
import { COLOR, LAYOUT, dist } from '../../app/theme';
import { drawText, fillRoundRect, glowCircle, hexWithAlpha, strokeRoundRect } from '../primitives';
import { drawUiIcon } from './icons';

type DockKind = 'background' | 'merge' | 'cards';

interface DockItem {
  kind: DockKind;
  label: string;
  icon: string;
  color: string;
}

const SUB_R = 21;
const SUB_STRIDE = 64;

function itemsFor(g: Game): DockItem[] {
  const items: DockItem[] = [
    { kind: 'background', label: '背景', icon: 'background', color: COLOR.cyan },
    { kind: 'merge', label: '合成', icon: 'merge', color: COLOR.energy },
  ];
  if (g.state.cardsUnlocked) {
    items.push({ kind: 'cards', label: '卡片', icon: 'cards', color: COLOR.gold });
  }
  return items;
}

function subPos(i: number): { x: number; y: number } {
  return { x: LAYOUT.dockX, y: LAYOUT.dockY - SUB_STRIDE * (i + 1) };
}

/** 左下角悬浮导航：主按钮 + 展开的背景/合成/卡片入口。 */
export function drawDock(g: Game, now: number): void {
  const ctx = g.surface.ctx;
  const pulse = 0.5 + 0.5 * Math.sin(now / 280);
  const items = itemsFor(g);
  const bx = LAYOUT.dockX;
  const by = LAYOUT.dockY;
  const r = LAYOUT.dockR;

  if (g.dockOpen) {
    const top = by - SUB_STRIDE * items.length - 34;
    const h = by + 36 - top;
    fillRoundRect(ctx, 8, top, 108, h, 30, 'rgba(6, 14, 30, 0.86)');
    strokeRoundRect(ctx, 8, top, 108, h, 30, hexWithAlpha(COLOR.cyan, 0.28), 1);

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const p = subPos(i);
      const active = g.scene.name === it.kind;
      const col = active ? it.color : COLOR.textDim;
      glowCircle(ctx, p.x, p.y, SUB_R + 12, col, active ? 0.38 : 0.16);
      fillRoundRect(ctx, p.x - SUB_R, p.y - SUB_R, SUB_R * 2, SUB_R * 2, SUB_R, active ? 'rgba(24, 58, 96, 0.96)' : 'rgba(12, 24, 46, 0.96)');
      ctx.beginPath();
      ctx.arc(p.x, p.y, SUB_R, 0, Math.PI * 2);
      ctx.strokeStyle = active ? it.color : 'rgba(120, 160, 210, 0.35)';
      ctx.lineWidth = active ? 2 : 1;
      ctx.stroke();
      drawUiIcon(ctx, it.icon, p.x, p.y, 11, col);

      fillRoundRect(ctx, p.x + 28, p.y - 12, 60, 24, 12, active ? hexWithAlpha(it.color, 0.22) : 'rgba(8, 18, 36, 0.9)');
      strokeRoundRect(ctx, p.x + 28, p.y - 12, 60, 24, 12, active ? hexWithAlpha(it.color, 0.6) : 'rgba(100, 140, 190, 0.25)', 1);
      drawText(ctx, it.label, p.x + 58, p.y + 1, 11.5, active ? COLOR.text : COLOR.textDim, 'center', active);
    }
  }

  // 主按钮
  const tutHint = !!g.core.volume.tutorial?.enabled && g.state.tutorial.step === 0;
  if (tutHint && !g.dockOpen) {
    const ringR = r + 7 + pulse * 5;
    ctx.beginPath();
    ctx.arc(bx, by, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = hexWithAlpha(COLOR.gold, 0.45 + 0.4 * pulse);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  glowCircle(ctx, bx, by, r + 24 + pulse * 5, COLOR.cyan, g.dockOpen ? 0.34 : 0.22);
  const grad = ctx.createLinearGradient(bx, by - r, bx, by + r);
  grad.addColorStop(0, g.dockOpen ? '#2a6ea8' : '#1c4a76');
  grad.addColorStop(1, '#0a1e36');
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = g.dockOpen ? COLOR.cyan : hexWithAlpha(COLOR.cyan, 0.62);
  ctx.lineWidth = g.dockOpen ? 2 : 1.4;
  ctx.stroke();

  ctx.strokeStyle = '#dff4ff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.4;
  if (g.dockOpen) {
    ctx.beginPath();
    ctx.moveTo(bx - 6, by - 6);
    ctx.lineTo(bx + 6, by + 6);
    ctx.moveTo(bx + 6, by - 6);
    ctx.lineTo(bx - 6, by + 6);
    ctx.stroke();
  } else {
    for (let i = -1; i <= 1; i++) {
      const half = i === 0 ? 6 : 8;
      ctx.beginPath();
      ctx.moveTo(bx - half, by + i * 5.5);
      ctx.lineTo(bx + half, by + i * 5.5);
      ctx.stroke();
    }
  }
}

/** 导航点击命中：返回 true 表示本次输入已被导航消费。 */
export function dockTap(g: Game, kind: string, x: number, y: number): boolean {
  if (kind !== 'down') return false;
  const items = itemsFor(g);

  if (dist(x, y, LAYOUT.dockX, LAYOUT.dockY) <= LAYOUT.dockR + 8) {
    g.dockOpen = !g.dockOpen;
    g.markDirty();
    return true;
  }

  if (g.dockOpen) {
    for (let i = 0; i < items.length; i++) {
      const p = subPos(i);
      if (dist(x, y, p.x, p.y) <= SUB_R + 6) {
        g.navigate(items[i].kind);
        return true;
      }
    }
    // 点击空白处收起
    g.dockOpen = false;
    g.markDirty();
    return true;
  }
  return false;
}
