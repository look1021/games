import type { Game, Modal } from '../../app/Game';
import { COLOR, W, H, pointInRect } from '../../app/theme';
import {
  drawButton,
  drawModalPanel,
  drawText,
  drawWrappedText,
  fillRoundRect,
  glowCircle,
  hexWithAlpha,
  strokeRoundRect,
} from '../primitives';
import { drawUiIcon } from './icons';
import { drawItemIcon } from '../sprites/items';
import { drawWorldTree } from '../sprites/tree';
import { BALANCE } from '../../content/balance';
import { CONTENT } from '../../content/registry';
import { VOLUME_TEASERS } from '../../content/volumes';
import {
  canLevelUp,
  canSynthRedundant,
  gemRefillCost,
  levelUpCost,
  maxEnergy,
  spawnCount,
  treeStageInfo,
} from '../../core';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Hit extends Rect {
  action: string;
  arg?: string;
}

const P_UPGRADE = { w: 330, h: 316 };
const P_ENERGY = { w: 330, h: 304 };
const P_SHOP = { w: 340, h: 392 };
const P_VOLUME = { w: 340, h: 448 };
const P_CARD = { w: 340, h: 512 };
const P_RESET = { w: 310, h: 210 };
const P_SUMMARY = { w: 330, h: 300 };
const P_TREE = { w: 320, h: 340 };

function panelXY(w: number, h: number): { x: number; y: number } {
  return { x: (W - w) / 2, y: (H - h) / 2 };
}

function hit(x: number, y: number, w: number, h: number, action: string, arg?: string): Hit {
  return { x, y, w, h, action, arg };
}

function upgradeHits(): Hit[] {
  const { x, y } = panelXY(P_UPGRADE.w, P_UPGRADE.h);
  return [
    hit(x + 55, y + P_UPGRADE.h - 106, 220, 44, 'upgrade'),
    hit(x + 95, y + P_UPGRADE.h - 52, 140, 32, 'close'),
  ];
}

function energyHits(): Hit[] {
  const { x, y } = panelXY(P_ENERGY.w, P_ENERGY.h);
  return [
    hit(x + 55, y + P_ENERGY.h - 104, 220, 44, 'refill'),
    hit(x + 95, y + P_ENERGY.h - 50, 140, 32, 'close'),
  ];
}

function shopHits(): Hit[] {
  const { x, y } = panelXY(P_SHOP.w, P_SHOP.h);
  const out: Hit[] = [];
  BALANCE.rechargePacks.forEach((p, i) => {
    out.push(hit(x + 18, y + 88 + i * 80, 304, 64, 'pack', p.id));
  });
  out.push(hit(x + 100, y + P_SHOP.h - 46, 140, 32, 'close'));
  return out;
}

function volumeHits(): Hit[] {
  const { x, y } = panelXY(P_VOLUME.w, P_VOLUME.h);
  const out: Hit[] = [];
  CONTENT.volumes.forEach((v, i) => {
    out.push(hit(x + 14, y + 58 + i * 68, 312, 58, 'volume', v.id));
  });
  VOLUME_TEASERS.forEach((t, j) => {
    const i = CONTENT.volumes.length + j;
    out.push(hit(x + 14, y + 58 + i * 68, 312, 58, 'teaser', t.id));
  });
  out.push(hit(x + 100, y + P_VOLUME.h - 44, 140, 32, 'close'));
  return out;
}

function cardHits(cardId: string): Hit[] {
  const { x, y } = panelXY(P_CARD.w, P_CARD.h);
  return [
    hit(x + 60, y + 386, 220, 42, 'synth', cardId),
    hit(x + 95, y + P_CARD.h - 48, 150, 34, 'close'),
  ];
}

function resetHits(): Hit[] {
  const { x, y } = panelXY(P_RESET.w, P_RESET.h);
  return [
    hit(x + 22, y + P_RESET.h - 70, 124, 42, 'reset'),
    hit(x + 164, y + P_RESET.h - 70, 124, 42, 'close'),
  ];
}

