import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BALANCE } from '../../src/content/balance';
import { CONTENT } from '../../src/content/registry';
import { GameCore } from '../../src/core/Core';
import { createRng } from '../../src/core/rng';
import { unlockCard, synthRedundantShard, canSynthRedundant } from '../../src/core/cards';
import { createInitialState, parseSave, serializeState } from '../../src/core/save';
import type { GameState } from '../../src/core/types';

function freshCore(now = 1_000_000): GameCore {
  return new GameCore({ content: CONTENT, rng: createRng(11), now });
}

describe('卡片与冗余碎片', () => {
  it('解锁卡片：2 个不同碎片 + 2 个冗余碎片', () => {
    const state = createInitialState(BALANCE, 'v1', 1000);
    const card = CONTENT.getCard('v1-card-bigbang')!;
    const events = unlockCard(state, card, BALANCE);
    expect(events).toEqual([{ type: 'cardUnlocked', cardId: 'v1-card-bigbang', shards: [0, 1], redundant: 2 }]);
    expect(state.cards['v1-card-bigbang']).toEqual({
      unlocked: true,
      collected: [0, 1],
      redundant: 2,
      complete: false,
      rewardClaimed: false,
    });
    // 重复解锁只累积冗余
    const before = state.gems;
    expect(unlockCard(state, card, BALANCE)).toEqual([]);
    expect(state.cards['v1-card-bigbang'].redundant).toBe(4);
    expect(state.gems).toBe(before);
  });

  it('冗余碎片合成：消耗 2 冗余补齐缺失碎片，集齐奖励 10 宝石（仅一次）', () => {
    const state = createInitialState(BALANCE, 'v1', 1000);
    const card = CONTENT.getCard('v1-card-bigbang')!;
    unlockCard(state, card, BALANCE);
    const gemsBefore = state.gems;
    expect(canSynthRedundant(state.cards[card.id], BALANCE)).toBe(true);

    const outcome = synthRedundantShard(state, card, BALANCE);
    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.events).toEqual([
        { type: 'cardShardSynth', cardId: card.id, shardIndex: 2, cardComplete: true },
        { type: 'cardComplete', cardId: card.id, gems: 10 },
      ]);
    }
    const p = state.cards[card.id];
    expect(p.collected).toEqual([0, 1, 2]);
    expect(p.redundant).toBe(0);
    expect(p.complete).toBe(true);
    expect(p.rewardClaimed).toBe(true);
    expect(state.gems).toBe(gemsBefore + 10);
    expect(canSynthRedundant(p, BALANCE)).toBe(false);

    // 再次合成：已集齐，不再发奖励
    expect(synthRedundantShard(state, card, BALANCE)).toEqual({ ok: false, info: 'cardAlreadyComplete' });
    expect(state.gems).toBe(gemsBefore + 10);
  });

  it('冗余不足 / 未解锁 / 缺失槽按定义顺序补齐', () => {
    const state = createInitialState(BALANCE, 'v1', 1000);
    const card = CONTENT.getCard('v1-card-galaxy')!;
    expect(synthRedundantShard(state, card, BALANCE)).toEqual({ ok: false, info: 'cardLocked' });
    unlockCard(state, card, BALANCE);
    state.cards[card.id].redundant = 1;
    expect(synthRedundantShard(state, card, BALANCE)).toEqual({ ok: false, info: 'notEnoughRedundant' });

    // 构造缺 0 与 2 的情况：优先补 0
    state.cards[card.id].collected = [1];
    state.cards[card.id].redundant = 2;
    const first = synthRedundantShard(state, card, BALANCE);
    expect(first.ok).toBe(true);
    if (first.ok) expect(first.events[0]).toMatchObject({ cardId: card.id, shardIndex: 0, cardComplete: false });
    expect(state.cards[card.id].collected).toEqual([0, 1]);
    expect(state.cards[card.id].complete).toBe(false);

    // 再补一次缺失槽 2 → 集齐
    state.cards[card.id].redundant = 2;
    const second = synthRedundantShard(state, card, BALANCE);
    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.events[0]).toMatchObject({ shardIndex: 2, cardComplete: true });
      expect(second.events[1]).toEqual({ type: 'cardComplete', cardId: card.id, gems: 10 });
    }
    expect(state.cards[card.id].complete).toBe(true);
  });

  it('core.synthRedundant：通过核心命令触发并返回事件/提示', () => {
    const core = freshCore(1000);
    core.enterMergeScene();
    core.clickTree();
    // 直接解锁一张卡片，再走核心命令
    const card = CONTENT.getCard('v1-card-bigbang')!;
    unlockCard(core.state, card, BALANCE);
    const gemsBefore = core.state.gems;
    const events = core.synthRedundant(card.id);
    expect(events.map((e) => e.type)).toEqual(['cardShardSynth', 'cardComplete']);
    expect(core.state.gems).toBe(gemsBefore + 10);
    expect(core.synthRedundant(card.id)).toEqual([{ type: 'info', code: 'cardAlreadyComplete' }]);
    expect(core.synthRedundant('v1-card-earth')).toEqual([{ type: 'info', code: 'cardLocked' }]);
    expect(core.synthRedundant('missing-card')).toEqual([{ type: 'info', code: 'cardLocked' }]);
  });
});

