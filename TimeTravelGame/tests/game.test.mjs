import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Game,
  COLS,
  ROWS,
  cellIndex,
  itemName,
  itemIcon,
  motherName,
  motherIcon,
  motherMaxLevelOf,
  maxLevelOf,
  findRecipe,
} from '../src/engine.js';
import { createMemoryStorageAdapter } from '../src/storage.js';
import { CONFIG } from '../src/config.js';

function newGame(initialRaw = null, random = () => 0) {
  let t = 1_700_000_000_000;
  return new Game({
    storage: createMemoryStorageAdapter(initialRaw),
    now: () => t,
    random,
  });
}

function emptySlots(game) {
  const list = [];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if (!game.state.cells[cellIndex(r, c)]) list.push({ r, c });
    }
  }
  return list;
}

function place(game) {
  const slot = emptySlots(game)[0];
  assert.ok(slot, 'expect an empty board slot');
  return slot;
}

test('母体与子件逐级名称、图标均不同', () => {
  assert.notEqual(itemName('dust', 1), itemName('dust', 2));
  assert.notEqual(itemIcon('dust', 1), itemIcon('dust', 2));
  assert.notEqual(itemName('cell', 1), itemName('cell', 2));
  assert.notEqual(itemIcon('cell', 1), itemIcon('cell', 2));
  assert.notEqual(itemName('worm', 1), itemName('worm', 2));
  assert.notEqual(motherName('dust', 1), motherName('dust', 2));
  assert.notEqual(motherIcon('dust', 1), motherIcon('dust', 2));
  assert.notEqual(motherName('nerve', 1), motherName('nerve', 2));
  assert.ok(motherMaxLevelOf('dust') >= 2);
  assert.equal(motherMaxLevelOf('worm'), 0);
});

test('同级配方：不同等级不跨级，产出保持同级', () => {
  const r1 = findRecipe('cell', 'nerve', 1);
  assert.equal(r1.out, 'worm');
  assert.equal(r1.level, 1);
  const r2 = findRecipe('nerve', 'cell', 2);
  assert.equal(r2.out, 'worm');
  assert.equal(r2.level, 2);
  assert.equal(findRecipe('cell', 'nerve', 5), null);
  assert.equal(findRecipe('dust', 'cell', 1), null);
});

test('初始状态：每卷 12 个任务、仓库为空、第一卷有 30 冰冻格与 1 个母体', () => {
  const game = newGame();
  assert.equal(game.state.loops[1].round, 1);
  assert.equal(game.state.loops[1].tasks.length, CONFIG.loop.size);
  assert.equal(game.state.loops[2].tasks.length, CONFIG.loop.size);
  assert.deepEqual(game.state.warehouse, []);
  const frozen = game.state.cells.filter((c) => c && c.kind === 'frozen').length;
  const mothers = game.state.cells.filter((c) => c && c.mother);
  assert.equal(frozen, 30);
  assert.equal(mothers.length, 1);
  assert.equal(mothers[0].kind, 'dust');
});

test('母体交互：首次点击选中，再点产出；同级同类母体可合并升级且等级上限受限', () => {
  const game = newGame();
  // 第一卷母体位于 (4,3)
  let res = game.clickCell(4, 3);
  assert.equal(res.ok, true);
  assert.equal(res.kind, 'selectMother');
  assert.deepEqual(game.selected, { r: 4, c: 3 });
  assert.equal(game.state.energy, 30);

  res = game.clickCell(4, 3);
  assert.equal(res.ok, true);
  assert.equal(game.state.energy, 29);
  const dusts = game.state.cells.filter((c) => c && !c.mother && c.kind === 'dust' && c.level === 1);
  assert.equal(dusts.length, 1);

  // 在相邻空格放一个同级母体，合并升级为 Lv2
  game.state.cells[cellIndex(4, 2)] = { kind: 'dust', level: 1, mother: true };
  game.selected = null;
  game.clickCell(4, 3);
  res = game.clickCell(4, 2);
  assert.equal(res.ok, true);
  assert.equal(res.kind, 'motherMerge');
  assert.equal(res.level, 2);
  assert.equal(game.state.cells[cellIndex(4, 2)].level, 2);
  assert.equal(game.state.cells[cellIndex(4, 2)].mother, true);
  assert.equal(game.state.cells[cellIndex(4, 3)], null);

  // Lv2 母体产出：Lv1 + Lv2 子件
  const before = game.state.cells.filter((c) => c && !c.mother && c.kind === 'dust').length;
  const res2 = game.startProduce ? null : game.clickCell(4, 2); // select
  assert.equal(res2.kind, 'selectMother');
  const prod = game.clickCell(4, 2);
  assert.equal(prod.ok, true);
  assert.equal(prod.outputs.length, 2);
  assert.ok(prod.outputs.some((o) => o.level === 2));
  const after = game.state.cells.filter((c) => c && !c.mother && c.kind === 'dust').length;
  assert.equal(after, before + 2);

  // Lv3 封顶：两个 Lv3 合并失败
  game.state.cells[cellIndex(4, 2)] = { kind: 'dust', level: 3, mother: true };
  game.state.cells[cellIndex(4, 4)] = { kind: 'dust', level: 3, mother: true };
  game.selected = null;
  game.clickCell(4, 2);
  const capped = game.clickCell(4, 4);
  assert.equal(capped.ok, false);
  assert.equal(capped.reason, 'maxLevel');
});

