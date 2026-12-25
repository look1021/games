import { describe, expect, it } from 'vitest';
import { Core, TREE_NODES } from '../../src/core';

function rich(): Core {
  const core = Core.newGame(0, 1);
  core.state.currencies.stardust = 10000;
  core.state.currencies.dew = 10000;
  return core;
}

describe('worldTree · 世界树', () => {
  it('节点前置条件：未满足时被标记为 blocked 且不能解锁', () => {
    const core = Core.newGame(0, 1);
    const status = core.nodeStatus('flame2');
    expect(status.status).toBe('blocked');
    expect(status.missingRequires).toEqual(['flame1']);
    const res = core.unlockNode('flame2');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toContain('炽愿之火');
  });

  it('根脉默认已唤醒，不能重复解锁', () => {
    const core = Core.newGame(0, 1);
    expect(core.nodeStatus('root').status).toBe('unlocked');
    expect(core.unlockNode('root').ok).toBe(false);
  });

  it('资源不足时不能解锁，解锁后扣除资源并提升复苏度', () => {
    const core = Core.newGame(0, 1);
    core.state.currencies.stardust = 10;
    const poor = core.unlockNode('sprout1');
    expect(poor.ok).toBe(false);
    if (!poor.ok) expect(poor.reason).toContain('星尘 25');

    core.state.currencies.stardust = 100;
    const res = core.unlockNode('sprout1');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.restorationPercent).toBe(Math.floor((2 / TREE_NODES.length) * 100));
    }
    expect(core.state.currencies.stardust).toBe(75);
    expect(core.state.unlockedNodes).toContain('sprout1');
    expect(core.unlockNode('sprout1').ok).toBe(false);
  });

  it('灵露消耗节点正确扣除灵露', () => {
    const core = rich();
    expect(core.unlockNode('flame1').ok).toBe(true);
    const res = core.unlockNode('flame2');
    expect(res.ok).toBe(true);
    expect(core.state.currencies.dew).toBe(10000 - 20);
    expect(core.state.unlockedNodes).toContain('flame2');
  });

  it('项链式前置：冠冕需要四条枝干全部完成', () => {
    const core = rich();
    const tryCrown = core.unlockNode('crown');
    expect(tryCrown.ok).toBe(false);
    if (!tryCrown.ok) expect(tryCrown.reason).toContain('需要先唤醒');

    for (const id of ['sprout1', 'sprout2', 'flame1', 'flame2', 'flame3', 'dew1', 'dew2', 'snow1', 'snow2']) {
      expect(core.unlockNode(id).ok, `解锁 ${id} 失败`).toBe(true);
    }
    expect(core.nodeStatus('crown').status).toBe('available');
    const crown = core.unlockNode('crown');
    expect(crown.ok).toBe(true);
    expect(core.restoration()).toEqual({ percent: 100, unlocked: TREE_NODES.length, total: TREE_NODES.length });
    expect(core.shouldPlayEnding()).toBe(true);
    core.markEndingSeen();
    expect(core.shouldPlayEnding()).toBe(false);
  });

  it('不存在的节点会失败而不是抛错', () => {
    const core = rich();
    expect(core.unlockNode('not_a_node').ok).toBe(false);
  });
});
