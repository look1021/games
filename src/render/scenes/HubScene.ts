import { COLORS, LOGICAL_WIDTH, rgba } from '../theme';
import { button, drawStarfield, drawTreeSilhouette, fillRoundRect, panel, progressBar, text, wrapText } from '../ui';
import { drawNavBar, drawTopBar } from '../components';
import type { Engine } from '../engine';
import type { AppApi, Scene } from '../types';

/** 圣所：任务指引、祈愿之泉采摘、进度概览 */
export class HubScene implements Scene {
  render(engine: Engine, app: AppApi, t: number): void {
    const { ctx } = engine;
    const core = app.core;
    const overview = core.overview();
    const restoration = core.restoration();
    const mods = core.mods();

    drawStarfield(ctx, t);
    drawTreeSilhouette(ctx, t, restoration.percent / 100);
    drawTopBar(engine, app);

    // ---------- 任务面板 ----------
    const qx = 28;
    const qy = 158;
    const qw = LOGICAL_WIDTH - 56;
    const qh = 310;
    panel(ctx, qx, qy, qw, qh, { glow: 'rgba(255, 214, 107, 0.12)' });
    const next = core.nextQuest();
    if (next) {
      const claimable = next.status === 'claimable';
      fillRoundRect(ctx, qx + 24, qy + 22, 112, 34, 17, rgba(COLORS.gold, 0.16), rgba(COLORS.gold, 0.5), 1.5);
      text(ctx, claimable ? '可领取' : '当前任务', qx + 80, qy + 40, {
        size: 18,
        weight: 700,
        align: 'center',
        color: claimable ? COLORS.gold : COLORS.goldSoft,
      });
      text(ctx, `${next.index + 1} / ${overview.questsTotal}`, qx + qw - 24, qy + 40, {
        size: 18,
        color: COLORS.textMuted,
        align: 'right',
      });
      text(ctx, next.def.title, qx + 24, qy + 88, { size: 38, weight: 700, color: COLORS.goldSoft, serif: true });
      wrapText(ctx, next.def.desc, qx + 24, qy + 134, qw - 220, 30, { size: 23, color: COLORS.textMuted }, 2);

      // 进度条
      const ratio = next.target > 0 ? next.progress / next.target : 0;
      progressBar(ctx, qx + 24, qy + 198, qw - 48, 14, ratio, claimable ? '#ffe08a' : COLORS.gold);
      text(ctx, `进度 ${next.progress} / ${next.target}`, qx + 24, qy + 236, { size: 21, color: claimable ? COLORS.gold : COLORS.goldSoft });
      // 奖励
      text(ctx, `奖励  ✦ 星尘 ${next.reward.stardust}   ❖ 灵露 ${next.reward.dew}`, qx + 24, qy + 272, { size: 21, color: COLORS.textMuted });

      if (claimable) {
        button(engine, {
          id: 'quest-claim',
          x: qx + qw - 204,
          y: qy + qh - 92,
          w: 180,
          h: 66,
          label: '领取奖励',
          variant: 'gold',
          active: true,
          fontSize: 28,
          onTap: () => {
            const res = core.claimQuest(next.def.id);
            if (res.ok) {
              app.save();
              app.toast(`任务完成：+${res.value.stardust} 星尘  +${res.value.dew} 灵露`, 'ok');
            } else {
              app.toast(res.reason, 'warn');
            }
          },
        });
      }
    } else {
      text(ctx, '万物皆已苏醒', qx + 24, qy + 90, { size: 36, weight: 700, color: COLORS.goldSoft, serif: true });
      wrapText(ctx, '所有任务均已完成，世界树在曦光中常青。继续采摘与合成，收集全部 16 种忆叶吧。', qx + 24, qy + 140, qw - 48, 32, { size: 23, color: COLORS.textMuted }, 3);
    }

    // ---------- 祈愿之泉 ----------
    const dx = 28;
    const dy = 490;
    const dw = LOGICAL_WIDTH - 56;
    const dh = 398;
    panel(ctx, dx, dy, dw, dh);
    text(ctx, '祈愿之泉', dx + 28, dy + 42, { size: 32, weight: 700, color: COLORS.goldSoft, serif: true });
    text(ctx, '采摘散落的忆叶，合成更强大的力量。', dx + 28, dy + 82, { size: 21, color: COLORS.textMuted });

    const cost1 = core.drawCost();
    const canDraw1 = core.state.currencies.stardust >= cost1;
    button(engine, {
      id: 'draw-1',
      x: dx + 28,
      y: dy + 108,
      w: dw - 56,
      h: 100,
      label: '采摘 1 片忆叶',
      sub: `消耗 ${cost1} 星尘${mods.drawRefund > 0 ? ` · 返还 ${mods.drawRefund}` : ''}`,
      variant: 'gold',
      disabled: !canDraw1,
      active: canDraw1,
      fontSize: 32,
      onTap: () => app.draw(1),
    });

    const cost10 = cost1 * 10;
    const canDraw10 = core.state.currencies.stardust >= cost10;
    button(engine, {
      id: 'draw-10',
      x: dx + 28,
      y: dy + 224,
      w: dw - 56,
      h: 74,
      label: `十连采摘 · ${cost10} 星尘`,
      variant: 'branch',
      accent: COLORS.gold,
      disabled: !canDraw10,
      fontSize: 26,
      onTap: () => app.draw(10),
    });

    const canEmergency = core.canEmergencyDraw();
    if (canEmergency) {
      button(engine, {
        id: 'draw-emergency',
        x: dx + 28,
        y: dy + 310,
        w: dw - 56,
        h: 64,
        label: '曦木的怜悯 · 免费采摘 1 片',
        variant: 'branch',
        accent: '#b58cff',
        fontSize: 24,
        onTap: () => app.emergencyDraw(),
      });
    } else {
      const threshold = mods.pityThreshold;
      const remain = Math.max(0, threshold - core.state.pity);
      text(ctx, '保底进度', dx + 28, dy + 336, { size: 20, color: COLORS.textMuted });
      progressBar(ctx, dx + 132, dy + 328, 300, 14, core.state.pity / threshold, '#d59bff');
      text(ctx, `再采 ${remain} 次必得史诗及以上`, dx + dw - 28, dy + 336, { size: 20, color: '#d59bff', align: 'right' });
    }

    // ---------- 统计 ----------
    const sy = 912;
    const sh = 232;
    panel(ctx, 28, sy, LOGICAL_WIDTH - 56, sh);
    const stats: Array<[string, string, string]> = [
      ['忆叶收集', `${overview.distinctCards} / ${overview.totalCards}`, '#7fd0ff'],
      ['最高等级', `Lv.${overview.maxLevel || 1}`, '#7ed9a0'],
      ['收藏战力', String(overview.totalPower), '#ffd66b'],
      ['任务完成', `${overview.questsClaimed} / ${overview.questsTotal}`, '#d59bff'],
    ];
    const cellW = (LOGICAL_WIDTH - 56 - 28) / 4;
    stats.forEach(([label, value, color], i) => {
      const cx = 28 + 14 + i * cellW;
      if (i > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(cx - 8, sy + 30, 1, sh - 60);
      }
      text(ctx, value, cx + cellW / 2 - 7, sy + 92, { size: 34, weight: 700, color, align: 'center' });
      text(ctx, label, cx + cellW / 2 - 7, sy + 146, { size: 20, color: COLORS.textMuted, align: 'center' });
    });
    text(ctx, `已采摘 ${core.state.stats.draws} 次 · 合成 ${core.state.stats.merges} 次 · 分解 ${core.state.stats.dismantles} 次`, LOGICAL_WIDTH / 2, sy + 196, {
      size: 19,
      color: COLORS.textDim,
      align: 'center',
    });

    drawNavBar(engine, app, 'hub');
  }
}