function put(game, kind, level, extra = {}) {
  const slot = place(game);
  game.state.cells[cellIndex(slot.r, slot.c)] = { kind, level, ...extra };
  return slot;
}

test('子件同级合成升阶，等级不同不可合成', () => {
  const game = newGame();
  const a = put(game, 'dust', 1);
  const b = put(game, 'dust', 1);
  game.clickCell(a.r, a.c);
  const res = game.clickCell(b.r, b.c);
  assert.equal(res.ok, true);
  assert.equal(res.kind, 'merge');
  assert.equal(res.level, 2);
  assert.equal(game.state.cells[cellIndex(b.r, b.c)].level, 2);

  const c = put(game, 'dust', 1);
  game.selected = null;
  game.clickCell(c.r, c.c);
  const mismatch = game.clickCell(b.r, b.c);
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.reason, 'levelMismatch');
});

test('配方合成按同级生效：Lv1→Lv1、Lv2→Lv2', () => {
  const game = newGame();
  const a = put(game, 'cell', 1);
  const b = put(game, 'nerve', 1);
  const goldBefore = game.state.gold;
  game.clickCell(a.r, a.c);
  let res = game.clickCell(b.r, b.c);
  assert.equal(res.kind, 'recipe');
  assert.equal(res.out, 'worm');
  assert.equal(res.level, 1);
  assert.equal(game.state.cells[cellIndex(b.r, b.c)].level, 1);
  assert.ok(game.state.gold > goldBefore);

  game.selected = null;
  game.state.cells[cellIndex(a.r, a.c)] = { kind: 'cell', level: 2 };
  game.state.cells[cellIndex(b.r, b.c)] = { kind: 'nerve', level: 2 };
  game.clickCell(a.r, a.c);
  res = game.clickCell(b.r, b.c);
  assert.equal(res.kind, 'recipe');
  assert.equal(res.out, 'worm');
  assert.equal(res.level, 2);
  assert.equal(game.state.cells[cellIndex(b.r, b.c)].level, 2);
});

test('任务提交后从列表移除、不再保留完成记录', () => {
  const game = newGame();
  const task = game.state.loops[1].tasks[0];
  for (const it of task.items) {
    for (let k = 0; k < it.count; k += 1) {
      const slot = place(game);
      game.state.cells[cellIndex(slot.r, slot.c)] = { kind: it.kind, level: it.level };
    }
  }
  const goldBefore = game.state.gold;
  const res = game.submitTask(task.id);
  assert.equal(res.ok, true);
  assert.equal(game.state.gold, goldBefore + task.gold);
  assert.equal(game.state.loops[1].tasks.length, 11);
  assert.equal(game.state.loops[1].tasks.some((t) => t.id === task.id), false);
  assert.equal('timeline' in game.state, false);
  // 任务物品已从棋盘清除
  for (const it of task.items) {
    assert.equal(game.boardCount(it.kind, it.level), 0);
  }
  const again = game.submitTask(task.id);
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'unknown');
});

