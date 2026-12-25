import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/content/balance';
import { GameCore } from '../../src/core/Core';
import { CONTENT } from '../../src/content/registry';
import { createRng } from '../../src/core/rng';
import { createInitialState } from '../../src/core/save';
import {
  canLevelUp,
  gemRefillCost,
  levelUpCost,
  maxEnergy,
  settleEnergy,
  spawnCount,
  spendEnergy,
} from '../../src/core/economy';
import type { EngineConfig, GameState, VolumeDef } from '../../src/core/types';

function freshState(now = 1_000_000): GameState {
  return createInitialState(BALANCE, CONTENT.firstVolumeId, now);
}

function freshCore(now = 1_000_000): GameCore {
  return new GameCore({ content: CONTENT, rng: createRng(7), now });
}

/** 自动求解器：优先解冻合并 → 普通合并 → 母体产出，用于验证关卡可达性。 */
function autoplayVolume(core: GameCore, nowRef: { t: number }, maxSteps = 200): number {
  const vol = core.volume;
  const finalItem = vol.chain[vol.chain.length - 1];
  const lastLevel = finalItem.level;
  for (let step = 0; step < maxSteps; step++) {
    const board = core.board;
    const cells = board.cells;
    const levelOf = (itemId: string) => vol.chain.find((it) => it.id === itemId)?.level ?? 0;

    // 1. 普通 + 普通 同物品且未满级
    const items = cells.map((c, i) => ({ c, i })).filter((x) => x.c.kind === 'item') as Array<{ c: { kind: 'item'; itemId: string }; i: number }>;
    const byId = new Map<string, number[]>();
    for (const it of items) {
      if (levelOf(it.c.itemId) >= lastLevel) continue;
      const arr = byId.get(it.c.itemId) ?? [];
      arr.push(it.i);
      byId.set(it.c.itemId, arr);
    }
    let moved = false;
    // 优先合并等级高的
    const mergeableIds = [...byId.entries()].filter(([, arr]) => arr.length >= 2).sort((a, b) => levelOf(b[0]) - levelOf(a[0]));
    if (mergeableIds.length > 0) {
      const [id, arr] = mergeableIds[0];
      if (levelOf(id) < lastLevel) {
        nowRef.t += 10;
        core.attemptMerge(arr[0], arr[1]);
        moved = true;
      }
    }
    if (!moved) {
      // 2. 普通 → 冰冻（解冻）
      const frozen = cells.map((c, i) => ({ c, i })).filter((x) => x.c.kind === 'frozenItem') as Array<{ c: { kind: 'frozenItem'; itemId: string }; i: number }>;
      const frozenById = new Map<string, number[]>();
      for (const f of frozen) {
        const arr = frozenById.get(f.c.itemId) ?? [];
        arr.push(f.i);
        frozenById.set(f.c.itemId, arr);
      }
      for (const [id, arr] of byId) {
        if (levelOf(id) >= lastLevel) continue;
        const targets = frozenById.get(id);
        if (targets && targets.length > 0) {
          nowRef.t += 10;
          core.attemptMerge(arr[0], targets[0]);
          moved = true;
          break;
        }
      }
    }
    if (moved) continue;
    // 3. 母体产出（若棋盘已有满级物品则结束）
    const hasFinal = items.some((x) => x.c.itemId === finalItem.id);
    if (hasFinal) return step;
    nowRef.t += 10;
    const motherIdx = cells.findIndex((c) => c.kind === 'mother');
    const events = core.spawnFromMother(motherIdx, nowRef.t);
    if (events.some((e) => e.type === 'invalid' && (e.reason === 'notEnoughEnergy' || e.reason === 'noSpace'))) {
      return -1;
    }
  }
  return -1;
}