function summaryHits(): Hit[] {
  const { x, y } = panelXY(P_SUMMARY.w, P_SUMMARY.h);
  return [hit(x + 75, y + P_SUMMARY.h - 70, 180, 42, 'close')];
}

function treeHits(): Hit[] {
  const { x, y } = panelXY(P_TREE.w, P_TREE.h);
  return [hit(x + 85, y + P_TREE.h - 48, 150, 32, 'close')];
}

function modalHits(m: Modal): Hit[] {
  switch (m.type) {
    case 'upgrade':
      return upgradeHits();
    case 'energy':
      return energyHits();
    case 'shop':
      return shopHits();
    case 'volume':
      return volumeHits();
    case 'card':
      return cardHits(m.cardId);
    case 'resetConfirm':
      return resetHits();
    case 'summary':
      return summaryHits();
    case 'treeInfo':
      return treeHits();
  }
}

/** 弹窗点击分发：命中按钮执行动作，点击遮罩关闭。 */
export function modalTap(g: Game, x: number, y: number): void {
  const m = g.modal;
  if (!m) return;
  for (const h of modalHits(m)) {
    if (!pointInRect(x, y, h)) continue;
    switch (h.action) {
      case 'close':
        g.closeModal();
        return;
      case 'upgrade':
        g.levelUp();
        return;
      case 'refill':
        g.refillEnergy();
        return;
      case 'pack':
        if (h.arg) g.recharge(h.arg);
        return;
      case 'volume':
        g.closeModal();
        if (h.arg) g.enterVolume(h.arg);
        return;
      case 'teaser':
        g.toast('敬请期待', COLOR.textDim);
        return;
      case 'synth':
        if (h.arg) g.synthRedundant(h.arg);
        return;
      case 'reset':
        g.resetBoard();
        g.closeModal();
        return;
    }
  }
  g.closeModal();
}

export function drawModal(g: Game, now: number): void {
  const m = g.modal;
  if (!m) return;
  const ctx = g.surface.ctx;
  switch (m.type) {
    case 'upgrade':
      drawUpgrade(g);
      break;
    case 'energy':
      drawEnergy(g);
      break;
    case 'shop':
      drawShop(g);
      break;
    case 'volume':
      drawVolumePicker(g);
      break;
    case 'card':
      drawCardDetail(g, m.cardId);
      break;
    case 'resetConfirm':
      drawResetConfirm(g);
      break;
    case 'summary':
      drawSummary(g, m.title, m.lines);
      break;
    case 'treeInfo':
      drawTreeInfo(g, now);
      break;
  }
}

// ---------- 升级 ----------

function drawUpgrade(g: Game): void {
  const ctx = g.surface.ctx;
  const { x, y } = drawModalPanel(ctx, P_UPGRADE.w, P_UPGRADE.h, '升级母体');
  const s = g.state;
  const lv = s.level;
  const maxLv = lv >= BALANCE.maxLevel;
  const next = Math.min(BALANCE.maxLevel, lv + 1);
  const ck = canLevelUp(s);

  drawText(ctx, maxLv ? `Lv.${lv}（满级）` : `Lv.${lv}  →  Lv.${next}`, W / 2, y + 80, 24, maxLv ? COLOR.gold : COLOR.cyan, 'center', true);
  drawText(ctx, '升级可提升能量上限与母体单次产出', W / 2, y + 112, 10.5, COLOR.textFaint, 'center');

  const rows: Array<[string, string, string]> = [
    ['能量上限', `${maxEnergy(lv, BALANCE)} → ${maxEnergy(next, BALANCE)}`, COLOR.text],
    ['母体单次产出', `${spawnCount(lv, BALANCE)} → ${spawnCount(next, BALANCE)}`, COLOR.text],
    ['升级消耗', maxLv ? '—' : `${levelUpCost(lv, BALANCE)} 金币`, COLOR.gold],
  ];
  rows.forEach(([k, v, c], i) => {
    const ry = y + 142 + i * 24;
    drawText(ctx, k, x + 42, ry, 12.5, COLOR.textDim, 'left');
    drawText(ctx, v, x + P_UPGRADE.w - 42, ry, 12.5, c, 'right', true);
    if (i < rows.length - 1) {
      ctx.fillStyle = 'rgba(96, 150, 230, 0.14)';
      ctx.fillRect(x + 42, ry + 12, P_UPGRADE.w - 84, 1);
    }
  });

  const btn = upgradeHits()[0];
  const label = maxLv ? '已达最高等级' : ck.ok ? `升级（${ck.cost} 金币）` : `金币不足（需 ${ck.cost}）`;
  drawButton(ctx, { label, x: btn.x, y: btn.y, w: btn.w, h: btn.h, color: COLOR.cyanDeep, disabled: !ck.ok });

  const close = upgradeHits()[1];
  drawButton(ctx, { label: '关闭', x: close.x, y: close.y, w: close.w, h: close.h, color: '#22405f', fontSize: 12.5 });
}

