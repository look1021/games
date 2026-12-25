import { COLORS, LOGICAL_WIDTH } from './theme';
import { button, fillRoundRect, panel, progressBar, text } from './ui';
import type { Engine } from './engine';
import type { AppApi, SceneId } from './types';

/** 顶部状态栏：标题、章节、星尘/灵露、复苏度 */
export function drawTopBar(engine: Engine, app: AppApi): void {
  const { ctx } = engine;
  const s = app.core.state;
  const overview = app.core.overview();
  const restoration = app.core.restoration();

  text(ctx, '拾光·世界树', 28, 46, { size: 32, weight: 700, color: COLORS.goldSoft, serif: true });
  text(ctx, overview.chapterName, 28, 86, { size: 20, color: COLORS.textMuted });

  // 星尘 / 灵露 胶囊
  const pillY = 24;
  const pillH = 44;
  fillRoundRect(ctx, LOGICAL_WIDTH - 290, pillY, 132, pillH, pillH / 2, 'rgba(14, 22, 48, 0.85)', 'rgba(255, 214, 107, 0.35)', 1.5);
  fillRoundRect(ctx, LOGICAL_WIDTH - 146, pillY, 122, pillH, pillH / 2, 'rgba(14, 22, 48, 0.85)', 'rgba(159, 201, 255, 0.35)', 1.5);
  text(ctx, '✦', LOGICAL_WIDTH - 270, pillY + pillH / 2 + 1, { size: 22, color: COLORS.gold, align: 'center' });
  text(ctx, String(s.currencies.stardust), LOGICAL_WIDTH - 248, pillY + pillH / 2 + 1, { size: 24, weight: 700, color: COLORS.goldSoft });
  text(ctx, '❖', LOGICAL_WIDTH - 128, pillY + pillH / 2 + 1, { size: 22, color: '#9fc9ff', align: 'center' });
  text(ctx, String(s.currencies.dew), LOGICAL_WIDTH - 106, pillY + pillH / 2 + 1, { size: 24, weight: 700, color: '#d7e7ff' });

  // 复苏度
  text(ctx, `世界树复苏度 ${restoration.percent}%`, LOGICAL_WIDTH - 24, 88, {
    size: 20,
    color: COLORS.goldSoft,
    align: 'right',
  });
  progressBar(ctx, LOGICAL_WIDTH - 304, 104, 280, 8, restoration.percent / 100, COLORS.gold);

  // 分隔线
  ctx.save();
  const line = ctx.createLinearGradient(24, 0, LOGICAL_WIDTH - 24, 0);
  line.addColorStop(0, 'rgba(255, 214, 107, 0)');
  line.addColorStop(0.5, 'rgba(255, 214, 107, 0.35)');
  line.addColorStop(1, 'rgba(255, 214, 107, 0)');
  ctx.fillStyle = line;
  ctx.fillRect(24, 132, LOGICAL_WIDTH - 48, 1.5);
  ctx.restore();
}

const NAV_ITEMS: Array<{ id: SceneId; label: string; icon: string }> = [
  { id: 'hub', label: '圣所', icon: '✦' },
  { id: 'cards', label: '卡册', icon: '❖' },
  { id: 'tree', label: '世界树', icon: '♣' },
];

/** 底部导航栏：圣所 / 卡册 / 世界树 */
export function drawNavBar(engine: Engine, app: AppApi, current: SceneId): void {
  const { ctx } = engine;
  const barY = 1170;
  panel(ctx, 0, barY, LOGICAL_WIDTH, 110, { radius: 28, fill: 'rgba(10, 15, 36, 0.94)', stroke: 'rgba(255, 214, 107, 0.18)' });
  const gap = 14;
  const padX = 24;
  const w = (LOGICAL_WIDTH - padX * 2 - gap * 2) / 3;
  NAV_ITEMS.forEach((item, i) => {
    const active = item.id === current;
    button(engine, {
      id: `nav-${item.id}`,
      x: padX + i * (w + gap),
      y: barY + 20,
      w,
      h: 70,
      label: `${item.icon}  ${item.label}`,
      variant: 'ghost',
      active,
      fontSize: 26,
      onTap: () => app.go(item.id),
    });
  });
}