describe('经济公式', () => {
  it('能量上限 = 40 + 5*(level-1)', () => {
    expect(maxEnergy(1)).toBe(40);
    expect(maxEnergy(2)).toBe(45);
    expect(maxEnergy(10)).toBe(85);
  });

  it('母体产出数量 = 1 + floor((level-1)/3)，上限 3', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lv) => spawnCount(lv))).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3, 3]);
  });

  it('升级消耗 = round10(30 * level^1.5)', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map((lv) => levelUpCost(lv))).toEqual([30, 80, 160, 240, 340, 440, 560, 680, 810]);
  });

  it('宝石补能量 = ceil(缺口/2)，至少 1；满能量为 0', () => {
    expect(gemRefillCost(40, 1)).toBe(0);
    expect(gemRefillCost(39, 1)).toBe(1);
    expect(gemRefillCost(0, 1)).toBe(20);
    expect(gemRefillCost(44, 2)).toBe(1);
    expect(gemRefillCost(0, 2)).toBe(23);
  });

  it('能量每 3 秒恢复 1，不超过上限', () => {
    const s = freshState(0);
    s.energy = 10;
    s.energyUpdatedAt = 0;
    expect(settleEnergy(s, 2999)).toBe(0);
    expect(s.energy).toBe(10);
    expect(settleEnergy(s, 3000)).toBe(1);
    expect(s.energy).toBe(11);
    expect(s.energyUpdatedAt).toBe(3000);
    expect(settleEnergy(s, 3000 + 9000)).toBe(3);
    expect(s.energy).toBe(14);
    // 长时间挂机到满
    settleEnergy(s, 10_000_000);
    expect(s.energy).toBe(40);
    expect(s.energyUpdatedAt).toBe(10_000_000);
  });

  it('离线能量最多累计 8 小时', () => {
    const cfg: EngineConfig = { ...BALANCE, regenMs: 1000, offlineCapMs: 5000, baseEnergy: 100, energyPerLevel: 0 };
    const s = freshState(0);
    s.energy = 0;
    s.energyUpdatedAt = 0;
    const gained = settleEnergy(s, 20_000, cfg);
    expect(gained).toBe(5);
    expect(s.energy).toBe(5);
    // 到达上限时以当前时间重置计时
    s.energy = 100;
    expect(settleEnergy(s, 30_000, cfg)).toBe(0);
    expect(s.energyUpdatedAt).toBe(30_000);
  });

  it('默认配置下离线 9 小时：等级 1 能量回满，不保留溢出', () => {
    const s = freshState(0);
    s.energy = 0;
    s.energyUpdatedAt = 0;
    settleEnergy(s, 9 * 3600 * 1000);
    expect(s.energy).toBe(40);
  });

  it('spendEnergy 不足时不修改状态；充足时重置恢复起点', () => {
    const s = freshState(1000);
    s.energy = 1;
    s.energyUpdatedAt = 1000;
    expect(spendEnergy(s, 2, 1000)).toBe(false);
    expect(s.energy).toBe(1);
    s.energy = 5;
    s.energyUpdatedAt = 4500; // 距恢复周期不足 3000ms，不结算
    expect(spendEnergy(s, 2, 5000)).toBe(true);
    expect(s.energy).toBe(3);
    expect(s.energyUpdatedAt).toBe(5000);
  });

  it('canLevelUp 校验满级与金币', () => {
    const s = freshState();
    expect(canLevelUp(s)).toEqual({ ok: false, cost: 30, reason: 'notEnoughGold' });
    s.gold = 30;
    expect(canLevelUp(s)).toEqual({ ok: true, cost: 30 });
    s.level = 10;
    expect(canLevelUp(s)).toEqual({ ok: false, cost: 0, reason: 'maxLevel' });
  });
});