describe('存档与离线结算', () => {
  it('完整存档 round-trip：序列化后按同一时间恢复完全一致', () => {
    const now = 2_000_000;
    const core = freshCore(now);
    core.enterMergeScene();
    core.clickTree();
    core.spawnFromMother(52, now + 100);
    core.spawnFromMother(52, now + 200);
    core.state.gold = 120;
    const raw = serializeState(core.state);
    const loaded = parseSave(raw, now + 200, BALANCE, 'v1');
    expect(loaded).not.toBeNull();
    expect(loaded).toEqual(core.state);
    const restored = new GameCore({ content: CONTENT, state: loaded, rng: createRng(1) });
    expect(restored.board.cells).toEqual(core.board.cells);
    expect(restored.state.tutorial.step).toBe(3);
  });

  it('离线能量恢复：重新加载时按离线时长补算，不超过上限', () => {
    const t0 = 1_000_000;
    const state = createInitialState(BALANCE, 'v1', t0);
    state.energy = 10;
    state.energyUpdatedAt = t0;
    const raw = serializeState(state);
    // 离线 60 秒 → +20 能量
    const loaded = parseSave(raw, t0 + 60_000, BALANCE, 'v1')!;
    expect(loaded.energy).toBe(30);
    expect(loaded.energyUpdatedAt).toBe(t0 + 60_000);
    // 离线 1 小时 → 上限 40
    const full = parseSave(raw, t0 + 3_600_000, BALANCE, 'v1')!;
    expect(full.energy).toBe(40);
    // 离线 2 秒不足一个周期 → 不变
    const same = parseSave(raw, t0 + 2000, BALANCE, 'v1')!;
    expect(same.energy).toBe(10);
  });

  it('v0 旧存档迁移：补齐新字段并保留旧字段与旧棋盘', () => {
    const t0 = 500_000;
    const legacyCells = Array.from({ length: 63 }, (_, i) =>
      i === 52 ? { kind: 'mother', itemId: 'v1-pebble', frozen: false } : { kind: 'empty' },
    );
    const legacy = {
      gold: 55,
      gems: 3,
      energy: 10,
      level: 2,
      energyUpdatedAt: t0,
      tutorialStep: 3,
      board: { cols: 7, rows: 9, cells: legacyCells },
    };
    const loaded = parseSave(JSON.stringify(legacy), t0 + 9000, BALANCE, 'v1')!;
    expect(loaded).not.toBeNull();
    expect(loaded.version).toBe(BALANCE.saveVersion);
    expect(loaded.gold).toBe(55);
    expect(loaded.gems).toBe(3);
    expect(loaded.level).toBe(2);
    expect(loaded.energy).toBe(13); // 9 秒 → +3
    expect(loaded.tutorial.step).toBe(3);
    expect(loaded.openingSeen).toBe(false);
    expect(loaded.cardsUnlocked).toBe(false);
    expect(loaded.worldTreeStage).toBe(0);
    expect(loaded.tasks).toEqual({});
    expect(loaded.cards).toEqual({});
    expect(loaded.volumeProgress).toEqual({});
    expect(loaded.unlockedVolumes).toContain('v1');
    expect(loaded.currentVolumeId).toBe('v1');
    expect(loaded.boards.v1.cells.length).toBe(63);
    expect(loaded.boards.v1.cells[52]).toMatchObject({ kind: 'mother', frozen: false });
    // 可继续被核心加载
    const core = new GameCore({ content: CONTENT, state: loaded, rng: createRng(2) });
    expect(core.board.cells.length).toBe(63);
  });

  it('非法存档与异常字段：拒绝或清洗回退', () => {
    expect(parseSave(null, 1000, BALANCE, 'v1')).toBeNull();
    expect(parseSave('', 1000, BALANCE, 'v1')).toBeNull();
    expect(parseSave('{bad json', 1000, BALANCE, 'v1')).toBeNull();
    expect(parseSave('[]', 1000, BALANCE, 'v1')).toBeNull();
    expect(parseSave('123', 1000, BALANCE, 'v1')).toBeNull();
    expect(parseSave(JSON.stringify({ version: 99, gold: 1 }), 1000, BALANCE, 'v1')).toBeNull();

    const dirty = {
      version: 1,
      gold: -50,
      gems: 'x',
      energy: -5,
      level: 999,
      energyUpdatedAt: 'nope',
      worldTreeStage: 999,
      tutorial: { step: -3 },
      unlockedVolumes: 'bad',
      boards: { v1: { cols: 7, rows: 9, cells: [{}] }, bad: 'x' },
      cards: {
        c1: { unlocked: true, collected: [0, 0, 1, 'x'], redundant: -2, complete: false, rewardClaimed: true },
        c2: 'bad',
      },
      tasks: { t1: { completed: true }, t2: { completed: false }, t3: 'bad' },
      volumeProgress: { v1: { maxLevelReached: 99, synthesized: ['a', 5], chaptersCompleted: 'x' } },
      volumeCompleted: { v1: true, v2: false },
    };
    const loaded = parseSave(JSON.stringify(dirty), 1000, BALANCE, 'v1')!;
    expect(loaded.gold).toBe(0);
    expect(loaded.gems).toBe(BALANCE.initialGems);
    expect(loaded.energy).toBe(0);
    expect(loaded.level).toBe(BALANCE.maxLevel);
    expect(loaded.worldTreeStage).toBe(9);
    expect(loaded.tutorial.step).toBe(0);
    expect(loaded.unlockedVolumes).toEqual(['v1']);
    expect(loaded.boards).toEqual({});
    expect(loaded.cards.c1).toEqual({
      unlocked: true,
      collected: [0, 1],
      redundant: 0,
      complete: false,
      rewardClaimed: true,
    });
    expect(loaded.cards.c2).toBeUndefined();
    expect(loaded.tasks).toEqual({ t1: { completed: true } });
    expect(loaded.volumeProgress.v1).toEqual({ maxLevelReached: 5, synthesized: ['a'], chaptersCompleted: [] });
    expect(loaded.volumeCompleted).toEqual({ v1: true });
    // 损坏棋盘被丢弃后，Core 会重建初始棋盘
    const core = new GameCore({ content: CONTENT, state: loaded, rng: createRng(3) });
    expect(core.board.cells.filter((c) => c.kind === 'frozenItem').length).toBe(30);
  });
});

