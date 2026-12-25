import { describe, expect, it } from 'vitest';
import {
  Core,
  SAVE_VERSION,
  parseSave,
  sanitizeState,
  serializeSave,
} from '../../src/core';

describe('save · 存档', () => {
  it('序列化后可完整还原状态', () => {
    const core = Core.newGame(1700000000000, 99);
    core.state.currencies.stardust = 1234;
    core.state.currencies.dew = 567;
    core.state.owned['ssr_snow:3'] = 2;
    core.state.unlockedNodes = ['root', 'sprout1', 'flame1'];
    core.state.claimedQuests = ['q_draw1'];
    core.state.pity = 4;
    core.state.stats.draws = 12;
    core.state.flags.endingSeen = true;

    const raw = serializeSave(core.state, 1700000001234);
    const parsed = parseSave(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.save.savedAt).toBe(1700000001234);
      expect(parsed.save.state).toEqual(core.state);
    }
    expect(JSON.parse(raw).version).toBe(SAVE_VERSION);
  });

  it('空存档与损坏的 JSON 给出错误而不是抛异常', () => {
    expect(parseSave(null).ok).toBe(false);
    expect(parseSave('').ok).toBe(false);
    const broken = parseSave('{not json');
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.error).toContain('损坏');
    expect(parseSave('[]').ok).toBe(false);
    expect(parseSave(JSON.stringify({ version: 1 })).ok).toBe(false);
    expect(parseSave(JSON.stringify({ version: 1, state: { currencies: {} } })).ok).toBe(false);
  });

  it('拒绝高于当前版本的存档', () => {
    const raw = JSON.stringify({ version: 999, savedAt: 0, state: {} });
    const res = parseSave(raw);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain('更高版本');
  });

  it('清洗非法内容：未知卡牌、越界等级、负数货币、非法节点与任务', () => {
    const core = Core.newGame(0, 5);
    const dirty = JSON.parse(serializeSave(core.state));
    dirty.state.currencies.stardust = -50;
    dirty.state.currencies.dew = 12.9;
    dirty.state.owned = {
      'n_sprout:1': 2,
      'fake_card:1': 99,
      'n_sprout:7': 3,
      'n_sprout:2': -4,
      'n_sprout:x': 1,
    };
    dirty.state.unlockedNodes = ['root', 'ghost_node', 'sprout1'];
    dirty.state.claimedQuests = ['q_draw1', 'q_draw1', 'not_a_quest'];
    dirty.state.pity = -3;
    dirty.state.stats = { draws: -9, merges: 'oops' };
    const res = parseSave(JSON.stringify(dirty));
    expect(res.ok).toBe(true);
    if (res.ok) {
      const s = res.save.state;
      expect(s.currencies.stardust).toBe(0);
      expect(s.currencies.dew).toBe(12);
      expect(s.owned).toEqual({ 'n_sprout:1': 2 });
      expect(s.unlockedNodes.sort()).toEqual(['root', 'sprout1']);
      expect(s.claimedQuests).toEqual(['q_draw1']);
      expect(s.pity).toBe(0);
      expect(s.stats.draws).toBe(0);
      expect(s.stats.merges).toBe(0);
      expect(s.stats.questsClaimed).toBe(0);
    }
  });

  it('旧版 v0 存档可迁移到当前结构', () => {
    const legacy = {
      version: 0,
      savedAt: 123,
      state: {
        seed: 7,
        gold: 88,
        essence: 33,
        cards: { n_sprout: 2, r_flame: 1, bad: 5 },
        nodes: ['sprout1'],
        quests: ['q_draw1'],
        statistics: { draws: 4, merges: 1, dismantles: 0, stardustEarned: 100, dewEarned: 20 },
      },
    };
    const res = parseSave(JSON.stringify(legacy));
    expect(res.ok).toBe(true);
    if (res.ok) {
      const s = res.save.state;
      expect(s.currencies).toEqual({ stardust: 88, dew: 33 });
      expect(s.owned).toEqual({ 'n_sprout:1': 2, 'r_flame:1': 1 });
      expect(s.unlockedNodes.sort()).toEqual(['root', 'sprout1']);
      expect(s.claimedQuests).toEqual(['q_draw1']);
      expect(s.stats.draws).toBe(4);
      expect(s.stats.totalStardustEarned).toBe(100);
      expect(s.stats.questsClaimed).toBe(1);
    }
  });

  it('sanitizeState 对空对象给出安全默认值', () => {
    const s = sanitizeState({});
    expect(s.unlockedNodes).toEqual(['root']);
    expect(s.currencies.stardust).toBe(45);
    expect(s.owned).toEqual({});
    expect(s.stats.draws).toBe(0);
  });
});