test('每 12 个任务一闭环：自动生成下一组任务并随机奖励部分子件与母体副本', () => {
  const game = newGame();
  let loop = game.state.loops[1];
  assert.equal(loop.tasks.length, 12);
  let loopEvent = null;
  for (let i = 0; i < 12; i += 1) {
    const task = game.state.loops[1].tasks[0];
    for (const it of task.items) {
      for (let k = 0; k < it.count; k += 1) {
        const slot = place(game);
        game.state.cells[cellIndex(slot.r, slot.c)] = { kind: it.kind, level: it.level };
      }
    }
    const res = game.submitTask(task.id);
    assert.equal(res.ok, true);
    if (i === 11) {
      assert.ok(res.loop, '第 12 个任务应触发闭环');
      loopEvent = res.events.find((ev) => ev.type === 'loop');
    }
  }
  loop = game.state.loops[1];
  assert.equal(loop.round, 2);
  assert.equal(loop.tasks.length, 12);
  assert.ok(loop.tasks.every((t) => t.id.startsWith('r2-')));
  assert.ok(loopEvent, '应有闭环事件');
  assert.ok(loopEvent.rewards.length >= 2);
  assert.ok(loopEvent.rewards.some((r) => r.mother === true));
  const stats = loopEvent.stats;
  assert.ok(stats.board + stats.warehouse > 0);
});

test('棋盘满时奖励进入小仓库；仓库可堆叠、满仓折算金币；可取出回棋盘', () => {
  const game = newGame();
  // 填满棋盘
  game.state.cells = game.state.cells.map((cell) => cell || { kind: 'dust', level: 1 });
  assert.equal(emptySlots(game).length, 0);

  const first = game.grantItem({ kind: 'dust', level: 2 });
  assert.equal(first.where, 'warehouse');
  game.grantItem({ kind: 'dust', level: 2 });
  assert.equal(game.state.warehouse.length, 1);
  assert.equal(game.state.warehouse[0].count, 2);

  // 仓库装满
  while (game.warehouseCount() < CONFIG.warehouse.initial) {
    game.grantItem({ kind: 'dust', level: 3 });
  }
  const goldBefore = game.state.gold;
  const overflow = game.grantItem({ kind: 'dust', level: 4 });
  assert.equal(overflow.where, 'gold');
  assert.ok(game.state.gold > goldBefore);

  // 棋盘满时无法取出
  const fullTake = game.takeFromWarehouse(0);
  assert.equal(fullTake.ok, false);
  assert.equal(fullTake.reason, 'boardFull');

  // 腾出空格后取出
  game.state.cells[cellIndex(0, 0)] = null;
  const beforeCount = game.state.warehouse[0].count;
  const take = game.takeFromWarehouse(0);
  assert.equal(take.ok, true);
  assert.deepEqual(take.item, { kind: 'dust', level: 2 });
  assert.equal(game.state.warehouse[0].count, beforeCount - 1);
  assert.equal(game.state.cells[cellIndex(0, 0)].kind, 'dust');
  assert.equal(game.state.cells[cellIndex(0, 0)].level, 2);

  // 仓库视图
  const view = game.warehouseView();
  assert.equal(view.capacity, CONFIG.warehouse.initial);
  assert.equal(view.used, game.warehouseCount());
  assert.equal(view.canExpand, true);

  // 满载状态下点击母体产出：进入仓库而非报错
  const game2 = newGame();
  game2.state.cells = game2.state.cells.map((cell) => cell || { kind: 'dust', level: 1 });
  const mother = game2.state.cells.findIndex((c) => c && c.mother);
  const mr = Math.floor(mother / COLS);
  const mc = mother % COLS;
  game2.clickCell(mr, mc);
  const prod = game2.clickCell(mr, mc);
  assert.equal(prod.ok, true);
  assert.equal(prod.outputs[0].where, 'warehouse');
  assert.equal(game2.warehouseCount(), 1);
});

test('小仓库初始 4 格，可用宝石扩建，受最大容量与宝石数量约束', () => {
  const game = newGame();
  assert.equal(game.state.warehouseSlots, CONFIG.warehouse.initial);
  assert.equal(CONFIG.warehouse.initial, 4);
  const view0 = game.warehouseView();
  assert.equal(view0.capacity, 4);
  assert.equal(view0.expandCost, 8);

  // 首次扩建：4 → 6，消耗 8 宝石
  let res = game.expandWarehouse();
  assert.equal(res.ok, true);
  assert.equal(res.capacity, 6);
  assert.equal(res.cost, 8);
  assert.equal(game.state.gems, 22);

  // 第二次扩建：6 → 8，消耗 12 宝石
  res = game.expandWarehouse();
  assert.equal(res.ok, true);
  assert.equal(res.capacity, 8);
  assert.equal(res.cost, 12);
  assert.equal(game.state.gems, 10);

  // 第三次需要 16 宝石，宝石不足
  res = game.expandWarehouse();
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'noGems');
  assert.equal(game.state.warehouseSlots, 8);

  // 补足宝石后一直扩到上限
  game.state.gems = 10000;
  while (game.warehouseCapacity() < CONFIG.warehouse.max) {
    res = game.expandWarehouse();
    assert.equal(res.ok, true);
  }
  assert.equal(game.warehouseCapacity(), CONFIG.warehouse.max);
  res = game.expandWarehouse();
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'maxed');
});

