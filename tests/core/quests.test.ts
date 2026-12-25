import { describe, expect, it } from 'vitest';
import { Core, QUESTS, getRestoration, QUESTS as ALL_QUESTS } from '../../src/core';

function rich(seed = 1): Core {
  const core = Core.newGame(0, seed);
  core.state.currencies.stardust = 10000;
  core.state.currencies.dew = 10000;
  return core;
}

describe('quests · 主线任务', () => {
  it('任务按顺序解锁，初始只有第一个任务可进行', () => {
    const core = Core.newGame(0, 1);
    const views = core.quests();
    expect(views[0].status).toBe('active');
    expect(views[0].progress).toBe(0);
    expect(views[0].target).toBe(1);
    for (let i = 1; i < views.length; i++) expect(views[i].status).toBe('locked');
    expect(views[0].def.id).toBe('q_draw1');
  });

  it('未完成或未解锁的任务不可领取，完成后可领取且奖励只发一次', () => {
    const core = Core.newGame(0, 1);
    expect(core.claimQuest('q_draw1').ok).toBe(false);
    expect(core.claimQuest('q_node1').ok).toBe(false);
    expect(core.claimQuest('no_such_quest').ok).toBe(false);

    const draw = core.draw(1);
    expect(draw.ok).toBe(true);
    expect(core.quests()[0].status).toBe('claimable');
    const beforeStardust = core.state.currencies.stardust;
    const beforeDew = core.state.currencies.dew;
    const res = core.claimQuest('q_draw1');
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value).toEqual({ questId: 'q_draw1', stardust: 20, dew: 5 });
    expect(core.state.currencies.stardust).toBe(beforeStardust + 20);
    expect(core.state.currencies.dew).toBe(beforeDew + 5);
    expect(core.claimQuest('q_draw1').ok).toBe(false);
    expect(core.quests()[0].status).toBe('claimed');
    expect(core.quests()[1].status).toBe('active');
  });

  it('节点任务不计入默认唤醒的根脉', () => {
    const core = rich();
    expect(core.state.unlockedNodes).toContain('root');
    const nodeQuest = core.quests().find((q) => q.def.id === 'q_node3')!;
    expect(nodeQuest.progress).toBe(0);
    expect(getRestoration(core.state).unlocked).toBe(1);
  });

  it('每类目标进度正确计算并封顶到目标值', () => {
    const core = rich(8);
    core.draw(10);
    core.draw(2);
    const views = core.quests();
    expect(views.find((v) => v.def.id === 'q_draw10')!.progress).toBe(10);
    expect(views.find((v) => v.def.id === 'q_draw10')!.target).toBe(10);
    core.state.unlockedNodes.push('sprout1');
    expect(core.state.stats.draws).toBe(12);
    expect(core.claimQuest('q_draw1').ok).toBe(true);
    expect(core.claimQuest('q_node1').ok).toBe(true);
    expect(core.claimQuest('q_merge1').ok).toBe(false);
    expect(core.quests().find((v) => v.def.id === 'q_node1')!.progress).toBe(1);
    expect(core.nextQuest()?.def.id).toBe('q_merge1');
    const merged = core.merge('n_sprout', 1);
    expect(merged.ok).toBe(true);
    expect(core.quests().find((v) => v.def.id === 'q_merge1')!.progress).toBe(1);
    expect(core.quests().find((v) => v.def.id === 'q_merge1')!.status).toBe('claimable');
  });

  it('领取时应用世界树奖励加成', () => {
    const core = rich(6);
    core.state.unlockedNodes = ['root', 'sprout1', 'dew2'];
    core.draw(1);
    const res = core.claimQuest('q_draw1');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.stardust).toBe(Math.round(20 * 1.25));
      expect(res.value.dew).toBe(Math.round(5 * 1.5));
    }
  });

  it('任务列表完整且章节覆盖三章', () => {
    const chapters = new Set(QUESTS.map((q) => q.chapter));
    expect([...chapters].sort()).toEqual([1, 2, 3]);
    expect(ALL_QUESTS.length).toBe(10);
  });
});
