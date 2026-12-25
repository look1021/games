import { CARD_MAP, RARITIES, SCHOOLS, TREE_NODE_MAP, BRANCH_LABEL } from '../core';
import type { CardDef, TreeNodeDef } from '../core';
import { COLORS, LOGICAL_HEIGHT, LOGICAL_WIDTH, rgba } from './theme';
import { button, fillRoundRect, panel, roundRectPath, text, wrapText } from './ui';
import type { Engine } from './engine';
import type { AppApi, CardModal, DrawModal, ModalState, NodeModal } from './types';

function drawOverlay(engine: Engine, app: AppApi): void {
  const { ctx } = engine;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 7, 16, 0.8)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  ctx.restore();
  engine.hit({ id: 'modal-overlay', x: 0, y: 0, w: LOGICAL_WIDTH, h: LOGICAL_HEIGHT, onTap: () => app.closeModal() });
}

/** 面板区域阻断穿透：需在按钮登记之前调用，点击面板空白处不会关闭弹窗 */
function blockPanel(engine: Engine, x: number, y: number, w: number, h: number): void {
  engine.hit({ id: 'modal-panel-block', x, y, w, h, onTap: () => {} });
}

function rarityOf(def: CardDef) {
  return RARITIES[def.rarity];
}

/** 卡面徽章：流派渐变圆 + 稀有度描边 + 印章字符 */
function drawSigil(
  ctx: CanvasRenderingContext2D,
  def: CardDef,
  cx: number,
  cy: number,
  r: number,
  glyphSize: number,
): void {
  const school = SCHOOLS[def.school];
  const rarity = rarityOf(def);
  const g = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, school.color);
  g.addColorStop(1, school.accent);
  ctx.save();
  ctx.shadowColor = rarity.glow;
  ctx.shadowBlur = r * 0.7;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = rarity.color;
  ctx.lineWidth = Math.max(3, r * 0.07);
  ctx.stroke();
  text(ctx, def.sigil, cx, cy + glyphSize * 0.04, {
    size: glyphSize,
    weight: 700,
    serif: true,
    align: 'center',
    color: '#10162e',
  });
}

