import type { Game } from '../../app/Game';
import type { Scene } from './Scene';
import type { CardDef, SceneName } from '../../core/types';
import { COLOR, W, pointInRect } from '../../app/theme';
import {
  drawText,
  fillRoundRect,
  glowCircle,
  hexWithAlpha,
  strokeRoundRect,
  textWidth,
  drawWrappedText,
} from '../primitives';
import { drawItemIcon } from '../sprites/items';
import { drawUiIcon } from '../ui/icons';
import { BALANCE } from '../../content/balance';
import { CONTENT } from '../../content/registry';
import { canSynthRedundant } from '../../core';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MARGIN_X = 18;
const GAP_X = 12;
const GAP_Y = 14;
const CARD_W = 171;
const START_Y = 92;
const SWITCH_RECT: Rect = { x: W - 104, y: 14, w: 90, h: 34 };
const SYNTH_W = 66;
const SYNTH_H = 22;

function deckLayout(count: number): { cards: Rect[]; cardH: number; bottom: number } {
  const rows = Math.max(1, Math.ceil(count / 2));
  const cardH = rows <= 2 ? 226 : 180;
  const cards: Rect[] = [];
  for (let i = 0; i < count; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    cards.push({
      x: MARGIN_X + col * (CARD_W + GAP_X),
      y: START_Y + row * (cardH + GAP_Y),
      w: CARD_W,
      h: cardH,
    });
  }
  return { cards, cardH, bottom: START_Y + rows * cardH + (rows - 1) * GAP_Y };
}

function synthRectFor(r: Rect): Rect {
  return { x: r.x + r.w - 8 - SYNTH_W, y: r.y + r.h - 29, w: SYNTH_W, h: SYNTH_H };
}

/** 卡片界面：按卷展示卡片图鉴、碎片收集进度与冗余碎片合成入口。 */
export class CardsScene implements Scene {
  readonly name: SceneName = 'cards';
  private g: Game;
  private lastVolId = '';

  constructor(g: Game) {
    this.g = g;
  }

  enter(): void {
    this.lastVolId = this.g.volume.id;
  }

  exit(): void {}

  update(_now: number, _dt: number): void {
    if (this.lastVolId !== this.g.volume.id) {
      this.lastVolId = this.g.volume.id;
      this.g.markDirty();
    }
  }

  needsAnimation(): boolean {
    return true;
  }

  pointerDown(x: number, y: number): void {
    const g = this.g;
    if (pointInRect(x, y, SWITCH_RECT)) {
      g.openModal({ type: 'volume' });
      return;
    }
    const cards = CONTENT.cardsForVolume(g.volume.id);
    const { cards: rects } = deckLayout(cards.length);
    for (let i = 0; i < cards.length; i++) {
      const r = rects[i];
      if (!pointInRect(x, y, r)) continue;
      const card = cards[i];
      const progress = g.state.cards[card.id];
      if (progress?.unlocked && !progress.complete && canSynthRedundant(progress, BALANCE)) {
        const sr = synthRectFor(r);
        if (pointInRect(x, y, sr)) {
          g.synthRedundant(card.id);
          return;
        }
      }
      g.openModal({ type: 'card', cardId: card.id });
      return;
    }
  }

  pointerMove(): void {}
  pointerUp(): void {}
  pointerCancel(): void {}