describe('核心命令：升级 / 补能量 / 充值', () => {
  it('金币升级：扣金币、补满能量、提升上限与产出', () => {
    const core = freshCore();
    core.state.gold = 25;
    expect(core.levelUp(1000)).toEqual([{ type: 'info', code: 'notEnoughGold' }]);
    core.state.gold = 30;
    core.state.energy = 3;
    const events = core.levelUp(1000);
    expect(events[0]).toEqual({ type: 'levelUp', level: 2, maxEnergy: 45, spawnCount: 1 });
    expect(core.state.level).toBe(2);
    expect(core.state.gold).toBe(0);
    expect(core.state.energy).toBe(45);
  });

  it('满级后升级返回 info', () => {
    const core = freshCore();
    core.state.level = 10;
    core.state.gold = 99999;
    expect(core.levelUp(1000)).toEqual([{ type: 'info', code: 'maxLevel' }]);
  });

  it('宝石补能量：消耗宝石补满，满能量不可用，宝石不足提示', () => {
    const core = freshCore();
    expect(core.refillEnergyWithGems(1000)).toEqual([{ type: 'info', code: 'energyFull' }]);

    core.state.energy = 10;
    core.state.gems = 20;
    const events = core.refillEnergyWithGems(1000);
    expect(events[0]).toEqual({ type: 'gemRefill', cost: 15, energy: 40 });
    expect(core.state.energy).toBe(40);
    expect(core.state.gems).toBe(5);

    core.state.energy = 0;
    core.state.gems = 3;
    expect(core.refillEnergyWithGems(1000)).toEqual([{ type: 'info', code: 'notEnoughGems', detail: '20' }]);
    expect(core.state.energy).toBe(0);
    expect(core.state.gems).toBe(3);
  });

  it('模拟充值：引导期间锁定，完成后到账，未知礼包报错', () => {
    const core = freshCore();
    expect(core.recharge('pack-60')).toEqual([{ type: 'info', code: 'rechargeLocked' }]);
    core.state.tutorial.step = 5;
    const before = core.state.gems;
    expect(core.recharge('pack-60')).toEqual([{ type: 'recharge', packId: 'pack-60', gems: 60 }]);
    expect(core.state.gems).toBe(before + 60);
    expect(core.recharge('pack-180')[0]).toMatchObject({ type: 'recharge', gems: 180 });
    expect(core.recharge('pack-480')[0]).toMatchObject({ type: 'recharge', gems: 480 });
    expect(core.recharge('nope')).toEqual([{ type: 'info', code: 'unknownPack' }]);
  });
});

