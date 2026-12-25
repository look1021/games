import { LEVEL_MULTIPLIER, QUEST_MAP, RARITIES, TREE_NODE_MAP, TREE_NODES } from './content';
import { CARD_MAP } from './content';
import type { GameState, Modifiers, QuestDef, Result } from './types';

export interface Reward {
  stardust: number;
  dew: number;
}

export function addCurrency(state: GameState, delta: Partial<{ stardust: number; dew: number }>): void {
  if (delta.stardust) state.currencies.stardust = Math.max(0, state.currencies.stardust + delta.stardust);
  if (delta.dew) state.currencies.dew = Math.max(0, state.currencies.dew + delta.dew);
}

export function canAfford(state: GameState, cost: Partial<{ stardust: number; dew: number }>): boolean {
  return state.currencies.stardust >= (cost.stardust ?? 0) && state.currencies.dew >= (cost.dew ?? 0);
}

export function spend(state: GameState, cost: Partial<{ stardust: number; dew: number }>): boolean {
  if (!canAfford(state, cost)) return false;
  state.currencies.stardust -= cost.stardust ?? 0;
  state.currencies.dew -= cost.dew ?? 0;
  return true;
}

/** 由已解锁世界树节点汇总得到的加成 */
export function getModifiers(state: GameState): Modifiers {
  const acc: Modifiers = {
    questGoldBonus: 0,
    questDewBonus: 0,
    dismantleBonus: 0,
    drawDiscount: 0,
    rarityBoost: 0,
    pityThreshold: 10,
    mergeDiscount: 0,
    drawRefund: 0,
  };
  for (const nodeId of state.unlockedNodes) {
    const node = TREE_NODE_MAP[nodeId];
    if (!node) continue;
    const e = node.effects;
    acc.questGoldBonus += e.questGoldBonus ?? 0;
    acc.questDewBonus += e.questDewBonus ?? 0;
    acc.dismantleBonus += e.dismantleBonus ?? 0;
    acc.drawDiscount += e.drawDiscount ?? 0;
    acc.rarityBoost += e.rarityBoost ?? 0;
    acc.pityThreshold += e.pityDelta ?? 0;
    acc.mergeDiscount += e.mergeDiscount ?? 0;
    acc.drawRefund += e.drawRefund ?? 0;
  }
  // 上限保护：折扣不超过 60%，保底不低于 5
  acc.drawDiscount = Math.min(0.6, acc.drawDiscount);
  acc.mergeDiscount = Math.min(0.6, acc.mergeDiscount);
  acc.pityThreshold = Math.max(5, acc.pityThreshold);
  return acc;
}

/** 任务奖励（应用世界树加成后四舍五入） */
export function calcQuestReward(state: GameState, quest: QuestDef): Reward {
  const mods = getModifiers(state);
  return {
    stardust: Math.round((quest.reward.stardust ?? 0) * (1 + mods.questGoldBonus)),
    dew: Math.round((quest.reward.dew ?? 0) * (1 + mods.questDewBonus)),
  };
}

/** 分解忆叶可获得的星尘（每张） */
export function calcDismantleValue(state: GameState, cardId: string, level: number): number {
  const def = CARD_MAP[cardId];
  if (!def) return 0;
  const mods = getModifiers(state);
  const base = RARITIES[def.rarity].value;
  const lvMul = LEVEL_MULTIPLIER[level - 1] ?? 0;
  return Math.max(1, Math.round(base * lvMul * (1 + mods.dismantleBonus)));
}

export interface DismantleOutcome {
  stardust: number;
  count: number;
  cardId: string;
  level: number;
}

export function dismantleCard(state: GameState, cardId: string, level: number, count = 1): Result<DismantleOutcome> {
  if (!CARD_MAP[cardId]) return { ok: false, reason: '未知的忆叶' };
  if (!Number.isInteger(level) || level < 1 || level > 3) return { ok: false, reason: '无效的等级' };
  if (!Number.isInteger(count) || count < 1) return { ok: false, reason: '无效的数量' };
  const key = `${cardId}:${level}`;
  const owned = state.owned[key] ?? 0;
  if (owned < count) return { ok: false, reason: '忆叶数量不足' };

  const each = calcDismantleValue(state, cardId, level);
  const total = each * count;
  state.owned[key] = owned - count;
  if (state.owned[key] <= 0) delete state.owned[key];
  addCurrency(state, { stardust: total });
  state.stats.dismantles += count;
  state.stats.totalStardustEarned += total;
  return { ok: true, value: { stardust: total, count, cardId, level } };
}

/** 汇总已解锁节点数量（不含根脉，供任务判定） */
export function unlockedBranchNodes(state: GameState): number {
  return state.unlockedNodes.filter((id) => id !== 'root' && TREE_NODE_MAP[id]).length;
}

export function totalTreeNodes(): number {
  return TREE_NODES.length;
}

export function getClaimedQuests(state: GameState): QuestDef[] {
  return state.claimedQuests.map((id) => QUEST_MAP[id]).filter(Boolean);
}