// ---------- 能量 ----------

function drawEnergy(g: Game): void {
  const ctx = g.surface.ctx;
  const { x, y } = drawModalPanel(ctx, P_ENERGY.w, P_ENERGY.h, '补充能量');
  const s = g.state;
  const max = maxEnergy(s.level, BALANCE);
  const energy = Math.floor(s.energy);
  const cost = gemRefillCost(s.energy, s.level, BALANCE);

  glowCircle(ctx, W / 2, y + 86, 74, COLOR.energy, 0.2);
  drawText(ctx, `${energy} / ${max}`, W / 2, y + 88, 26, COLOR.energy, 'center', true);
  drawText(ctx, '当前能量 / 能量上限', W / 2, y + 116, 11, COLOR.textDim, 'center');

  drawText(
    ctx,
    cost <= 0 ? '能量已满，无需补充' : `用 ${cost} 宝石立即补满（当前拥有 ${s.gems} 宝石）`,
    W / 2,
    y + 150,
    cost <= 0 ? 13 : 12.5,
    cost <= 0 ? COLOR.green : COLOR.gold,
    'center',
    true,
  );
  drawText(ctx, `每 ${BALANCE.regenMs / 1000} 秒自动恢复 1 点 · 离线最多累积 ${BALANCE.offlineCapMs / 3600000} 小时`, W / 2, y + 176, 10.5, COLOR.textFaint, 'center');

  const btn = energyHits()[0];
  drawButton(ctx, {
    label: cost <= 0 ? '能量已满' : `补充能量（${cost} 宝石）`,
    x: btn.x,
    y: btn.y,
    w: btn.w,
    h: btn.h,
    color: COLOR.cyanDeep,
    disabled: cost <= 0,
  });

  const close = energyHits()[1];
  drawButton(ctx, { label: '关闭', x: close.x, y: close.y, w: close.w, h: close.h, color: '#22405f', fontSize: 12.5 });
}

// ---------- 宝石商店 ----------