describe('引导流程与第一卷', () => {
  it('引导步骤 0→5 与操作锁定', () => {
    const core = freshCore();
    const motherIdx = 7 * 7 + 3;
    expect(core.state.tutorial.step).toBe(0);
    // 背景界面：不推进
    expect(core.enterMergeScene()).toEqual([{ type: 'tutorial', step: 1 }]);
    // 未点树：母体冻结
    expect(core.spawnFromMother(motherIdx, 1000)).toEqual([{ type: 'invalid', reason: 'motherFrozen', cell: motherIdx }]);
    expect(core.attemptMerge(0, 1)[0]).toMatchObject({ type: 'invalid', reason: 'locked' });
    // 点树唤醒母体
    const treeEvents = core.clickTree();
    expect(treeEvents).toEqual([{ type: 'treeActivated' }, { type: 'tutorial', step: 2 }]);
    expect((core.board.cells[motherIdx] as { frozen: boolean }).frozen).toBe(false);
    // 拖拽仍锁定
    expect(core.attemptMerge(45, 44)[0]).toMatchObject({ type: 'invalid', reason: 'locked' });
    // 生成碎石子：扣 2 能量，进入步骤 3
    const spawnEvents = core.spawnFromMother(motherIdx, 1000);
    const spawnEv = spawnEvents.find((e) => e.type === 'spawn');
    expect(spawnEv).toMatchObject({ type: 'spawn', itemId: 'v1-pebble', cost: 2 });
    expect(core.state.energy).toBe(38);
    expect(core.state.tutorial.step).toBe(3);
    const spawnedIdx = (spawnEv as { cells: number[] }).cells[0];
    // 步骤 3 只允许解冻合并：普通-普通被锁定
    expect(core.attemptMerge(spawnedIdx, 0)[0]).toMatchObject({ type: 'invalid' });
    // 拖到冰冻碎石子上解冻：进入步骤 4
    const thawIdx = core.board.cells.findIndex((c, i) => i !== spawnedIdx && c.kind === 'frozenItem');
    const mergeEvents = core.attemptMerge(spawnedIdx, thawIdx);
    expect(mergeEvents[0]).toMatchObject({ type: 'merge', thawed: true, level: 2, itemId: 'v1-spark' });
    expect(core.state.tutorial.step).toBe(4);
    // 点树不再推进，只返回阶段信息
    const info = core.clickTree();
    expect(info[0]).toMatchObject({ type: 'treeInfo', stage: 0 });
  });

  it('第一卷完整可玩：求解到地球，解锁 4 卡、任务奖励、3 小卷、世界树阶段 4', () => {
    const now = 1_000_000;
    const core = freshCore(now);
    core.enterMergeScene();
    core.clickTree();
    const nowRef = { t: now };
    const steps = autoplayVolume(core, nowRef);
    expect(steps).toBeGreaterThan(0);

    // 地球已在棋盘上
    expect(core.board.cells.some((c) => c.kind === 'item' && c.itemId === 'v1-earth')).toBe(true);
    // 引导完成
    expect(core.state.tutorial.step).toBe(5);
    // 卡片解锁 4 张，均为 2/3 + 冗余 2
    const v1CardIds = ['v1-card-bigbang', 'v1-card-galaxy', 'v1-card-solar', 'v1-card-earth'];
    for (const id of v1CardIds) {
      const p = core.state.cards[id];
      expect(p.unlocked).toBe(true);
      expect(p.collected).toEqual([0, 1]);
      expect(p.redundant).toBe(2);
      expect(p.complete).toBe(false);
    }
    expect(core.state.cardsUnlocked).toBe(true);
    expect(core.state.tasks['v1-task-earth'].completed).toBe(true);
    // 任务 80 金 + 5 宝石，三小卷各 20 金
    expect(core.state.gold).toBe(80 + 60);
    expect(core.state.gems).toBe(20 + 5);
    // 世界树阶段 4
    expect(core.state.worldTreeStage).toBe(4);
    // 第二卷解锁
    expect(core.state.unlockedVolumes).toContain('v2');
    expect(core.state.volumeCompleted.v1).toBe(true);
    // 能量：初始 40，8 次产出 * 2 = 16
    expect(core.state.energy).toBe(24);
  });

  it('第一卷只发一次任务奖励（重复触发不重复发）', () => {
    const now = 1_000_000;
    const core = freshCore(now);
    core.enterMergeScene();
    core.clickTree();
    const nowRef = { t: now };
    expect(autoplayVolume(core, nowRef)).toBeGreaterThan(0);
    const goldAfter = core.state.gold;
    const gemsAfter = core.state.gems;
    // 在另一位置再造一次地球：直接把两颗 L4 放上棋盘再合并
    const board = core.board;
    const empties = board.cells.map((c, i) => (c.kind === 'empty' ? i : -1)).filter((i) => i >= 0);
    board.cells[empties[0]] = { kind: 'item', itemId: 'v1-solar' };
    board.cells[empties[1]] = { kind: 'item', itemId: 'v1-solar' };
    const events = core.attemptMerge(empties[0], empties[1]);
    expect(events[0]).toMatchObject({ type: 'merge', level: 5, synthesized: true });
    expect(events.some((e) => e.type === 'taskComplete')).toBe(false);
    expect(events.some((e) => e.type === 'cardUnlocked')).toBe(false);
    expect(events.some((e) => e.type === 'volumeComplete')).toBe(false);
    expect(core.state.gold).toBe(goldAfter);
    expect(core.state.gems).toBe(gemsAfter);
  });

  it('第二卷可玩骨架：进入解锁原始汤卡，完成 3 任务与 6 张卡片，世界树到阶段 5', () => {
    const now = 1_000_000;
    const core = freshCore(now);
    core.enterMergeScene();
    core.clickTree();
    const nowRef = { t: now };
    expect(autoplayVolume(core, nowRef)).toBeGreaterThan(0);
    const goldBeforeV2 = core.state.gold;
    const gemsBeforeV2 = core.state.gems;
    const events = core.enterVolume('v2', nowRef.t + 1000);
    expect(events[0]).toEqual({ type: 'volumeEntered', volumeId: 'v2', firstTime: true });
    expect(events.some((e) => e.type === 'cardUnlocked' && e.cardId === 'v2-card-soup')).toBe(true);
    expect(core.state.cards['v2-card-soup'].unlocked).toBe(true);
    // 进入第二卷后为独立棋盘：24 冰冻 + 母体
    const frozenCount = core.board.cells.filter((c) => c.kind === 'frozenItem').length;
    expect(frozenCount).toBe(24);
    expect(core.state.tutorial.step).toBe(5);
    // 进入后无引导限制，可自由操作
    expect(autoplayVolume(core, nowRef)).toBeGreaterThan(0);

    expect(core.state.tasks['v2-task-cell'].completed).toBe(true);
    expect(core.state.tasks['v2-task-cyano'].completed).toBe(true);
    expect(core.state.tasks['v2-task-multicellular'].completed).toBe(true);
    // 3 任务奖励 + 3 小卷奖励
    expect(core.state.gold).toBe(goldBeforeV2 + 60 + 90 + 140 + 60);
    expect(core.state.gems).toBe(gemsBeforeV2 + 2 + 3 + 5);
    for (const id of ['v2-card-soup', 'v2-card-molecule', 'v2-card-cell', 'v2-card-cyano', 'v2-card-eukaryote', 'v2-card-multicellular']) {
      expect(core.state.cards[id]?.unlocked).toBe(true);
    }
    expect(core.state.worldTreeStage).toBe(5);
    expect(core.state.volumeCompleted.v2).toBe(true);
  });

  it('未解锁卷不可进入；占位卷提示敬请期待；重复进入同一卷无事件', () => {
    const core = freshCore();
    expect(core.enterVolume('v2', 1000)).toEqual([{ type: 'info', code: 'volumeLocked' }]);
    expect(core.enterVolume('v3', 1000)).toEqual([{ type: 'info', code: 'volumeComingSoon' }]);
    expect(core.enterVolume('v1', 1000)).toEqual([]);
  });

  it('重置棋盘：恢复初始布局且不返还资源，保留任务/卡片/世界树进度', () => {
    const now = 1_000_000;
    const core = freshCore(now);
    core.enterMergeScene();
    core.clickTree();
    const nowRef = { t: now };
    autoplayVolume(core, nowRef);
    core.state.gold = 500;
    const gold = core.state.gold;
    const gems = core.state.gems;
    const tree = core.state.worldTreeStage;
    // 消耗板面
    core.spawnFromMother(7 * 7 + 3, nowRef.t + 10);
    const events = core.resetBoard();
    expect(events).toEqual([{ type: 'boardReset', volumeId: 'v1' }]);
    expect(core.board.cells.filter((c) => c.kind === 'frozenItem').length).toBe(30);
    expect(core.board.cells.some((c) => c.kind === 'item')).toBe(false);
    expect(core.state.gold).toBe(gold);
    expect(core.state.gems).toBe(gems);
    expect(core.state.worldTreeStage).toBe(tree);
    expect(core.state.tasks['v1-task-earth'].completed).toBe(true);
    expect(core.state.cards['v1-card-earth'].unlocked).toBe(true);
  });
});

