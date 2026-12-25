import { CARD_MAP, MAX_CARD_LEVEL, MERGE_BASE_COST } from './content';
import { cardPower } from './cards';
import { getModifiers, spend } from './economy';
import type { GameState, Result } from './types';

export function mergeCost(state: GameState, level: number): number {
  if (level < 1 || level >= MAX_CARD_LEVEL) return 0;
  const mods = getModifiers(state);
  return Math.max(1, Math.round((MERGE_BASE_COST[level] ?? 0) * (1 - mods.mergeDiscount)));
}

export interface MergeOutcome {
  cardId: string;
  fromLevel: number;
  toLevel: number;
  cost: number;
  powerBefore: number;
  powerAfter: number;
}

export function canMerge(state: GameState, cardId: string, level: number): { ok: boolean; reason?: string; cost: number } {
  if (!CARD_MAP[cardId]) return { ok: false, reason: '未知的忆叶', cost: 0 };
  if (!Number.isInteger(level) || level < 1 || level >= MAX_CARD_LEVEL) {
    return { ok: false, reason: '已是最高等级', cost: 0 };
  }
  const cost = mergeCost(state, level);
  const owned = state.owned[`${cardId}:${level}`] ?? 0;
  if (owned < 2) return { ok: false, reason: '需要 2 片同名同级的忆叶', cost };
  if (state.currencies.dew < cost) return { ok: false, reason: '灵露不足', cost };
  return { ok: true, cost };
}

/** 合成升阶：消耗 2 片同名同级忆叶 + 灵露，得到 1 片更高一级的忆叶。 */
export function mergeCard(state: GameState, cardId: string, level: number): Result<MergeOutcome> {
  const check = canMerge(state, cardId, level);
  if (!check.ok) return { ok: false, reason: check.reason ?? '无法合成' };

  const fromKey = `${cardId}:${level}`;
  const toKey = `${cardId}:${level + 1}`;
  spend(state, { dew: check.cost });
  state.owned[fromKey] = (state.owned[fromKey] ?? 0) - 2;
  if (state.owned[fromKey] <= 0) delete state.owned[fromKey];
  state.owned[toKey] = (state.owned[toKey] ?? 0) + 1;
  state.stats.merges += 1;

  const def = CARD_MAP[cardId];
  return {
    ok: true,
    value: {
      cardId,
      fromLevel: level,
      toLevel: level + 1,
      cost: check.cost,
      powerBefore: cardPower(def, level),
      powerAfter: cardPower(def, level + 1),
    },
  };
}
