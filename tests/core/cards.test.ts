import { describe, expect, it } from 'vitest';
import {
  CARDS,
  CARD_MAP,
  Core,
  DRAW_BASE_COST,
  canEmergencyDraw,
  drawCardCost,
  emergencyDrawCards,
  liquidationValue,
} from '../../src/core';

function rich(seed = 42): Core {
  const core = Core.newGame(0, seed);
  core.state.currencies.stardust = 1_000_000;
  core.state.currencies.dew = 1_000_000;
  return core;
}

describe('cards · 采摘与卡册', () => {
  it('初始采摘费用为 20 星尘，星尘不足时失败', () => {
    const core = Core.newGame(0, 1);
    expect(drawCardCost(core.state)).toBe(DRAW_BASE_COST);
    core.state.currencies.stardust = 19;
    const fail = core.draw(1);
    expect(fail.ok).toBe(false);
    if (!fail.ok) expect(fail.reason).toContain('星尘不足');
    expect(core.state.stats.draws).toBe(0);
  });

  it('采摘扣除星尘、记录统计并发放忆叶', () => {
    const core = Core.newGame(0, 1);
    const res = core.draw(1);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.cards).toHaveLength(1);
      expect(res.value.cost).toBe(20);
      expect(res.value.refund).toBe(0);
      expect(res.value.netCost).toBe(20);
      expect(core.state.currencies.stardust).toBe(25);
      const drawn = res.value.cards[0];
      expect(CARD_MAP[drawn.id]).toBeTruthy();
      expect(core.state.owned[`${drawn.id}:1`] ?? 0).toBeGreaterThanOrEqual(1);
    }
    expect(core.state.stats.draws).toBe(1);
  });

  it('同一 seed 的采摘结果可复现', () => {
    const a = rich(2024);
    const b = rich(2024);
    const seqA = [a.draw(10), a.draw(10)];
    const seqB = [b.draw(10), b.draw(10)];
    expect(JSON.stringify(seqA)).toBe(JSON.stringify(seqB));
  });

  it('十连采摘最多 10 次，超出或非法次数被拒绝', () => {
    const core = rich();
    expect(core.draw(0).ok).toBe(false);
    expect(core.draw(11).ok).toBe(false);
    expect(core.draw(1.5).ok).toBe(false);
    expect(core.draw(10).ok).toBe(true);
    expect(core.state.stats.draws).toBe(10);
  });

  it('10 次采摘内必出史诗及以上（保底）', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const core = rich(seed);
      const rarities: string[] = [];
      for (let i = 0; i < 10; i++) {
        const res = core.draw(1);
        if (res.ok) rarities.push(res.value.cards[0].rarity);
      }
      const highIndex = rarities.findIndex((r) => r === 'SR' || r === 'SSR');
      expect(highIndex, `seed=${seed} 10 次内未触发史诗保底: ${rarities.join(',')}`).toBeGreaterThanOrEqual(0);
    }
  });

  it('保底计数在出史诗后清零，未出时递增', () => {
    const core = rich(9);
    let sawLow = false;
    for (let i = 0; i < 40; i++) {
      const before = core.state.pity;
      const res = core.draw(1);
      expect(res.ok).toBe(true);
      if (!res.ok) break;
      const rarity = res.value.cards[0].rarity;
      if (rarity === 'SR' || rarity === 'SSR') {
        expect(core.state.pity).toBe(0);
      } else {
        expect(core.state.pity).toBe(before + 1);
        sawLow = true;
      }
      expect(core.state.pity).toBeLessThan(10);
    }
    expect(sawLow).toBe(true);
  });

  it('星辉引力提高史诗与传说的权重，十连祈愿把保底降到 8 次', () => {
    const core = rich(3);
    core.state.unlockedNodes = ['root', 'flame1', 'flame2', 'flame3'];
    expect(core.mods().pityThreshold).toBe(8);
    expect(drawCardCost(core.state)).toBe(Math.round(20 * 0.85));
    expect(core.mods().rarityBoost).toBe(4);

    for (let seed = 1; seed <= 15; seed++) {
      const c = rich(seed);
      c.state.unlockedNodes = ['root', 'flame1', 'flame2', 'flame3'];
      let high = Infinity;
      for (let i = 0; i < 8; i++) {
        const res = c.draw(1);
        if (!res.ok) break;
        if (res.value.cards[0].rarity === 'SR' || res.value.cards[0].rarity === 'SSR') {
          high = i;
          break;
        }
      }
      expect(high, `seed=${seed} 8 次内未触发保底`).toBeLessThan(8);
    }
  });

  it('静雪之守与雪藏厚积在每次采摘后返还星尘', () => {
    const core = rich(5);
    core.state.unlockedNodes = ['root', 'snow1', 'snow2'];
    const before = core.state.currencies.stardust;
    const res = core.draw(3);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.cost).toBe(60);
      expect(res.value.refund).toBe(15);
      expect(res.value.netCost).toBe(45);
    }
    expect(core.state.currencies.stardust).toBe(before - 45);
  });

  it('卡册汇总持有情况并区分等级数量', () => {
    const core = Core.newGame(0, 1);
    core.state.owned = { 'n_sprout:1': 3, 'n_sprout:2': 1, 'ssr_snow:1': 1, 'r_flame:1': 2 };
    const cards = core.cards();
    expect(cards).toHaveLength(CARDS.length);
    const sprout = cards.find((c) => c.def.id === 'n_sprout')!;
    expect(sprout.total).toBe(4);
    expect(sprout.bestLevel).toBe(2);
    expect(sprout.bestPower).toBe(Math.round(10 * 1.6));
    expect(sprout.levels).toEqual([
      { level: 1, count: 3, power: 10 },
      { level: 2, count: 1, power: 16 },
    ]);
    // 排序：SSR 在前
    expect(cards[0].def.rarity).toBe('SSR');
    // 未持有的卡也返回（图鉴）
    expect(cards.filter((c) => c.total === 0).length).toBe(CARDS.length - 3);
  });

  it('破产保护「曦木的怜悯」：星尘与全部忆叶分解价值不足一次采摘时可免费采摘', () => {
    const core = Core.newGame(0, 5);
    // 初始 45 星尘 + 2 片初芽价值，不触发
    expect(liquidationValue(core.state)).toBeGreaterThan(0);
    expect(canEmergencyDraw(core.state)).toBe(false);
    expect(core.emergencyDraw().ok).toBe(false);

    // 将资源与忆叶耗尽，仅剩 1 片 1 级普通忆叶
    core.state.currencies.stardust = 0;
    core.state.owned = { 'n_sprout:1': 1 };
    expect(liquidationValue(core.state)).toBe(6);
    expect(canEmergencyDraw(core.state)).toBe(true);
    const before = core.state.stats.draws;
    const res = emergencyDrawCards(core.state);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.cost).toBe(0);
      expect(res.value.cards).toHaveLength(1);
    }
    expect(core.state.currencies.stardust).toBeGreaterThanOrEqual(0);
    expect(core.state.stats.draws).toBe(before + 1);
    // 抽到新忆叶后，除非仍然资不抵债，否则不应继续免费
    if (!canEmergencyDraw(core.state)) expect(emergencyDrawCards(core.state).ok).toBe(false);
  });
});