  draw(g: Game): void {
    const ctx = g.surface.ctx;
    const vol = g.volume;
    const time = g.now();
    const cards = CONTENT.cardsForVolume(vol.id);
    const { cards: rects, bottom } = deckLayout(cards.length);

    const unlockedCount = cards.filter((c) => g.state.cards[c.id]?.unlocked).length;

    // 顶部标题区
    const grad = ctx.createLinearGradient(0, 0, 0, 92);
    grad.addColorStop(0, 'rgba(6, 12, 26, 0.96)');
    grad.addColorStop(1, 'rgba(6, 12, 26, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 92);

    drawText(ctx, '卡片图鉴', MARGIN_X, 25, 16, COLOR.cyan, 'left', true);
    drawText(ctx, `${vol.title} · 已解锁 ${unlockedCount}/${cards.length}`, MARGIN_X, 45, 11, COLOR.textDim, 'left');

    fillRoundRect(ctx, SWITCH_RECT.x, SWITCH_RECT.y, SWITCH_RECT.w, SWITCH_RECT.h, 17, 'rgba(10, 22, 44, 0.92)');
    strokeRoundRect(ctx, SWITCH_RECT.x, SWITCH_RECT.y, SWITCH_RECT.w, SWITCH_RECT.h, 17, hexWithAlpha(COLOR.cyan, 0.48), 1.2);
    drawUiIcon(ctx, 'volume', SWITCH_RECT.x + 19, SWITCH_RECT.y + 17, 9, COLOR.cyan);
    drawText(ctx, '切换卷', SWITCH_RECT.x + 33, SWITCH_RECT.y + 18, 11.5, COLOR.text, 'left', true);

    cards.forEach((card, i) => this.drawCard(g, card, rects[i], time));

    drawText(ctx, '点击卡片查看碎片详情', W / 2, bottom + 26, 10.5, COLOR.textFaint, 'center');
    drawText(ctx, `冗余碎片可在详情页补全缺失碎片（每片消耗 ${BALANCE.cardSynthRedundantCost} 冗余）`, W / 2, bottom + 44, 9.8, COLOR.textFaint, 'center');
  }

  private drawCard(g: Game, card: CardDef, r: Rect, time: number): void {
    const ctx = g.surface.ctx;
    const progress = g.state.cards[card.id];
    const unlocked = !!progress?.unlocked;
    const complete = !!progress?.complete;
    const compact = r.h < 200;
    const cx = r.x + r.w / 2;
    const shimmer = 0.5 + 0.5 * Math.sin(time / 700 + r.x * 0.02);

    // 卡片底
    const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    if (unlocked) {
      grad.addColorStop(0, complete ? 'rgba(18, 48, 52, 0.96)' : 'rgba(18, 36, 68, 0.96)');
      grad.addColorStop(1, 'rgba(8, 18, 38, 0.96)');
    } else {
      grad.addColorStop(0, 'rgba(14, 24, 44, 0.94)');
      grad.addColorStop(1, 'rgba(7, 14, 28, 0.94)');
    }
    fillRoundRect(ctx, r.x, r.y, r.w, r.h, 16, grad);
    strokeRoundRect(
      ctx,
      r.x,
      r.y,
      r.w,
      r.h,
      16,
      complete
        ? hexWithAlpha(COLOR.green, 0.65 + 0.2 * shimmer)
        : unlocked
          ? hexWithAlpha(card.color, 0.42 + 0.22 * shimmer)
          : 'rgba(90, 120, 170, 0.22)',
      unlocked ? 1.6 : 1.2,
    );

    // 顶部图标
    const iconCy = r.y + (compact ? 48 : 64);
    const iconR = compact ? 24 : 31;
    if (unlocked) {
      glowCircle(ctx, cx, iconCy, iconR + 22 + shimmer * 5, card.color, 0.24 + 0.08 * shimmer);
      drawItemIcon(ctx, card.icon, cx, iconCy, iconR, card.color, 1);
      if (complete) {
        ctx.beginPath();
        ctx.arc(r.x + 18, r.y + 18, 9, 0, Math.PI * 2);
        ctx.fillStyle = hexWithAlpha(COLOR.green, 0.26);
        ctx.fill();
        ctx.strokeStyle = hexWithAlpha(COLOR.green, 0.85);
        ctx.lineWidth = 1.4;
        ctx.stroke();
        drawUiIcon(ctx, 'check', r.x + 18, r.y + 18, 6, COLOR.green);
      }
      // 右上角冗余数量
      const red = progress?.redundant ?? 0;
      const label = `×${red}`;
      const tw = textWidth(ctx, label, 10, true);
      const pw = tw + 24;
      const bx = r.x + r.w - 8 - pw;
      fillRoundRect(ctx, bx, r.y + 12, pw, 18, 9, 'rgba(44, 34, 12, 0.85)');
      strokeRoundRect(ctx, bx, r.y + 12, pw, 18, 9, hexWithAlpha(COLOR.gold, 0.45), 1);
      drawUiIcon(ctx, 'cards', bx + 10, r.y + 21, 5.5, COLOR.gold);
      drawText(ctx, label, bx + pw - 7, r.y + 22, 10, COLOR.gold, 'right', true);

      // 标题与副标题
      const titleY = r.y + (compact ? 88 : 114);
      drawText(ctx, card.title, cx, titleY, compact ? 13.5 : 14.5, COLOR.text, 'center', true);
      drawText(ctx, card.subtitle, cx, titleY + (compact ? 17 : 19), 10.2, COLOR.textDim, 'center');

      // 碎片槽
      const slotCy = r.y + (compact ? 130 : 164);
      const slotR = compact ? 11 : 12;
      for (let s = 0; s < 3; s++) {
        const shard = card.shards[s];
        const sx = cx + (s - 1) * 30;
        const has = !!shard && !!progress?.collected.includes(s);
        ctx.beginPath();
        ctx.arc(sx, slotCy, slotR, 0, Math.PI * 2);
        ctx.fillStyle = has ? hexWithAlpha(card.color, 0.24) : 'rgba(12, 24, 46, 0.9)';
        ctx.fill();
        ctx.strokeStyle = has ? hexWithAlpha(card.color, 0.75) : 'rgba(100, 135, 185, 0.32)';
        ctx.lineWidth = has ? 1.5 : 1;
        ctx.stroke();
        if (has && shard) {
          drawItemIcon(ctx, shard.icon, sx, slotCy, compact ? 8.5 : 9.5, card.color, 1);
        } else {
          glowCircle(ctx, sx, slotCy, 4, COLOR.textFaint, 0.5);
        }
      }

      // 底部行：碎片进度 + 冗余合成入口
      const footY = r.y + r.h - 18;
      drawText(ctx, `碎片 ${progress?.collected.length ?? 0}/3`, r.x + 12, footY + 1, 10.2, COLOR.textDim, 'left');
      if (complete) {
        drawText(ctx, '已集齐', r.x + r.w - 12, footY + 1, 10.5, COLOR.green, 'right', true);
      } else if (canSynthRedundant(progress, BALANCE)) {
        const sr = synthRectFor(r);
        const sp = 0.5 + 0.5 * Math.sin(time / 300);
        fillRoundRect(ctx, sr.x, sr.y, sr.w, sr.h, 11, hexWithAlpha(COLOR.gold, 0.16 + 0.1 * sp));
        strokeRoundRect(ctx, sr.x, sr.y, sr.w, sr.h, 11, hexWithAlpha(COLOR.gold, 0.55 + 0.3 * sp), 1.2);
        drawText(ctx, '冗余合成', sr.x + sr.w / 2, sr.y + sr.h / 2 + 1, 10.2, COLOR.gold, 'center', true);
      }
    } else {
      glowCircle(ctx, cx, iconCy, iconR + 16, '#16294a', 0.3);
      drawItemIcon(ctx, card.icon, cx, iconCy, iconR, COLOR.textFaint, 0.2);
      drawUiIcon(ctx, 'lock', cx, iconCy, compact ? 12 : 15, '#8ea4c4');

      const titleY = r.y + (compact ? 92 : 118);
      drawText(ctx, '未发现', cx, titleY, compact ? 13.5 : 14.5, COLOR.textDim, 'center', true);
      const condition =
        card.unlock.type === 'item'
          ? `合成「${CONTENT.getItem(card.unlock.itemId)?.name ?? '目标物品'}」解锁`
          : '进入本卷后解锁';
      drawWrappedText(ctx, condition, cx, titleY + (compact ? 22 : 24), r.w - 18, 9.8, COLOR.textFaint, 13, 'center', false, 2);
      drawText(ctx, `碎片 0/3`, r.x + 12, r.y + r.h - 17, 10.2, COLOR.textFaint, 'left');
    }
  }
}
