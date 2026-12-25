import { CARDS, CARDS_BY_RARITY, CARD_MAP, DRAW_BASE_COST, LEVEL_MULTIPLIER, RARITIES, RARITY_ORDER } from './content';
import { addCurrency, calcDismantleValue as dismantleValueOf, getModifiers, spend } from './economy';
import { nextRandom, randomInt } from './rng';
import type { CardDef, CardStack, GameState, Rarity, Result } from './types';

export function cardPower(def: CardDef, level: number): number {
  return Math.round(def.power * (LEVEL_MULTIPLIER[level - 1] ?? 1));
}

export function drawCardCost(state: GameState): number {
  const mods = getModifiers(state);
  return Math.max(1, Math.round(DRAW_BASE_COST * (1 - mods.drawDiscount)));
}

export interface DrawnCard {
  id: string;
  rarity: Rarity;
  isPity: boolean;
}

export interface DrawOutcome {
  cards: DrawnCard[];
  cost: number;
  refund: number;
  netCost: number;
}

function rollRarity(state: GameState, forcedHigh: boolean, boost: number): Rarity {
  const weights: Record<Rarity, number> = {
    N: RARITIES.N.weight,
    R: RARITIES.R.weight,
    SR: RARITIES.SR.weight + boost,
    SSR: RARITIES.SSR.weight + boost * 0.5,
  };
  if (forcedHigh) {
    weights.N = 0;
    weights.R = 0;
  }
  const total = RARITY_ORDER.reduce((s, r) => s + weights[r], 0);
  let roll = nextRandom(state) * total;
  for (const rarity of RARITY_ORDER) {
    roll -= weights[rarity];
    if (roll < 0) return rarity;
  }
  return 'N';
}

export function grantCard(state: GameState, cardId: string, level = 1, count = 1): void {
  const key = `${cardId}:${level}`;
  state.owned[key] = (state.owned[key] ?? 0) + count;
}

/** 全部持有忆叶按当前加成全部分解可换得的星尘总额 */
export function liquidationValue(state: GameState): number {
  let total = 0;
  for (const [key, count] of Object.entries(state.owned)) {
    const [cardId, levelStr] = key.split(':');
    const level = Number(levelStr);
    if (!CARD_MAP[cardId] || !Number.isFinite(level)) continue;
    total += dismantleValueOf(state, cardId, level) * count;
  }
  return total;
}

/**
 * 破产保护「曦木的怜悯」：当星尘与全部忆叶的分解价值加起来都不足以支付一次采摘时，
 * 允许免费采摘 1 片，避免玩家陷入无任何操作可做的死局。
 */
export function canEmergencyDraw(state: GameState): boolean {
  return state.currencies.stardust + liquidationValue(state) < drawCardCost(state);
}

function performDraws(state: GameState, count: number, cost: number): DrawOutcome {
  const mods = getModifiers(state);
  const cards: DrawnCard[] = [];
  for (let i = 0; i < count; i++) {
    const forcedHigh = state.pity >= mods.pityThreshold - 1;
    const rarity = rollRarity(state, forcedHigh, mods.rarityBoost);
    const pool = CARDS_BY_RARITY[rarity];
    const def = pool[randomInt(state, pool.length)];
    grantCard(state, def.id, 1, 1);
    if (rarity === 'SR' || rarity === 'SSR') {
      state.pity = 0;
    } else {
      state.pity += 1;
    }
    state.stats.draws += 1;
    cards.push({ id: def.id, rarity, isPity: forcedHigh });
  }
  const refund = mods.drawRefund * count;
  if (refund > 0) addCurrency(state, { stardust: refund });
  return { cards, cost, refund, netCost: cost - refund };
}

/**
 * 采摘 1~N 片忆叶。
 * 保底规则：连续 (pityThreshold - 1) 次未出史诗及以上时，下一次必出史诗及以上。
 */
export function drawCards(state: GameState, count = 1): Result<DrawOutcome> {
  if (!Number.isInteger(count) || count < 1 || count > 10) return { ok: false, reason: '无效的采摘次数' };
  const cost = drawCardCost(state) * count;
  if (state.currencies.stardust < cost) return { ok: false, reason: '星尘不足' };
  spend(state, { stardust: cost });
  return { ok: true, value: performDraws(state, count, cost) };
}

/** 免费采摘 1 片（仅在触发破产保护时可用） */
export function emergencyDrawCards(state: GameState): Result<DrawOutcome> {
  if (!canEmergencyDraw(state)) return { ok: false, reason: '尚有足够的星尘或忆叶，无需怜悯' };
  return { ok: true, value: performDraws(state, 1, 0) };
}

/** 按卡片定义汇总持有情况（跨等级） */
export function collectStacks(state: GameState): CardStack[] {
  const stacks: CardStack[] = [];
  for (const def of CARDS) {
    for (let level = 1; level <= 3; level++) {
      const key = `${def.id}:${level}`;
      const count = state.owned[key] ?? 0;
      if (count <= 0) continue;
      stacks.push({
        key,
        id: def.id,
        level,
        count,
        def,
        power: cardPower(def, level),
        nextPower: level < 3 ? cardPower(def, level + 1) : null,
      });
    }
  }
  const rarityRank: Record<Rarity, number> = { SSR: 3, SR: 2, R: 1, N: 0 };
  stacks.sort((a, b) => {
    if (rarityRank[a.def.rarity] !== rarityRank[b.def.rarity]) return rarityRank[b.def.rarity] - rarityRank[a.def.rarity];
    if (a.def.school !== b.def.school) return a.def.school.localeCompare(b.def.school);
    if (a.id !== b.id) return a.id.localeCompare(b.id);
    return b.level - a.level;
  });
  return stacks;
}

export interface CardSummary {
  def: CardDef;
  levels: Array<{ level: number; count: number; power: number }>;
  total: number;
  bestLevel: number;
  bestPower: number;
  distinctLevels: number;
}

/** 全部 16 种忆叶的持有摘要（含未持有的，便于图鉴展示） */
export function collectAllCards(state: GameState): CardSummary[] {
  const rarityRank: Record<Rarity, number> = { SSR: 3, SR: 2, R: 1, N: 0 };
  const schoolRank: Record<string, number> = { sprout: 0, flame: 1, dew: 2, snow: 3 };
  return CARDS.map((def) => {
    const levels: Array<{ level: number; count: number; power: number }> = [];
    let total = 0;
    let bestLevel = 0;
    for (let level = 1; level <= 3; level++) {
      const count = state.owned[`${def.id}:${level}`] ?? 0;
      if (count > 0) {
        levels.push({ level, count, power: cardPower(def, level) });
        total += count;
        bestLevel = Math.max(bestLevel, level);
      }
    }
    return {
      def,
      levels,
      total,
      bestLevel,
      bestPower: bestLevel > 0 ? cardPower(def, bestLevel) : 0,
      distinctLevels: levels.length,
    };
  }).sort((a, b) => {
    if (rarityRank[a.def.rarity] !== rarityRank[b.def.rarity]) return rarityRank[b.def.rarity] - rarityRank[a.def.rarity];
    if (schoolRank[a.def.school] !== schoolRank[b.def.school]) return schoolRank[a.def.school] - schoolRank[b.def.school];
    return a.def.id.localeCompare(b.def.id);
  });
}

export function getCardDef(id: string): CardDef | undefined {
  return CARD_MAP[id];
}