function renderDrawModal(engine: Engine, app: AppApi, modal: DrawModal, t: number): void {
  const { ctx } = engine;
  drawOverlay(engine, app);
  const single = modal.cards.length === 1;

  if (single) {
    const card = modal.cards[0];
    const def = CARD_MAP[card.id];
    const rarity = rarityOf(def);
    const px = 60;
    const py = 200;
    const pw = 600;
    const ph = 840;
    blockPanel(engine, px, py, pw, ph);
    panel(ctx, px, py, pw, ph, { radius: 32, glow: rarity.glow, fill: 'rgba(16, 24, 54, 0.97)', stroke: rgba(rarity.color, 0.55) });
    text(ctx, modal.emergency ? '曦木的怜悯' : '祈愿回响', LOGICAL_WIDTH / 2, py + 58, {
      size: 36,
      weight: 700,
      serif: true,
      align: 'center',
      color: COLORS.goldSoft,
    });

    // 大卡面
    const cw = 300;
    const ch = 400;
    const cx = LOGICAL_WIDTH / 2 - cw / 2;
    const cy = py + 110;
    ctx.save();
    ctx.shadowColor = rarity.glow;
    ctx.shadowBlur = 34;
    roundRectPath(ctx, cx, cy, cw, ch, 26);
    const bgGrad = ctx.createLinearGradient(0, cy, 0, cy + ch);
    bgGrad.addColorStop(0, rgba(rarity.color, 0.28));
    bgGrad.addColorStop(1, 'rgba(18, 26, 56, 0.98)');
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.restore();
    fillRoundRect(ctx, cx, cy, cw, ch, 26, 'rgba(0,0,0,0)', rgba(rarity.color, 0.75), 3);

    text(ctx, rarity.name, cx + 22, cy + 34, { size: 20, weight: 700, color: rarity.color });
    if (card.isPity) {
      text(ctx, '保底', cx + cw - 22, cy + 34, { size: 18, weight: 700, color: '#ffe08a', align: 'right' });
    }
    const pop = Math.min(1, Math.max(0.7, 1 + 0.3 * Math.sin(t * 2.4) * 0.2));
    drawSigil(ctx, def, cx + cw / 2, cy + 160, 74 * pop, 66);
    text(ctx, def.name, cx + cw / 2, cy + 290, { size: 38, weight: 700, serif: true, align: 'center', color: COLORS.text });
    text(ctx, `${SCHOOLS[def.school].name} · 战力 ${def.power}`, cx + cw / 2, cy + 336, {
      size: 22,
      align: 'center',
      color: COLORS.textMuted,
    });
    text(ctx, '新忆叶已收入卡册', cx + cw / 2, cy + 374, { size: 18, align: 'center', color: COLORS.gold });

    const costLine = modal.emergency
      ? '曦木的怜悯：免费采摘 1 片'
      : `消耗 ${modal.cost} 星尘${modal.refund > 0 ? ` · 返还 ${modal.refund} 星尘` : ''}`;
    text(ctx, costLine, LOGICAL_WIDTH / 2, py + 610, { size: 22, color: COLORS.textMuted, align: 'center' });

    button(engine, {
      id: 'modal-close',
      x: LOGICAL_WIDTH / 2 - 150,
      y: py + 690,
      w: 300,
      h: 76,
      label: '收入卡册',
      variant: 'gold',
      active: true,
      fontSize: 30,
      onTap: () => app.closeModal(),
    });
    return;
  }

  // 十连结果
  const px = 36;
  const py = 230;
  const pw = 648;
  const ph = 670;
  blockPanel(engine, px, py, pw, ph);
  panel(ctx, px, py, pw, ph, { radius: 30, fill: 'rgba(16, 24, 54, 0.97)', glow: 'rgba(255, 214, 107, 0.25)' });
  text(ctx, '祈愿回响 · 十连', LOGICAL_WIDTH / 2, py + 50, {
    size: 34,
    weight: 700,
    serif: true,
    align: 'center',
    color: COLORS.goldSoft,
  });

  const cols = 5;
  const gap = 10;
  const tileW = (pw - 48 - gap * (cols - 1)) / cols;
  const tileH = 164;
  const gridX = px + 24;
  const gridY = py + 88;
  modal.cards.forEach((item, i) => {
    const def = CARD_MAP[item.id];
    const rarity = rarityOf(def);
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = gridX + col * (tileW + gap);
    const y = gridY + row * (tileH + 12);
    fillRoundRect(ctx, x, y, tileW, tileH, 14, rgba(rarity.color, 0.1), rgba(rarity.color, 0.65), 2);
    drawSigil(ctx, def, x + tileW / 2, y + 58, 30, 28);
    text(ctx, def.name, x + tileW / 2, y + 112, { size: 17, weight: 700, align: 'center', color: COLORS.text });
    text(ctx, rarity.name, x + tileW / 2, y + 138, { size: 14, align: 'center', color: rarity.color });
    if (item.isPity) {
      text(ctx, '保底', x + tileW - 8, y + 18, { size: 12, weight: 700, align: 'right', color: '#ffe08a' });
    }
  });

  const costLine = `消耗 ${modal.cost} 星尘${modal.refund > 0 ? ` · 返还 ${modal.refund} 星尘` : ''} · 获得 ${modal.cards.length} 片忆叶`;
  text(ctx, costLine, LOGICAL_WIDTH / 2, py + 518, { size: 21, color: COLORS.textMuted, align: 'center' });

  button(engine, {
    id: 'modal-close',
    x: LOGICAL_WIDTH / 2 - 150,
    y: py + 560,
    w: 300,
    h: 72,
    label: '收入卡册',
    variant: 'gold',
    active: true,
    fontSize: 28,
    onTap: () => app.closeModal(),
  });
}