function drawShop(g: Game): void {
  const ctx = g.surface.ctx;
  const { x, y } = drawModalPanel(ctx, P_SHOP.w, P_SHOP.h, '宝石补给站', COLOR.gold);
  const locked = g.core.tutorialBlocking;
  drawText(
    ctx,
    locked ? '完成引导后可充值 · 测试档位不产生扣费' : '测试充值 · 不产生真实扣费',
    W / 2,
    y + 58,
    11.5,
    locked ? COLOR.orange : COLOR.gold,
    'center',
    true,
  );

  ctx.save();
  if (locked) ctx.globalAlpha = 0.55;
  BALANCE.rechargePacks.forEach((p, i) => {
    const rx = x + 18;
    const ry = y + 88 + i * 80;
    fillRoundRect(ctx, rx, ry, 304, 64, 14, 'rgba(16, 32, 60, 0.92)');
    strokeRoundRect(ctx, rx, ry, 304, 64, 14, hexWithAlpha(COLOR.gold, 0.32), 1);
    glowCircle(ctx, rx + 34, ry + 32, 26, COLOR.gem, 0.22);
    fillRoundRect(ctx, rx + 16, ry + 14, 36, 36, 18, 'rgba(60, 40, 110, 0.55)');
    drawUiIcon(ctx, 'gem', rx + 34, ry + 32, 13, COLOR.gem);
    drawText(ctx, p.label, rx + 62, ry + 22, 14, COLOR.text, 'left', true);
    drawText(ctx, p.bonus ?? '测试档位', rx + 62, ry + 43, 10.5, COLOR.textDim, 'left');
    drawText(ctx, `+${p.gems}`, rx + 288, ry + 24, 16, COLOR.gem, 'right', true);
    drawText(ctx, '宝石', rx + 288, ry + 45, 10, COLOR.textDim, 'right');
  });
  ctx.restore();

  const close = shopHits()[BALANCE.rechargePacks.length];
  drawButton(ctx, { label: '关闭', x: close.x, y: close.y, w: close.w, h: close.h, color: '#22405f', fontSize: 12.5 });
}

// ---------- 卷切换 ----------

function drawVolumePicker(g: Game): void {
  const ctx = g.surface.ctx;
  const { x, y } = drawModalPanel(ctx, P_VOLUME.w, P_VOLUME.h, '选择卷');
  const s = g.state;

  CONTENT.volumes.forEach((v, i) => {
    const rx = x + 14;
    const ry = y + 58 + i * 68;
    const unlocked = s.unlockedVolumes.includes(v.id);
    const current = s.currentVolumeId === v.id;
    fillRoundRect(
      ctx,
      rx,
      ry,
      312,
      58,
      14,
      current ? 'rgba(24, 60, 100, 0.95)' : unlocked ? 'rgba(14, 30, 56, 0.92)' : 'rgba(10, 20, 40, 0.72)',
    );
    strokeRoundRect(
      ctx,
      rx,
      ry,
      312,
      58,
      14,
      current ? hexWithAlpha(COLOR.cyan, 0.8) : unlocked ? hexWithAlpha(COLOR.cyan, 0.28) : 'rgba(96, 130, 180, 0.18)',
      current ? 1.6 : 1,
    );
    drawText(ctx, v.title, rx + 16, ry + 20, 14, unlocked ? COLOR.text : COLOR.textFaint, 'left', true);
    drawText(
      ctx,
      current ? '当前所在卷' : unlocked ? '点击切换到这一卷' : '完成上一卷后解锁',
      rx + 16,
      ry + 41,
      10.5,
      current ? COLOR.cyan : unlocked ? COLOR.textDim : COLOR.textFaint,
      'left',
    );
    if (current) drawUiIcon(ctx, 'check', rx + 288, ry + 29, 9, COLOR.green);
    else if (unlocked) drawUiIcon(ctx, 'volume', rx + 288, ry + 29, 9, COLOR.cyan);
    else drawUiIcon(ctx, 'lock', rx + 288, ry + 29, 8, COLOR.textFaint);
  });

  VOLUME_TEASERS.forEach((t, j) => {
    const i = CONTENT.volumes.length + j;
    const rx = x + 14;
    const ry = y + 58 + i * 68;
    fillRoundRect(ctx, rx, ry, 312, 58, 14, 'rgba(8, 16, 32, 0.6)');
    strokeRoundRect(ctx, rx, ry, 312, 58, 14, 'rgba(96, 130, 180, 0.14)', 1);
    drawText(ctx, t.title, rx + 16, ry + 20, 14, COLOR.textFaint, 'left', true);
    drawText(ctx, t.note, rx + 16, ry + 41, 10.5, COLOR.textFaint, 'left');
    drawUiIcon(ctx, 'lock', rx + 288, ry + 29, 8, COLOR.textFaint);
  });

  const close = volumeHits()[CONTENT.volumes.length + VOLUME_TEASERS.length];
  drawButton(ctx, { label: '关闭', x: close.x, y: close.y, w: close.w, h: close.h, color: '#22405f', fontSize: 12.5 });
}

