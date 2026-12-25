import { describe, expect, it } from 'vitest';
import { Core, MERGE_BASE_COST, grantCard } from '../../src/core';

function rich(seed = 1): Core {
  const core = Core.newGame(0, seed);
  core.state.currencies.stardust = 10000;
  core.state.currencies.dew = 10000;
  return core;
}

describe('merge · 合成升阶', () => {
  it('合成需要 2 片同名同级忆叶与灵露', () => {
    const core = Core.newGame(0, 1);
    // 开局有 2 片初芽，灵露 15，可合成
    expect(core.mergeCost(1)).toBe(MERGE_BASE_COST[1]);
    const res = core.merge('n_sprout', 1);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.toLevel).toBe(2);
      expect(res.value.cost).toBe(12);
      expect(res.value.powerBefore).toBe(10);
      expect(res.value.powerAfter).toBe(16);
    }
    expect(core.state.owned['n_sprout:1']).toBeUndefined();
    expect(core.state.owned['n_sprout:2']).toBe(1);
    expect(core.state.currencies.dew).toBe(3);
    expect(core.state.stats.merges).toBe(1);
  });

  it('数量不足、灵露不足、已是最高级时给出明确原因', () => {
    const core = Core.newGame(0, 1);
    grantCard(core.state, 'r_dew', 1, 1);
    const lowCount = core.merge('r_dew', 1);
    expect(lowCount.ok).toBe(false);
    if (!lowCount.ok) expect(lowCount.reason).toContain('2 片');

    grantCard(core.state, 'r_dew', 1, 1);
    core.state.currencies.dew = 11;
    const lowDew = core.merge('r_dew', 1);
    expect(lowDew.ok).toBe(false);
    if (!lowDew.ok) expect(lowDew.reason).toContain('灵露不足');

    core.state.currencies.dew = 1000;
    grantCard(core.state, 'r_dew', 3, 2);
    const maxed = core.merge('r_dew', 3);
    expect(maxed.ok).toBe(false);
    if (!maxed.ok) expect(maxed.reason).toContain('最高等级');

    expect(core.merge('ghost', 1).ok).toBe(false);
  });

  it('可连续合成至 3 级（需要 4 片 1 级）', () => {
    const core = rich();
    grantCard(core.state, 'sr_flame', 1, 4);
    const r1 = core.merge('sr_flame', 1);
    const r2 = core.merge('sr_flame', 1);
    expect(r1.ok && r2.ok).toBe(true);
    expect(core.state.owned['sr_flame:2']).toBe(2);
    const r3 = core.merge('sr_flame', 2);
    expect(r3.ok).toBe(true);
    if (r3.ok) expect(r3.value.powerAfter).toBe(Math.round(64 * 2.5));
    expect(core.state.owned['sr_flame:3']).toBe(1);
    expect(core.state.stats.merges).toBe(3);
  });

  it('甘露之赐使合成灵露消耗 -25%', () => {
    const core = rich();
    core.state.unlockedNodes = ['root', 'dew1'];
    expect(core.mergeCost(1)).toBe(Math.round(12 * 0.75));
    expect(core.mergeCost(2)).toBe(Math.round(24 * 0.75));
    expect(core.mergeCost(3)).toBe(0);
    const before = core.state.currencies.dew;
    const res = core.merge('n_sprout', 1);
    expect(res.ok).toBe(true);
    expect(core.state.currencies.dew).toBe(before - Math.round(12 * 0.75));
  });

  it('canMerge 与 merge 结果一致', () => {
    const core = Core.newGame(0, 1);
    const check = core.canMerge('n_sprout', 1);
    expect(check.ok).toBe(true);
    expect(check.cost).toBe(12);
    expect(core.canMerge('n_sprout', 2).ok).toBe(false);
  });
});