function renderCardModal(engine: Engine, app: AppApi, modal: CardModal): void {
  const { ctx } = engine;
  const core = app.core;
  const def = CARD_MAP[modal.cardId];
  if (!def) return;
  const rarity = rarityOf(def);
  const summary = core.cards().find((c) => c.def.id === def.id);
  drawOverlay(engine, app);

  const px = 24;
  const py = 140;
  const pw = 672;
  const ownedLevels = (summary?.levels ?? []).slice();
  // 面板高度随已持有等级数自适应：空态 320，每级 156
  const rowsArea = ownedLevels.length === 0 ? 320 : ownedLevels.length * 156;
  const ph = 240 + rowsArea + 160;
  blockPanel(engine, px, py, pw, ph);
  panel(ctx, px, py, pw, ph, { radius: 30, fill: 'rgba(16, 24, 54, 0.97)', stroke: rgba(rarity.color, 0.4), glow: rarity.glow });

  drawSigil(ctx, def, px + 62, py + 72, 40, 36);
  text(ctx, def.name, px + 120, py + 56, { size: 36, weight: 700, serif: true, color: COLORS.goldSoft });
  text(ctx, `${rarity.name} · ${SCHOOLS[def.school].name}`, px + 120, py + 96, { size: 20, color: rarity.color });
  text(ctx, `最高战力 ${summary?.bestPower ?? 0}`, px + pw - 28, py + 72, {
    size: 22,
    weight: 700,
    align: 'right',
    color: COLORS.gold,
  });
  wrapText(ctx, def.lore, px + 28, py + 148, pw - 56, 30, { size: 21, color: COLORS.textMuted }, 2);

  ctx.fillStyle = 'rgba(255, 214, 107, 0.16)';
  ctx.fillRect(px + 24, py + 218, pw - 48, 1.5);

  if (ownedLevels.length === 0) {
    text(ctx, '尚未获得这片忆叶', LOGICAL_WIDTH / 2, py + 420, { size: 28, color: COLORS.textMuted, align: 'center' });
    text(ctx, '前往圣所的祈愿之泉采摘，即有概率与它相遇。', LOGICAL_WIDTH / 2, py + 468, {
      size: 21,
      color: COLORS.textDim,
      align: 'center',
    });
  } else {
    ownedLevels.forEach((entry, i) => {
      const rowY = py + 240 + i * 156;
      const rowX = px + 20;
      const rowW = pw - 40;
      const rowH = 146;
      fillRoundRect(ctx, rowX, rowY, rowW, rowH, 20, 'rgba(8, 14, 34, 0.72)', 'rgba(150, 163, 201, 0.18)', 1.5);
      text(ctx, `Lv.${entry.level}`, rowX + 24, rowY + 46, { size: 30, weight: 700, serif: true, color: COLORS.goldSoft });
      text(ctx, `持有 ×${entry.count} · 战力 ${entry.power}`, rowX + 24, rowY + 88, { size: 19, color: COLORS.textMuted });
      text(ctx, `等级倍率 ×${[1, 1.6, 2.5][entry.level - 1] ?? 1}`, rowX + 24, rowY + 118, { size: 16, color: COLORS.textDim });

      if (entry.level < 3) {
        const cost = core.mergeCost(entry.level);
        const can = core.canMerge(def.id, entry.level);
        button(engine, {
          id: `merge-${def.id}-${entry.level}`,
          x: rowX + 286,
          y: rowY + 37,
          w: 166,
          h: 72,
          label: '合成',
          sub: `灵露 ${cost}`,
          variant: 'branch',
          accent: can.ok ? COLORS.gold : '#7c86a3',
          disabled: !can.ok,
          fontSize: 23,
          onTap: () => app.mergeCard(def.id, entry.level),
        });
      } else {
        fillRoundRect(ctx, rowX + 286, rowY + 37, 166, 72, 20, 'rgba(255, 214, 107, 0.1)', 'rgba(255, 214, 107, 0.35)', 1.5);
        text(ctx, '已满级', rowX + 369, rowY + 74, { size: 22, weight: 700, align: 'center', color: COLORS.gold });
      }

      const value = core.dismantleValue(def.id, entry.level);
      button(engine, {
        id: `dismantle-${def.id}-${entry.level}`,
        x: rowX + 462,
        y: rowY + 37,
        w: 146,
        h: 72,
        label: '分解',
        sub: `+${value} 尘`,
        variant: 'ghost',
        fontSize: 23,
        onTap: () => app.dismantleCard(def.id, entry.level),
      });
    });
  }

  button(engine, {
    id: 'modal-close',
    x: LOGICAL_WIDTH / 2 - 130,
    y: py + ph - 104,
    w: 260,
    h: 70,
    label: '收起',
    variant: 'ghost',
    active: true,
    fontSize: 28,
    onTap: () => app.closeModal(),
  });
}

function nodeGlyph(def: TreeNodeDef): string {
  if (def.id === 'root') return '根';
  if (def.branch === 'crown') return '冕';
  return SCHOOLS[def.branch as keyof typeof SCHOOLS]?.glyph ?? '叶';
}