// ---------- 卡片详情 ----------

function drawCardDetail(g: Game, cardId: string): void {
  const ctx = g.surface.ctx;
  const card = CONTENT.getCard(cardId);
  if (!card) {
    g.closeModal();
    return;
  }
  const { x, y } = drawModalPanel(ctx, P_CARD.w, P_CARD.h, card.title, card.color);
  const progress = g.state.cards[card.id];
  const unlocked = !!progress?.unlocked;
  const complete = !!progress?.complete;

  const unlockText =
    card.unlock.type === 'item'
      ? `合成「${CONTENT.getItem(card.unlock.itemId)?.name ?? '目标物品'}」后解锁`
      : '进入本卷后解锁';
  drawText(ctx, unlocked ? card.subtitle : `未解锁 · ${unlockText}`, W / 2, y + 54, 11, unlocked ? COLOR.textDim : COLOR.orange, 'center');

  glowCircle(ctx, W / 2, y + 92, 52, card.color, unlocked ? 0.34 : 0.12);
  drawItemIcon(ctx, card.icon, W / 2, y + 92, 30, unlocked ? card.color : COLOR.textFaint, unlocked ? 1 : 0.32);
  if (!unlocked) drawUiIcon(ctx, 'lock', W / 2 + 26, y + 110, 9, COLOR.orange);

  for (let i = 0; i < 3; i++) {
    const shard = card.shards[i];
    if (!shard) continue;
    const rx = x + 18;
    const ry = y + 130 + i * 70;
    const has = unlocked && !!progress?.collected.includes(i);
    fillRoundRect(ctx, rx, ry, 304, 62, 12, has ? hexWithAlpha(card.color, 0.14) : 'rgba(12, 24, 48, 0.78)');
    strokeRoundRect(ctx, rx, ry, 304, 62, 12, has ? hexWithAlpha(card.color, 0.55) : 'rgba(96, 140, 200, 0.2)', 1);

    ctx.beginPath();
    ctx.arc(rx + 32, ry + 31, 19, 0, Math.PI * 2);
    ctx.fillStyle = has ? hexWithAlpha(card.color, 0.22) : 'rgba(40, 60, 92, 0.5)';
    ctx.fill();
    if (has) {
      drawItemIcon(ctx, shard.icon, rx + 32, ry + 31, 15, card.color, 1);
    } else {
      drawUiIcon(ctx, 'lock', rx + 32, ry + 31, 8, COLOR.textFaint);
    }

    drawText(ctx, unlocked ? shard.name : `碎片 ${i + 1}`, rx + 62, ry + 20, 12.5, has ? COLOR.text : COLOR.textDim, 'left', true);
    drawWrappedText(
      ctx,
      unlocked ? shard.desc : '解锁卡片后可见',
      rx + 62,
      ry + 38,
      224,
      9.8,
      has ? COLOR.textDim : COLOR.textFaint,
      12.5,
      'left',
      false,
      2,
    );
    if (has) drawUiIcon(ctx, 'check', rx + 284, ry + 31, 8, COLOR.green);
  }

  // 冗余碎片条
  const ry = y + 344;
  fillRoundRect(ctx, x + 18, ry, 304, 30, 15, 'rgba(20, 34, 60, 0.88)');
  strokeRoundRect(ctx, x + 18, ry, 304, 30, 15, hexWithAlpha(COLOR.gold, 0.28), 1);
  drawUiIcon(ctx, 'cards', x + 34, ry + 15, 8, COLOR.gold);
  drawText(ctx, '冗余碎片', x + 48, ry + 15, 11.5, COLOR.textDim, 'left');
  drawText(ctx, `×${progress?.redundant ?? 0}`, x + 308, ry + 15, 13, COLOR.gold, 'right', true);

  const can = unlocked && canSynthRedundant(progress, BALANCE);
  const btn = cardHits(card.id)[0];
  const label = !unlocked
    ? '解锁后可合成'
    : can
      ? `冗余合成（消耗 ${BALANCE.cardSynthRedundantCost} 冗余）`
      : complete
        ? '卡片已集齐'
        : `冗余碎片不足（需 ${BALANCE.cardSynthRedundantCost}）`;
  drawButton(ctx, { label, x: btn.x, y: btn.y, w: btn.w, h: btn.h, color: COLOR.goldDeep, disabled: !can, fontSize: 13 });

  const close = cardHits(card.id)[1];
  drawButton(ctx, { label: '关闭', x: close.x, y: close.y, w: close.w, h: close.h, color: '#22405f', fontSize: 12.5 });
}

