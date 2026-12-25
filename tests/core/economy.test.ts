import { describe, expect, it } from 'vitest';
import {
  Core,
  PITY_BASE,
  addCurrency,
  calcDismantleValue,
  calcQuestReward,
  getModifiers,
  grantCard,
  nextRandom,
  QUESTS,
  RARITIES,
  TREE_NODE_MAP,
} from '../../src/core';

function withMoney(core: Core, stardust = 100000, dew = 100000): Core {
  core.state.currencies.stardust = stardust;
  core.state.currencies.dew = dew;
  return core;
}

describe('rng', () => {
  it('同一 seed 产生相同序列，且落在 [0,1)', () => {
    const a = { rngSeed: 12345 };
    const b = { rngSeed: 12345 };
    const seqA = Array.from({ length: 20 }, () => nextRandom(a));
    const seqB = Array.from({ length: 20 }, () => nextRandom(b));
    expect(seqA).toEqual(seqB);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(new Set(seqA).size).toBeGreaterThan(10);
  });
});

describe('economy · 经济与加成', () => {
  it('新游戏初始资源与开局忆叶', () => {
    const core = Core.newGame(1000, 7);
    expect(core.state.currencies).toEqual({ stardust: 45, dew: 15 });
    expect(core.state.owned['n_sprout:1']).toBe(2);
    expect(core.state.unlockedNodes).toEqual(['root']);
    expect(core.restoration().percent).toBe(Math.floor((1 / 11) * 100));
  });

  it('世界树加成叠加并受上限约束', () => {
    const core = Core.newGame(0, 1);
    core.state.unlockedNodes = ['root', 'sprout1', 'dew2'];
    expect(getModifiers(core.state).questGoldBonus).toBeCloseTo(0.25);
    expect(getModifiers(core.state).questDewBonus).toBeCloseTo(0.5);
    core.state.unlockedNodes = ['root', 'flame1'];
    expect(getModifiers(core.state).drawDiscount).toBeCloseTo(0.15);
    expect(TREE_NODE_MAP.flame1.effects.drawDiscount).toBe(0.15);
  });

  it('任务奖励受世界树加成影响并四舍五入', () => {
    const core = Core.newGame(0, 1);
    const q = QUESTS[0];
    expect(calcQuestReward(core.state, q)).toEqual({ stardust: 20, dew: 5 });
    core.state.unlockedNodes = ['root', 'sprout1', 'dew2'];
    const boosted = calcQuestReward(core.state, q);
    expect(boosted.stardust).toBe(Math.round(20 * 1.25));
    expect(boosted.dew).toBe(Math.round(5 * 1.5));
  });

  it('分解价值随稀有度、等级与丰饶之枝变化', () => {
    const core = Core.newGame(0, 1);
    const baseN = RARITIES.N.value;
    expect(calcDismantleValue(core.state, 'n_sprout', 1)).toBe(baseN);
    expect(calcDismantleValue(core.state, 'n_sprout', 3)).toBe(Math.round(baseN * 2.5));
    expect(calcDismantleValue(core.state, 'ssr_snow', 1)).toBe(RARITIES.SSR.value);
    core.state.unlockedNodes = ['root', 'sprout1', 'sprout2'];
    expect(calcDismantleValue(core.state, 'ssr_snow', 1)).toBe(Math.round(RARITIES.SSR.value * 1.5));
  });

  it('分解会移除忆叶并发放星尘，数量不足时失败', () => {
    const core = Core.newGame(0, 1);
    const baseN = RARITIES.N.value;
    addCurrency(core.state, { stardust: 0 });
    const before = core.state.currencies.stardust;
    const res = core.dismantle('n_sprout', 1, 1);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.stardust).toBe(baseN);
      expect(core.state.currencies.stardust).toBe(before + baseN);
    }
    expect(core.state.owned['n_sprout:1']).toBe(1);

    const fail = core.dismantle('n_sprout', 1, 5);
    expect(fail.ok).toBe(false);
    expect(core.dismantle('not_a_card', 1, 1).ok).toBe(false);
    expect(core.dismantle('n_sprout', 9, 1).ok).toBe(false);
  });

  it('未知卡牌与非法参数被拒绝', () => {
    const core = withMoney(Core.newGame(0, 1));
    grantCard(core.state, 'r_flame', 1, 1);
    expect(core.dismantle('nope', 1, 0).ok).toBe(false);
    expect(core.dismantle('r_flame', 1, 0).ok).toBe(false);
    expect(core.dismantle('r_flame', 1, 1).ok).toBe(true);
  });

  it('保底阈值基于基础值 10', () => {
    expect(PITY_BASE).toBe(10);
  });
});
