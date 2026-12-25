import { RARITIES, SCHOOLS } from '../../core';
import { COLORS, LOGICAL_WIDTH, rgba } from '../theme';
import { drawStarfield, fillRoundRect, panel, text } from '../ui';
import { drawNavBar, drawTopBar } from '../components';
import type { Engine } from '../engine';
import type { AppApi, Scene } from '../types';

const COLS = 4;
const GAP = 14;
const PAD_X = 28;
const TILE_W = (LOGICAL_WIDTH - PAD_X * 2 - GAP * (COLS - 1)) / COLS;
const TILE_H = 200;
const GRID_Y = 206;

/** 卡册：16 种忆叶图鉴，点击查看合成与分解 */
export class CardsScene implements Scene {
  render(engine: Engine, app: AppApi, t: number): void {
    const { ctx } = engine;
    const overview = app.core.overview();
    const cards = app.core.cards();

    drawStarfield(ctx, t);
    drawTopBar(engine, app);

    text(ctx, `忆叶图鉴  ${overview.distinctCards} / ${overview.totalCards}`, PAD_X, 172, { size: 24, weight: 700, color: COLORS.goldSoft });
    text(ctx, `收藏战力 ${overview.totalPower} · 点击忆叶查看详情`, LOGICAL_WIDTH - PAD_X, 172, { size: 20, color: COLORS.textMuted, align: 'right' });

    cards.forEach((card, index) => {
      const col = index % COLS;
      const row = Math.floor(index / COLS);
      const x = PAD_X + col * (TILE_W + GAP);
      const y = GRID_Y + row * (TILE_H + GAP);
      const owned = card.total > 0;
      const rarity = RARITIES[card.def.rarity];
      const school = SCHOOLS[card.def.school];

      panel(ctx, x, y, TILE_W, TILE_H, {
        radius: 18,
        fill: owned ? 'rgba(20, 30, 64, 0.9)' : 'rgba(14, 20, 44, 0.65)',
        stroke: owned ? rgba(rarity.color, 0.65) : 'rgba(120, 132, 170, 0.16)',
        glow: owned && (card.def.rarity === 'SSR' || card.def.rarity === 'SR') ? rgba(rarity.color, 0.28) : undefined,
      });

      // 稀有度标签
      text(ctx, rarity.name, x + 12, y + 20, { size: 15, weight: 700, color: owned ? rarity.color : COLORS.textDim });
      if (owned) {
        text(ctx, `×${card.total}`, x + TILE_W - 12, y + 20, { size: 18, weight: 700, color: COLORS.goldSoft, align: 'right' });
      }

      // 印章圆徽
      const cx = x + TILE_W / 2;
      const cy = y + 88;
      const r = 40;
      if (owned) {
        const g = ctx.createRadialGradient(cx, cy - 8, 4, cx, cy, r);
        g.addColorStop(0, rgba(school.color, 0.95));
        g.addColorStop(1, rgba(school.accent, 0.9));
        ctx.save();
        ctx.shadowColor = rgba(school.color, 0.55);
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.restore();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(rarity.color, 0.9);
        ctx.lineWidth = 3;
        ctx.stroke();
        text(ctx, card.def.sigil, cx, cy + 2, { size: 38, weight: 700, color: '#10162e', align: 'center', serif: true });
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(40, 48, 82, 0.45)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(120, 132, 170, 0.25)';
        ctx.lineWidth = 2;
        ctx.stroke();
        text(ctx, '?', cx, cy + 2, { size: 36, weight: 700, color: 'rgba(120, 132, 170, 0.5)', align: 'center' });
      }

      // 名称
      text(ctx, owned ? card.def.name : '未获得', x + TILE_W / 2, y + 148, {
        size: 21,
        weight: 700,
        color: owned ? COLORS.text : COLORS.textDim,
        align: 'center',
      });

      // 等级点 / 战力
      if (owned) {
        const pips = 3;
        const pipW = 16;
        const totalW = pips * pipW + (pips - 1) * 6;
        const startX = x + TILE_W / 2 - totalW / 2;
        for (let lv = 1; lv <= pips; lv++) {
          fillRoundRect(ctx, startX + (lv - 1) * (pipW + 6), y + 168, pipW, 6, 3, lv <= card.bestLevel ? rarity.color : 'rgba(255,255,255,0.12)');
        }
        text(ctx, `Lv.${card.bestLevel} · 战力 ${card.bestPower}`, x + TILE_W / 2, y + 188, { size: 15, color: COLORS.textMuted, align: 'center' });
      } else {
        text(ctx, '前往祈愿之泉采摘', x + TILE_W / 2, y + 182, { size: 14, color: COLORS.textDim, align: 'center' });
      }

      engine.hit({ id: `card-${card.def.id}`, x, y, w: TILE_W, h: TILE_H, onTap: () => app.openCardModal(card.def.id) });
    });

    drawNavBar(engine, app, 'cards');
  }
}