describe('合成棋盘规则', () => {
  it('母体多产：按等级一次产出多个，只扣一次能量；空格不足只放得下的数量', () => {
    const core = freshCore();
    core.enterMergeScene();
    core.clickTree();
    core.state.level = 7;
    core.state.energy = maxEnergy(7);
    const motherIdx = 7 * 7 + 3;
    const events = core.spawnFromMother(motherIdx, 1000);
    const spawn = events.find((e) => e.type === 'spawn') as { cells: number[]; cost: number };
    expect(spawn.cells.length).toBe(3);
    expect(spawn.cost).toBe(2);
    expect(core.state.energy).toBe(maxEnergy(7) - 2);

    // 仅留 1 个空格时只放 1 个
    for (let i = 0; i < core.board.cells.length; i++) {
      if (core.board.cells[i].kind === 'empty') {
        // 用冰冻格占位，不影响空格计数逻辑
        core.board.cells[i] = { kind: 'frozenItem', itemId: 'v1-pebble' };
      }
    }
    const keep = 7 * 8 + 3; // 母体下方
    core.board.cells[keep] = { kind: 'empty' };
    core.state.energy = 10;
    const events2 = core.spawnFromMother(motherIdx, 2000);
    const spawn2 = events2.find((e) => e.type === 'spawn') as { cells: number[] };
    expect(spawn2.cells).toEqual([keep]);
    expect(core.state.energy).toBe(8);
  });

  it('母体无空格时返回 noSpace 且不扣能量', () => {
    const core = freshCore();
    core.enterMergeScene();
    core.clickTree();
    for (let i = 0; i < core.board.cells.length; i++) {
      if (core.board.cells[i].kind === 'empty') core.board.cells[i] = { kind: 'frozenItem', itemId: 'v1-pebble' };
    }
    const motherIdx = 7 * 7 + 3;
    const energy = core.state.energy;
    expect(core.spawnFromMother(motherIdx, 1000)).toEqual([{ type: 'invalid', reason: 'noSpace', cell: motherIdx }]);
    expect(core.state.energy).toBe(energy);
  });

  it('能量不足时返回 notEnoughEnergy 且不产出', () => {
    const core = freshCore();
    core.enterMergeScene();
    core.clickTree();
    core.state.energy = 1;
    const motherIdx = 7 * 7 + 3;
    expect(core.spawnFromMother(motherIdx, 1000)).toEqual([{ type: 'invalid', reason: 'notEnoughEnergy', cell: motherIdx }]);
    expect(core.board.cells.filter((c) => c.kind === 'item').length).toBe(0);
  });

  it('点击非母体 / 未知格返回对应错误', () => {
    const core = freshCore();
    core.enterMergeScene();
    core.clickTree();
    expect(core.spawnFromMother(0, 1000)).toEqual([{ type: 'invalid', reason: 'notMother', cell: 0 }]);
    expect(core.spawnFromMother(9999, 1000)).toEqual([{ type: 'invalid', reason: 'unknownCell', cell: 9999 }]);
  });

  it('合并规则：不同物品不匹配、冰冻源不可拖动、满级不可再合、空目标无效', () => {
    const core = freshCore();
    core.enterMergeScene();
    core.clickTree();
    core.state.tutorial.step = 5;
    const b = core.board;
    const empty = b.cells.map((c, i) => (c.kind === 'empty' ? i : -1)).filter((i) => i >= 0);
    b.cells[empty[0]] = { kind: 'item', itemId: 'v1-pebble' };
    b.cells[empty[1]] = { kind: 'item', itemId: 'v1-spark' };
    b.cells[empty[2]] = { kind: 'item', itemId: 'v1-pebble' };
    b.cells[empty[3]] = { kind: 'item', itemId: 'v1-earth' };
    b.cells[empty[4]] = { kind: 'item', itemId: 'v1-earth' };

    expect(core.attemptMerge(empty[0], empty[1])).toEqual([{ type: 'invalid', reason: 'mismatch', cell: empty[0] }]);
    expect(core.attemptMerge(empty[0], empty[0])).toEqual([{ type: 'invalid', reason: 'sameCell', cell: empty[0] }]);
    expect(core.attemptMerge(empty[0], empty[5])).toEqual([{ type: 'invalid', reason: 'empty', cell: empty[0] }]);
    expect(core.attemptMerge(empty[3], empty[4])).toEqual([{ type: 'invalid', reason: 'maxLevel', cell: empty[3] }]);
    // 冰冻源不可拖动
    const frozenIdx = b.cells.findIndex((c) => c.kind === 'frozenItem');
    expect(core.attemptMerge(frozenIdx, empty[2])).toEqual([{ type: 'invalid', reason: 'frozenSource', cell: frozenIdx }]);
    // 合法合并
    const ok = core.attemptMerge(empty[0], empty[2]);
    expect(ok[0]).toMatchObject({ type: 'merge', itemId: 'v1-spark', level: 2 });
    expect(b.cells[empty[0]]).toEqual({ kind: 'empty' });
    expect(b.cells[empty[2]]).toEqual({ kind: 'item', itemId: 'v1-spark' });
  });

  it('冰冻格之间不可互相操作', () => {
    const core = freshCore();
    core.enterMergeScene();
    core.clickTree();
    core.state.tutorial.step = 5;
    const frozen = core.board.cells.map((c, i) => (c.kind === 'frozenItem' ? i : -1)).filter((i) => i >= 0);
    expect(core.attemptMerge(frozen[0], frozen[1])).toEqual([{ type: 'invalid', reason: 'frozenSource', cell: frozen[0] }]);
  });
});