function renderNodeModal(engine: Engine, app: AppApi, modal: NodeModal): void {
  const { ctx } = engine;
  const core = app.core;
  const def = TREE_NODE_MAP[modal.nodeId];
  if (!def) return;
  const st = core.nodeStatus(def.id);
  const color = def.branch === 'root' ? '#c9b37a' : def.branch === 'crown' ? COLORS.gold : SCHOOLS[def.branch as keyof typeof SCHOOLS]?.color ?? COLORS.gold;
  drawOverlay(engine, app);

  const px = 56;
  const py = 330;
  const pw = 608;
  const ph = 620;
  blockPanel(engine, px, py, pw, ph);
  panel(ctx, px, py, pw, ph, { radius: 30, fill: 'rgba(16, 24, 54, 0.97)', stroke: rgba(color, 0.5), glow: rgba(color, 0.25) });

  ctx.save();
  ctx.beginPath();
  ctx.arc(LOGICAL_WIDTH / 2, py + 76, 44, 0, Math.PI * 2);
  ctx.fillStyle = st.status === 'unlocked' ? rgba(color, 0.85) : 'rgba(24, 34, 70, 0.95)';
  if (st.status === 'unlocked') {
    ctx.shadowColor = rgba(color, 0.6);
    ctx.shadowBlur = 20;
  }
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(LOGICAL_WIDTH / 2, py + 76, 44, 0, Math.PI * 2);
  ctx.strokeStyle = st.status === 'unlocked' ? '#ffffff' : rgba(color, 0.7);
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, nodeGlyph(def), LOGICAL_WIDTH / 2, py + 78, {
    size: 36,
    weight: 700,
    serif: true,
    align: 'center',
    color: st.status === 'unlocked' ? '#10162e' : COLORS.goldSoft,
  });

  text(ctx, def.name, LOGICAL_WIDTH / 2, py + 156, { size: 36, weight: 700, serif: true, align: 'center', color: COLORS.goldSoft });
  text(ctx, `${BRANCH_LABEL[def.branch] ?? '枝条'} · ${st.status === 'unlocked' ? '已唤醒' : st.status === 'available' ? '可唤醒' : '未解锁'}`, LOGICAL_WIDTH / 2, py + 198, {
    size: 20,
    align: 'center',
    color: st.status === 'unlocked' ? COLORS.ok : st.status === 'available' ? COLORS.gold : COLORS.textMuted,
  });

  wrapText(ctx, def.desc, LOGICAL_WIDTH / 2, py + 250, pw - 80, 32, { size: 23, align: 'center', color: COLORS.text }, 3);

  // 消耗 / 条件
  let info = '';
  if (st.status === 'unlocked') {
    info = '该节点正在为世界树提供力量。';
  } else if (st.status === 'blocked') {
    const names = st.missingRequires.map((id) => TREE_NODE_MAP[id]?.name ?? id).join('、');
    info = `需要先唤醒：${names}`;
  } else {
    const parts: string[] = [];
    if (def.cost.stardust) parts.push(`✦ 星尘 ${def.cost.stardust}`);
    if (def.cost.dew) parts.push(`❖ 灵露 ${def.cost.dew}`);
    info = `唤醒消耗：${parts.join('   ') || '免费'}`;
  }
  text(ctx, info, LOGICAL_WIDTH / 2, py + 368, { size: 22, align: 'center', color: st.status === 'blocked' ? COLORS.danger : COLORS.goldSoft });

  const check = core.canUnlockNode(def.id);
  if (st.status === 'unlocked') {
    button(engine, {
      id: 'modal-node-unlocked',
      x: px + 60,
      y: py + 424,
      w: pw - 120,
      h: 76,
      label: '已唤醒',
      variant: 'ghost',
      disabled: true,
      fontSize: 28,
      onTap: () => {},
    });
  } else {
    button(engine, {
      id: 'node-unlock',
      x: px + 60,
      y: py + 424,
      w: pw - 120,
      h: 76,
      label: st.status === 'blocked' ? '尚未满足条件' : check.ok ? '唤醒节点' : '资源不足',
      sub: st.status === 'blocked' ? undefined : check.ok ? '唤醒后复苏度提升并获得永久加成' : check.reason,
      variant: 'gold',
      disabled: !check.ok,
      active: check.ok,
      fontSize: 28,
      onTap: () => app.unlockNode(def.id),
    });
  }

  button(engine, {
    id: 'modal-close',
    x: LOGICAL_WIDTH / 2 - 110,
    y: py + 524,
    w: 220,
    h: 64,
    label: '关闭',
    variant: 'ghost',
    active: true,
    fontSize: 24,
    onTap: () => app.closeModal(),
  });
}

export function renderModal(engine: Engine, app: AppApi, modal: ModalState, t: number): void {
  if (modal.kind === 'draw') renderDrawModal(engine, app, modal, t);
  else if (modal.kind === 'card') renderCardModal(engine, app, modal);
  else renderNodeModal(engine, app, modal);
}