test('旧存档迁移：忽略旧完成任务记录，重建本轮循环，保留资源与棋盘', () => {
  const legacy = JSON.stringify({
    volume: 1,
    gold: 40,
    gems: 12,
    energy: 20,
    level: 1,
    maxLevel: 3,
    wtUnlocked: false,
    done: ['v1-1'],
    timeline: { completed: ['v1-1', 'v1-2'] },
    cells: null,
  });
  const game = newGame(legacy);
  assert.equal(game.state.gold, 40);
  assert.equal(game.state.gems, 12);
  assert.equal(game.state.loops[1].round, 1);
  assert.equal(game.state.loops[1].tasks.length, 12);
  assert.deepEqual(game.state.warehouse, []);
  assert.equal('timeline' in game.state, false);

  // 旧版 12 格仓库存档：按实际物品数自动扩展到对应容量
  const oldWarehouse = JSON.stringify({
    gems: 5,
    warehouse: [{ kind: 'dust', level: 1, count: 6 }],
  });
  const migrated = newGame(oldWarehouse);
  assert.equal(migrated.warehouseCount(), 6);
  assert.equal(migrated.state.warehouseSlots, 6);
});

test('存档读取：保存后重新加载，循环轮次、任务与仓库内容保持一致', () => {
  let raw = null;
  const storage = {
    read: () => raw,
    write: (v) => {
      raw = String(v);
    },
  };
  let t = 1_700_000_000_000;
  const now = () => t;
  const game1 = new Game({ storage, now, random: () => 0 });
  const task = game1.state.loops[1].tasks[0];
  for (const it of task.items) {
    for (let k = 0; k < it.count; k += 1) {
      const slot = place(game1);
      game1.state.cells[cellIndex(slot.r, slot.c)] = { kind: it.kind, level: it.level };
    }
  }
  game1.submitTask(task.id);
  game1.state.warehouse.push({ kind: 'dust', level: 2, count: 3 });
  game1.save();

  const game2 = new Game({ storage, now, random: () => 0 });
  assert.equal(game2.state.loops[1].tasks.length, 11);
  assert.equal(game2.state.loops[1].tasks.some((t) => t.id === task.id), false);
  assert.equal(game2.warehouseCount(), 3);
});

test('多物品订单：本轮含组合订单，需集齐全部物品才可提交', () => {
  const game = newGame();
  const tasks = game.state.loops[1].tasks;
  const combos = tasks.filter((t) => t.items.length > 1);
  assert.equal(combos.length, 2, '第 1 轮应有 2 个组合订单');
  for (const combo of combos) {
    assert.ok(combo.text.startsWith('组合订单：'));
    const keys = combo.items.map((it) => `${it.kind}:${it.level}`);
    assert.equal(new Set(keys).size, keys.length, '组合订单内物品不可重复');
  }
  assert.ok(
    game.generateRoundTasks(1, 3).some((t) => t.items.length === 3),
    '第 3 轮起应出现三物品组合订单',
  );

  const combo = combos[0];
  const goldBefore = game.state.gold;
  // 只放入第一种物品：不能提交
  for (let k = 0; k < combo.items[0].count; k += 1) {
    const slot = place(game);
    game.state.cells[cellIndex(slot.r, slot.c)] = {
      kind: combo.items[0].kind,
      level: combo.items[0].level,
    };
  }
  let res = game.submitTask(combo.id);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'missing');
  assert.equal(game.state.gold, goldBefore);
  assert.equal(game.state.loops[1].tasks.length, 12);

  // 补齐其余物品：可提交，全部物品被清除
  for (let i = 1; i < combo.items.length; i += 1) {
    const it = combo.items[i];
    for (let k = 0; k < it.count; k += 1) {
      const slot = place(game);
      game.state.cells[cellIndex(slot.r, slot.c)] = { kind: it.kind, level: it.level };
    }
  }
  const node = game.taskNodeView(combo);
  assert.equal(node.combo, true);
  assert.equal(node.ready, true);
  res = game.submitTask(combo.id);
  assert.equal(res.ok, true);
  assert.equal(res.gold, combo.gold);
  assert.equal(game.state.gold, goldBefore + combo.gold);
  for (const it of combo.items) {
    assert.equal(game.boardCount(it.kind, it.level), 0);
  }
});