// ---------- 重置确认 ----------

function drawResetConfirm(g: Game): void {
  const ctx = g.surface.ctx;
  const { x, y } = drawModalPanel(ctx, P_RESET.w, P_RESET.h, '重置棋盘', COLOR.orange);
  drawText(ctx, '将清空当前棋盘并恢复初始布局。', W / 2, y + 78, 12.5, COLOR.text, 'center');
  drawText(ctx, '任务、卡片与世界树进度会保留；', W / 2, y + 102, 12, COLOR.textDim, 'center');
  drawText(ctx, '已消耗的能量与资源不返还。', W / 2, y + 122, 12, COLOR.orange, 'center');

  const [confirmBtn, cancelBtn] = resetHits();
  drawButton(ctx, { label: '确认重置', x: confirmBtn.x, y: confirmBtn.y, w: confirmBtn.w, h: confirmBtn.h, color: COLOR.red, fontSize: 13 });
  drawButton(ctx, { label: '取消', x: cancelBtn.x, y: cancelBtn.y, w: cancelBtn.w, h: cancelBtn.h, color: '#22405f', fontSize: 13 });
}

// ---------- 总结 ----------

function drawSummary(g: Game, title: string, lines: string[]): void {
  const ctx = g.surface.ctx;
  const { x, y } = drawModalPanel(ctx, P_SUMMARY.w, P_SUMMARY.h, title, COLOR.gold);
  let cy = y + 68;
  const bottom = y + P_SUMMARY.h - 82;
  for (const line of lines) {
    if (cy > bottom) break;
    const used = drawWrappedText(ctx, line, W / 2, cy, 280, 12.5, COLOR.text, 19, 'center', false, 4);
    cy += used + 8;
  }
  const btn = summaryHits()[0];
  drawButton(ctx, { label: '继续漫步', x: btn.x, y: btn.y, w: btn.w, h: btn.h, color: COLOR.cyanDeep, fontSize: 13.5 });
}

// ---------- 世界树信息 ----------

function drawTreeInfo(g: Game, now: number): void {
  const ctx = g.surface.ctx;
  const { x, y } = drawModalPanel(ctx, P_TREE.w, P_TREE.h, '世界树', COLOR.green);
  void x;
  const stage = g.state.worldTreeStage;
  const info = treeStageInfo(stage);
  glowCircle(ctx, W / 2, y + 108, 74, COLOR.green, 0.18);
  drawWorldTree(ctx, stage, W / 2, y + 120, 64, now);
  drawText(ctx, `第 ${stage} 阶段 · ${info.name}`, W / 2, y + 184, 13.5, COLOR.green, 'center', true);
  drawWrappedText(ctx, info.desc, W / 2, y + 210, 268, 11.5, COLOR.textDim, 17, 'center', false, 3);
  drawText(ctx, '完成小卷与整卷会推动世界树持续生长', W / 2, y + 258, 10.5, COLOR.textFaint, 'center');
  const btn = treeHits()[0];
  drawButton(ctx, { label: '知道了', x: btn.x, y: btn.y, w: btn.w, h: btn.h, color: '#22405f', fontSize: 12.5 });
}