describe('架构约束（数据驱动与平台隔离）', () => {
  it('core 源码不包含具体卷 id 特判，也不引用 DOM/平台 API', () => {
    const dir = join(process.cwd(), 'src/core');
    const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(8);
    const forbidden = [/'v1'/, /"v1"/, /'v2'/, /"v2"/, /\bwindow\b/, /\bdocument\b/, /\bwx\./, /\bcanvas\b/i];
    for (const file of files) {
      const src = readFileSync(join(dir, file), 'utf8');
      for (const pattern of forbidden) {
        expect(pattern.test(src), `${file} 不应匹配 ${pattern}`).toBe(false);
      }
    }
  });

  it('内容配置完整：两卷各 5 级链、第一卷 4 卡 1 任务、第二卷 6 卡 3 任务', () => {
    const v1 = CONTENT.getVolume('v1')!;
    const v2 = CONTENT.getVolume('v2')!;
    expect(v1.chain.map((c) => c.level)).toEqual([1, 2, 3, 4, 5]);
    expect(v2.chain.map((c) => c.level)).toEqual([1, 2, 3, 4, 5]);
    expect(v1.cards.length).toBe(4);
    expect(v1.tasks.length).toBe(1);
    expect(v2.cards.length).toBe(6);
    expect(v2.tasks.length).toBe(3);
    // 冰冻布局不越界、不重叠、不占母体格，且母体四周为空
    for (const vol of [v1, v2]) {
      const seen = new Set<string>();
      for (const group of vol.frozenLayout) {
        for (const [col, row] of group.positions) {
          expect(col >= 0 && col < 7 && row >= 0 && row < 9).toBe(true);
          const key = `${col},${row}`;
          expect(seen.has(key)).toBe(false);
          seen.add(key);
          expect(key).not.toBe(`${vol.motherPos.col},${vol.motherPos.row}`);
        }
      }
      const { col, row } = vol.motherPos;
      for (const [dc, dr] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        expect(seen.has(`${col + dc},${row + dr}`)).toBe(false);
      }
      // 卡片解锁所引用的物品都在本卷链内
      const chainIds = vol.chain.map((c) => c.id);
      for (const card of vol.cards) {
        if (card.unlock.type === 'item') expect(chainIds).toContain(card.unlock.itemId);
        expect(card.shards.length).toBe(3);
        expect(card.shards.every((s) => !!s.name && !!s.icon)).toBe(true);
      }
      for (const task of vol.tasks) {
        expect(task.targets.length).toBeGreaterThan(0);
        for (const tg of task.targets) expect(chainIds).toContain(tg);
      }
      for (const ch of vol.chapters) {
        for (const m of ch.milestones) expect(chainIds).toContain(m);
      }
    }
    // 第一卷 30 冰冻 + 1 冻结母体 + 32 空格；第二卷 24 冰冻
    expect(v1.frozenLayout.reduce((n, g) => n + g.positions.length, 0)).toBe(30);
    expect(v2.frozenLayout.reduce((n, g) => n + g.positions.length, 0)).toBe(24);
  });
});

// 类型占位：确保测试文件导入的 GameState 类型可被使用
export type _Check = GameState;