test('图鉴：初始解锁碎石子母体，产出/合成/母体升级后逐级解锁并持久化', () => {
  let raw = null;
  const storage = {
    read: () => raw,
    write: (v) => {
      raw = String(v);
    },
  };
  let t = 1_700_000_000_000;
  const now = () => t;
  const game = new Game({ storage, now, random: () => 0 });

  let view = game.codexView();
  assert.equal(view.total, 38);
  assert.equal(view.chains.length, 6);
  assert.equal(view.recipes.length, 2);
  const dust = () => game.codexView().chains.find((c) => c.kind === 'dust');
  assert.equal(dust().mothers[0].unlocked, true, '初始母体应解锁');
  assert.equal(dust().levels[0].unlocked, false, '未产出的子件不应解锁');
  assert.equal(view.got, 1);

  // 母体产出碎石子 Lv1
  game.clickCell(4, 3);
  game.clickCell(4, 3);
  assert.equal(dust().levels[0].unlocked, true);

  // 两个碎石子 Lv1 合成 → 解锁 Lv2
  const a = put(game, 'dust', 1);
  const b = put(game, 'dust', 1);
  game.selected = null;
  game.clickCell(a.r, a.c);
  const merged = game.clickCell(b.r, b.c);
  assert.equal(merged.kind, 'merge');
  assert.equal(dust().levels[1].unlocked, true);

  // 母体合并升级 → 解锁母体 Lv2
  game.state.cells[cellIndex(4, 2)] = { kind: 'dust', level: 1, mother: true };
  game.selected = null;
  game.clickCell(4, 3);
  const motherMerge = game.clickCell(4, 2);
  assert.equal(motherMerge.kind, 'motherMerge');
  assert.equal(dust().mothers[1].unlocked, true);

  // 配方合成解锁线虫
  const c = put(game, 'cell', 1);
  const n = put(game, 'nerve', 1);
  game.selected = null;
  game.clickCell(c.r, c.c);
  const recipe = game.clickCell(n.r, n.c);
  assert.equal(recipe.kind, 'recipe');
  const worm = game.codexView().chains.find((x) => x.kind === 'worm');
  assert.equal(worm.levels[0].unlocked, true);

  // 重新加载后图鉴解锁记录保留
  game.save();
  const reloaded = new Game({ storage, now, random: () => 0 });
  const wormAfter = reloaded.codexView().chains.find((x) => x.kind === 'worm');
  const dustAfter = reloaded.codexView().chains.find((x) => x.kind === 'dust');
  assert.equal(wormAfter.levels[0].unlocked, true);
  assert.equal(dustAfter.levels[1].unlocked, true);
  assert.equal(dustAfter.mothers[1].unlocked, true);
});

test('回归：冰冻格解冻、能量不足、升级解锁第二卷、第二卷任务池', () => {
  const game = newGame();
  // 冰冻格（0,0）用碎石子 Lv1 解冻
  const slot = place(game);
  game.state.cells[cellIndex(slot.r, slot.c)] = { kind: 'dust', level: 1 };
  game.clickCell(slot.r, slot.c);
  const thaw = game.clickCell(0, 0);
  assert.equal(thaw.ok, true);
  assert.equal(game.state.cells[cellIndex(0, 0)].kind, 'dust');
  assert.equal(game.state.cells[cellIndex(0, 0)].level, 2);

  // 能量不足：母体首次点击为选中，再点一次才产出
  game.state.energy = 0;
  game.selected = null;
  game.clickCell(4, 3);
  const noEnergy = game.clickCell(4, 3);
  assert.equal(noEnergy.ok, false);
  assert.equal(noEnergy.reason, 'noEnergy');

  // 升级解锁第二卷
  game.state.maxLevel = 6;
  game.state.gold = 200;
  const up = game.upgrade();
  assert.equal(up.level, 2);
  assert.equal(game.state.wtUnlocked, true);

  const enter = game.enterVolume(2);
  assert.equal(enter.ok, true);
  const mothers = game.state.cells.filter((c) => c && c.mother);
  assert.equal(mothers.length, 3);
  const kinds = new Set(mothers.map((m) => m.kind));
  assert.deepEqual([...kinds].sort(), ['cell', 'nerve', 'vessel']);

  const tl = game.timelineView();
  assert.equal(tl.volume, 2);
  assert.equal(tl.total, CONFIG.loop.size);
  assert.equal(tl.nodes.length, CONFIG.loop.size);
  assert.ok(tl.nodes.every((n) => n.items.length >= 1));
});
