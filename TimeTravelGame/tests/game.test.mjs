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
import { CONFIG, clampMotherMultiplier } from '../src/config.js';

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

test('母体交互：首次点击选中，之后每次点击产出 1 个子件且保持选中；切换其它部件取消选中；点同级同类母体合并升级', () => {
  const game = newGame();
  // 第一卷母体位于 (4,3)：第一次点击仅选中，不扣能量、不产出
  let res = game.clickCell(4, 3);
  assert.equal(res.ok, true);
  assert.equal(res.kind, 'selectMother');
  assert.deepEqual(game.selected, { r: 4, c: 3 });
  assert.equal(game.state.energy, 30);
  assert.equal(res.outputs, undefined);
  const dustBefore = game.state.cells.filter(
    (c) => c && !c.mother && c.kind === 'dust' && c.level === 1,
  ).length;
  assert.equal(dustBefore, 0);

  // 再次点击已选中的母体：产出 1 个子件，消耗 1 点能量，选中状态保持
  res = game.clickCell(4, 3);
  assert.equal(res.ok, true);
  assert.equal(game.state.energy, 29);
  assert.equal(res.outputs.length, 1);
  assert.equal(res.outputs[0].level, 1);
  assert.equal(res.cost, 1);
  assert.deepEqual(game.selected, { r: 4, c: 3 });
  assert.equal(game.state.cells[cellIndex(4, 3)].mother, true);

  // 后续再点同一母体：每次再产出 1 个子件，母体仍保持选中
  res = game.clickCell(4, 3);
  assert.equal(res.ok, true);
  assert.equal(game.state.energy, 28);
  assert.equal(res.outputs.length, 1);
  assert.deepEqual(game.selected, { r: 4, c: 3 });
  const dusts = game.state.cells.filter((c) => c && !c.mother && c.kind === 'dust' && c.level === 1);
  assert.equal(dusts.length, 2);

  // 切换到其它部件：母体选中状态丢失，改为选中该部件
  const childIdx = game.state.cells.findIndex((c) => c && !c.mother && c.kind === 'dust');
  const childSlot = { r: Math.floor(childIdx / COLS), c: childIdx % COLS };
  const childSel = game.clickCell(childSlot.r, childSlot.c);
  assert.equal(childSel.ok, true);
  assert.equal(childSel.kind, 'select');
  assert.deepEqual(game.selected, childSlot);

  // 选中后点同级同类母体，合并升级为 Lv2（落在被点的母体格）
  game.state.cells[cellIndex(4, 2)] = { kind: 'dust', level: 1, mother: true };
  game.selected = null;
  const sel = game.clickCell(4, 3);
  assert.equal(sel.ok, true);
  assert.equal(sel.kind, 'selectMother');
  assert.deepEqual(game.selected, { r: 4, c: 3 });
  res = game.clickCell(4, 2);
  assert.equal(res.ok, true);
  assert.equal(res.kind, 'motherMerge');
  assert.equal(res.level, 2);
  assert.equal(game.state.cells[cellIndex(4, 2)].level, 2);
  assert.equal(game.state.cells[cellIndex(4, 2)].mother, true);
  assert.equal(game.state.cells[cellIndex(4, 3)], null);

  // Lv2 母体（倍数 x1）：先点击选中，再点每次仍只产出 1 个 Lv1 子件
  const before = game.state.cells.filter((c) => c && !c.mother && c.kind === 'dust').length;
  const sel2 = game.clickCell(4, 2);
  assert.equal(sel2.kind, 'selectMother');
  const prod = game.clickCell(4, 2);
  assert.equal(prod.ok, true);
  assert.equal(prod.outputs.length, 1);
  assert.equal(prod.outputs[0].level, 1);
  const after = game.state.cells.filter((c) => c && !c.mother && c.kind === 'dust').length;
  assert.equal(after, before + 1);

  // Lv3 封顶：两个 Lv3 母体合并失败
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
  const sel = game2.clickCell(mr, mc);
  assert.equal(sel.kind, 'selectMother');
  const prod = game2.clickCell(mr, mc);
  assert.equal(prod.ok, true);
  assert.equal(prod.outputs.length, 1);
  assert.equal(prod.outputs[0].where, 'warehouse');
  assert.equal(game2.warehouseCount(), 1);
});

test('小仓库初始 5 格（5×3 共 15 格），逐格扩建，费用递增并受最大容量与宝石约束', () => {
  const game = newGame();
  assert.equal(game.state.warehouseSlots, CONFIG.warehouse.initial);
  assert.equal(CONFIG.warehouse.initial, 5);
  assert.equal(CONFIG.warehouse.max, 15);
  const view0 = game.warehouseView();
  assert.equal(view0.capacity, 5);
  assert.equal(view0.canExpand, true);
  assert.equal(view0.expandCost, 8);

  // 首次扩建：5 → 6，消耗 8 宝石
  let res = game.expandWarehouse();
  assert.equal(res.ok, true);
  assert.equal(res.capacity, 6);
  assert.equal(res.cost, 8);
  assert.equal(game.state.gems, 22);

  // 第二次扩建：6 → 7，消耗 12 宝石
  res = game.expandWarehouse();
  assert.equal(res.ok, true);
  assert.equal(res.capacity, 7);
  assert.equal(res.cost, 12);
  assert.equal(game.state.gems, 10);

  // 第三次需要 16 宝石，宝石不足
  res = game.expandWarehouse();
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'noGems');
  assert.equal(game.state.warehouseSlots, 7);

  // 补足宝石后一直扩到上限 15
  game.state.gems = 10000;
  while (game.warehouseCapacity() < CONFIG.warehouse.max) {
    res = game.expandWarehouse();
    assert.equal(res.ok, true);
    assert.equal(res.capacity, game.warehouseCapacity());
  }
  assert.equal(game.warehouseCapacity(), 15);
  const maxView = game.warehouseView();
  assert.equal(maxView.canExpand, false);
  assert.equal(maxView.expandCost, null);
  res = game.expandWarehouse();
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'maxed');
});

test('拖拽入仓：可将棋盘部件移入小仓库腾出空格；冰冻格、空格、仓库满时不可移', () => {
  const game = newGame();
  // 棋盘全满
  game.state.cells = game.state.cells.map((cell) => cell || { kind: 'dust', level: 2 });
  assert.equal(emptySlots(game).length, 0);

  // 冰冻格不可移入
  const frozen = game.moveToWarehouse(0, 0);
  assert.equal(frozen.ok, false);
  assert.equal(frozen.reason, 'frozen');

  // 找三个非冰冻格（第一卷首行含冰冻格）
  const picks = [];
  for (let r = 0; r < ROWS && picks.length < 3; r += 1) {
    for (let c = 0; c < COLS && picks.length < 3; c += 1) {
      const cell = game.state.cells[cellIndex(r, c)];
      if (cell && cell.kind !== 'frozen') picks.push({ r, c });
    }
  }
  const [a, b, c3] = picks;

  // 移入子件：棋盘腾出空格，仓库记录 1 件
  const first = game.moveToWarehouse(a.r, a.c);
  assert.equal(first.ok, true);
  assert.deepEqual(first.item, { kind: 'dust', level: 2 });
  assert.equal(game.state.cells[cellIndex(a.r, a.c)], null);
  assert.equal(game.warehouseCount(), 1);
  assert.equal(emptySlots(game).length, 1);

  // 再移同种部件：仓库堆叠为 2 件
  const second = game.moveToWarehouse(b.r, b.c);
  assert.equal(second.ok, true);
  assert.equal(game.state.warehouse.length, 1);
  assert.equal(game.state.warehouse[0].count, 2);
  assert.equal(emptySlots(game).length, 2);

  // 空格不可移
  const empty = game.moveToWarehouse(a.r, a.c);
  assert.equal(empty.ok, false);
  assert.equal(empty.reason, 'empty');

  // 仓库装满后不可再移入，棋盘部件保留
  while (game.warehouseCount() < game.warehouseCapacity()) {
    game.grantItem({ kind: 'worm', level: 3 });
  }
  const fullRes = game.moveToWarehouse(c3.r, c3.c);
  assert.equal(fullRes.ok, false);
  assert.equal(fullRes.reason, 'warehouseFull');
  assert.ok(game.state.cells[cellIndex(c3.r, c3.c)]);

  // 被选中的母体移入仓库后取消选中，且仓库保留母体标记
  game.state.warehouse = [];
  game.state.cells[cellIndex(4, 3)] = { kind: 'dust', level: 1, mother: true };
  game.selected = null;
  game.clickCell(4, 3);
  assert.deepEqual(game.selected, { r: 4, c: 3 });
  const moved = game.moveToWarehouse(4, 3);
  assert.equal(moved.ok, true);
  assert.equal(moved.item.mother, true);
  assert.equal(game.selected, null);
  assert.equal(game.state.cells[cellIndex(4, 3)], null);
  assert.equal(
    game.state.warehouse.some((s) => s.mother && s.kind === 'dust' && s.count === 1),
    true,
  );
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

  // 旧版 4 格仓库容量按新初始 5 格归一化
  const oldSlots = JSON.stringify({ gems: 5, warehouseSlots: 4, warehouse: [] });
  const normalized = newGame(oldSlots);
  assert.equal(normalized.warehouseCapacity(), 5);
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

  // 母体先选中再点击产出碎石子 Lv1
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

  // 能量不足：母体选中后再次点击产出失败并弹出补能窗
  game.state.energy = 0;
  game.selected = null;
  const selMother = game.clickCell(4, 3);
  assert.equal(selMother.ok, true);
  assert.equal(selMother.kind, 'selectMother');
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

test('母体倍数：1-3 卷最高 x2，点击按钮循环切换；倍数决定产出子件等级并同步能量消耗', () => {
  const game = newGame();
  assert.equal(game.currentMultiplier(), 1);
  assert.equal(game.multiplierMax(), 2);
  assert.deepEqual(game.availableMultipliers(), [1, 2]);

  let res = game.cycleMultiplier();
  assert.equal(res.ok, true);
  assert.equal(res.multiplier, 2);
  assert.equal(game.currentMultiplier(), 2);
  res = game.cycleMultiplier();
  assert.equal(res.multiplier, 1);

  // x2 产出：能量 -2，产出 1 个碎石子 Lv2（等级 = 倍数，而不是 2 个 Lv1）
  game.cycleMultiplier();
  assert.equal(game.currentMultiplier(), 2);
  const sel = game.clickCell(4, 3);
  assert.equal(sel.kind, 'selectMother');
  const prod = game.clickCell(4, 3);
  assert.equal(prod.ok, true);
  assert.equal(prod.cost, 2);
  assert.equal(game.state.energy, 28);
  assert.equal(prod.outputs.length, 1);
  assert.equal(prod.outputs[0].kind, 'dust');
  assert.equal(prod.outputs[0].level, 2);
  assert.deepEqual(game.selected, { r: 4, c: 3 }, '产出后母体保持选中');
  const dusts = game.state.cells.filter(
    (c) => c && !c.mother && c.kind === 'dust' && c.level === 1,
  );
  assert.equal(dusts.length, 0, '不应产出多个 Lv1 子件');
  const dustLv2 = game.state.cells.filter(
    (c) => c && !c.mother && c.kind === 'dust' && c.level === 2,
  );
  assert.equal(dustLv2.length, 1, '应产出 1 个 Lv2 子件');

  // 能量不足当前倍数：不扣能量、返回 noEnergy
  game.state.energy = 1;
  game.selected = null;
  game.clickCell(4, 3);
  const fail = game.clickCell(4, 3);
  assert.equal(fail.ok, false);
  assert.equal(fail.reason, 'noEnergy');
  assert.equal(game.state.energy, 1);
  assert.equal(fail.cost, 2);
});

test('母体倍数：4-6 卷最高 x4；能量>150 出现 x8；能量<=150 回落 x4；退出再进入恢复最高 x4', () => {
  // 纯规则函数校验 4-6 卷与持久化回落
  assert.equal(clampMotherMultiplier(8, 4, 200, { restore: true }), 4);
  assert.equal(clampMotherMultiplier(8, 4, 200), 8);
  assert.equal(clampMotherMultiplier(8, 4, 150), 4);
  assert.equal(clampMotherMultiplier(8, 6, 151, { restore: true }), 4);
  assert.equal(clampMotherMultiplier(4, 3, 151), 4);
  assert.equal(clampMotherMultiplier(4, 3, 150), 2);

  const game = newGame();
  // 当前仅开放 1-2 卷，直接以卷号 4 校验规则
  game.state.volume = 4;
  game.state.energy = 100;
  game.state.multiplier = 1;
  assert.equal(game.multiplierMax(), 4);
  assert.deepEqual(game.availableMultipliers(), [1, 2, 4]);
  assert.equal(game.cycleMultiplier().multiplier, 2);
  assert.equal(game.cycleMultiplier().multiplier, 4);
  assert.equal(game.cycleMultiplier().multiplier, 1);

  // 能量 149/150 不出现 x8
  game.state.energy = 150;
  assert.equal(game.multiplierMax(), 4);
  assert.equal(game.cycleMultiplier().multiplier, 2);

  // 能量超过 150：出现 x8
  game.state.energy = 151;
  assert.equal(game.multiplierMax(), 8);
  assert.deepEqual(game.availableMultipliers(), [1, 2, 4, 8]);
  game.state.multiplier = 4;
  assert.equal(game.cycleMultiplier().multiplier, 8);
  assert.equal(game.currentMultiplier(), 8);

  // x8 产出：消耗 8 能量、产出 1 个等级封顶（碎石子链最高 Lv6）的子件；能量回落至 150 以下后自动回落到 x4
  game.state.cells = buildFullCleanCells();
  game.state.cells[cellIndex(4, 3)] = { kind: 'dust', level: 1, mother: true };
  game.selected = null;
  game.clickCell(4, 3);
  const prod = game.clickCell(4, 3);
  assert.equal(prod.ok, true);
  assert.equal(prod.cost, 8);
  assert.equal(game.state.energy, 143);
  assert.equal(prod.outputs.length, 1);
  assert.equal(prod.outputs[0].level, 6);
  assert.equal(game.currentMultiplier(), 4);
  assert.ok(prod.events.some((ev) => ev.type === 'toast' && ev.text.includes('回落为 x4')));
  assert.ok(prod.events.some((ev) => ev.type === 'toast' && ev.text.includes('最高 Lv.6')));
  assert.deepEqual(game.selected, { r: 4, c: 3 });

  // 能量 <=150 时切换倍数不会出现 x8（4 → 1）
  game.state.multiplier = 4;
  assert.equal(game.cycleMultiplier().multiplier, 1);

  // 保存 x8 后重新加载：不保留 x8，回落至卷上限（当前卷 1 为 x2）
  let raw = null;
  const storage = {
    read: () => raw,
    write: (v) => {
      raw = String(v);
    },
  };
  let t = 1_700_000_000_000;
  const now = () => t;
  const g1 = new Game({ storage, now, random: () => 0 });
  g1.state.multiplier = 2;
  g1.save();
  const g2 = new Game({ storage, now, random: () => 0 });
  assert.equal(g2.currentMultiplier(), 2, 'x2 在 1-3 卷内重载后保留');
  g1.state.multiplier = 8;
  g1.save();
  const g3 = new Game({ storage, now, random: () => 0 });
  assert.equal(g3.currentMultiplier(), 2, 'x8 不持久化，重载后回落至当前卷上限');
});

function setSingleTask(game, items) {
  const task = { id: 'hint-task', text: '提示测试任务', gold: 5, items };
  game.state.loops[1].tasks = [task];
  return task;
}

test('任务提示：已满足则停止；缺少对应部件则提示母体产出', () => {
  const game = newGame();
  game.state.cells = buildFullCleanCells();
  game.state.cells[cellIndex(4, 3)] = { kind: 'dust', level: 1, mother: true };
  setSingleTask(game, [{ kind: 'dust', level: 1, count: 1 }]);

  let hint = game.taskHint('hint-task');
  assert.equal(hint.ok, true);
  assert.equal(hint.satisfied, false);
  assert.equal(hint.action.action, 'produce');
  assert.equal(hint.action.kind, 'dust');
  assert.equal(hint.action.level, 1);
  assert.equal(hint.action.cells.length, 1);
  assert.equal(hint.action.cells[0].r, 4);
  assert.equal(hint.action.cells[0].c, 3);

  put(game, 'dust', 1);
  hint = game.taskHint('hint-task');
  assert.equal(hint.satisfied, true);
  assert.equal(hint.action.action, 'done');
  assert.equal(game.taskHint('nope').ok, false);
});

test('任务提示：存在需要合并的子部件则高亮合并对；已满足的部件会被预留', () => {
  const game = newGame();
  game.state.cells = buildFullCleanCells();
  game.state.cells[cellIndex(4, 3)] = { kind: 'dust', level: 1, mother: true };
  setSingleTask(game, [{ kind: 'dust', level: 2, count: 1 }]);

  let hint = game.taskHint('hint-task');
  assert.equal(hint.action.action, 'produce', '无子件时先提示母体');

  const a = put(game, 'dust', 1);
  const b = put(game, 'dust', 1);
  hint = game.taskHint('hint-task');
  assert.equal(hint.action.action, 'merge');
  assert.equal(hint.action.via, 'same');
  assert.equal(hint.action.out.kind, 'dust');
  assert.equal(hint.action.out.level, 2);
  const keys = hint.action.cells.map((p) => `${p.r},${p.c}`).sort();
  assert.deepEqual(keys, [`${a.r},${a.c}`, `${b.r},${b.c}`].sort());

  // 只有一个低一级子件：还需再产出一个 → 提示母体
  game.state.cells[cellIndex(b.r, b.c)] = null;
  hint = game.taskHint('hint-task');
  assert.equal(hint.action.action, 'produce');

  // 组合订单预留：单细胞先满足第一个需求，线虫还需再产出一个单细胞
  const game2 = newGame();
  game2.state.cells = buildFullCleanCells();
  game2.state.cells[cellIndex(2, 1)] = { kind: 'cell', level: 1, mother: true };
  game2.state.cells[cellIndex(4, 3)] = { kind: 'nerve', level: 1, mother: true };
  setSingleTask(game2, [
    { kind: 'cell', level: 1, count: 1 },
    { kind: 'worm', level: 1, count: 1 },
  ]);
  put(game2, 'cell', 1);
  put(game2, 'nerve', 1);
  hint = game2.taskHint('hint-task');
  assert.equal(hint.action.action, 'produce');
  assert.equal(hint.action.kind, 'cell');
});

test('任务提示：配方合并高亮两个子件；倍数与所需等级不符时提示切换倍数', () => {
  const game = newGame();
  game.state.cells = buildFullCleanCells();
  game.state.cells[cellIndex(2, 1)] = { kind: 'cell', level: 1, mother: true };
  game.state.cells[cellIndex(4, 3)] = { kind: 'nerve', level: 1, mother: true };
  setSingleTask(game, [{ kind: 'worm', level: 1, count: 1 }]);

  let hint = game.taskHint('hint-task');
  assert.equal(hint.action.action, 'produce');
  assert.ok(['cell', 'nerve'].includes(hint.action.kind));

  const c = put(game, 'cell', 1);
  const n = put(game, 'nerve', 1);
  hint = game.taskHint('hint-task');
  assert.equal(hint.action.action, 'merge');
  assert.equal(hint.action.via, 'recipe');
  assert.equal(hint.action.out.kind, 'worm');
  const keys = hint.action.cells.map((p) => `${p.r},${p.c}`).sort();
  assert.deepEqual(keys, [`${c.r},${c.c}`, `${n.r},${n.c}`].sort());

  // 倍数 x2 时任务需要 Lv1：提示切换倍数
  const game2 = newGame();
  game2.state.cells = buildFullCleanCells();
  game2.state.cells[cellIndex(4, 3)] = { kind: 'dust', level: 1, mother: true };
  game2.state.multiplier = 2;
  setSingleTask(game2, [{ kind: 'dust', level: 1, count: 1 }]);
  const hint2 = game2.taskHint('hint-task');
  assert.equal(hint2.action.action, 'multiplier');
  assert.equal(hint2.action.targetMultiplier, 1);

  // 倍数 x2 时任务需要 Lv2：直接提示母体产出 Lv2
  setSingleTask(game2, [{ kind: 'dust', level: 2, count: 1 }]);
  const hint3 = game2.taskHint('hint-task');
  assert.equal(hint3.action.action, 'produce');
  assert.equal(hint3.action.level, 2);
});

function buildFullCleanCells() {
  return new Array(COLS * ROWS).fill(null);
}

test('暴击怒气：按产出等级累加怒气，满100后下次产出触发暴击并清零', () => {
  const game = newGame();
  game.state.cells = buildFullCleanCells();
  game.state.cells[cellIndex(4, 3)] = { kind: 'dust', level: 1, mother: true };
  game.selected = { r: 4, c: 3 };

  assert.equal(game.rageView().rage, 0);
  let res = game.tapMother(4, 3);
  assert.equal(res.ok, true);
  assert.equal(res.crit, false);
  assert.equal(res.outputs[0].level, 1);
  assert.equal(game.state.rage, 1, '产出 Lv1 子件 +1 怒气');

  game.cycleMultiplier(); // x2
  res = game.tapMother(4, 3);
  assert.equal(res.outputs[0].level, 2);
  assert.equal(game.state.rage, 3, '再产出 Lv2 子件 +2 怒气');

  game.cycleMultiplier(); // x1，再产一次 → 4
  res = game.tapMother(4, 3);
  assert.equal(game.state.rage, 4);
  assert.equal(res.crit, false);

  // 怒气 100：下一次产出必定暴击，消耗全部怒气并累加一次大循环计数
  game.state.rage = CONFIG.rage.max;
  game.state.rageFills = 0;
  res = game.tapMother(4, 3);
  assert.equal(res.ok, true);
  assert.equal(res.crit, true);
  assert.equal(res.critRolled, 5);
  assert.equal(res.critTier, 0);
  assert.equal(res.output ?? res.outputs[0].level, 5);
  assert.equal(res.outputs[0].level, Math.min(maxLevelOf('dust'), res.critRolled));
  assert.equal(game.state.rage, 0, '暴击后怒气清零');
  assert.equal(game.state.rageFills, 1);
  assert.ok(res.events.some((e) => e.type === 'toast' && e.text.includes('暴击')));
});

test('暴击循环：每7次一大循环，1-3次/4-6次/第7次分三档概率，超出链最高等级封顶', () => {
  // 档位划分与概率表
  const g = newGame();
  g.state.rageFills = 0;
  let v = g.rageView();
  assert.equal(v.pos, 1);
  assert.equal(v.tier, 0);
  assert.deepEqual(v.levels, [5, 6, 7]);
  assert.deepEqual(v.weights, [60, 30, 10]);

  g.state.rageFills = 3;
  v = g.rageView();
  assert.equal(v.pos, 4);
  assert.equal(v.tier, 1);
  assert.deepEqual(v.levels, [6, 7, 8]);
  assert.deepEqual(v.weights, [65, 20, 15]);

  g.state.rageFills = 6;
  v = g.rageView();
  assert.equal(v.pos, 7);
  assert.equal(v.tier, 2);
  assert.deepEqual(v.levels, [7, 8, 9]);
  assert.deepEqual(v.weights, [60, 20, 20]);

  g.state.rageFills = 7;
  v = g.rageView();
  assert.equal(v.pos, 1, '第8次回到下一大循环第1次');
  assert.equal(v.tier, 0);

  // 概率抽样边界（random 为 [0,1) 的确定性取值）
  g.state.rageFills = 0;
  assert.equal(newGameFrom(g, 0).rollRageLevel().level, 5);
  assert.equal(newGameFrom(g, 0.59).rollRageLevel().level, 5);
  assert.equal(newGameFrom(g, 0.6).rollRageLevel().level, 6);
  assert.equal(newGameFrom(g, 0.89).rollRageLevel().level, 6);
  assert.equal(newGameFrom(g, 0.9).rollRageLevel().level, 7);
  g.state.rageFills = 3;
  assert.equal(newGameFrom(g, 0).rollRageLevel().level, 6);
  assert.equal(newGameFrom(g, 0.65).rollRageLevel().level, 7);
  assert.equal(newGameFrom(g, 0.85).rollRageLevel().level, 8);
  g.state.rageFills = 6;
  assert.equal(newGameFrom(g, 0).rollRageLevel().level, 7);
  assert.equal(newGameFrom(g, 0.6).rollRageLevel().level, 8);
  assert.equal(newGameFrom(g, 0.8).rollRageLevel().level, 9);

  // 碎石子链最高 Lv6：奖励档位掷出 7/8/9 时封顶为 6
  const t3 = newGame();
  t3.state.cells = buildFullCleanCells();
  t3.state.cells[cellIndex(4, 3)] = { kind: 'dust', level: 1, mother: true };
  t3.selected = { r: 4, c: 3 };
  t3.state.rage = 100;
  t3.state.rageFills = 6;
  const r3 = t3.tapMother(4, 3);
  assert.equal(r3.crit, true);
  assert.equal(r3.critTier, 2);
  assert.equal(r3.critRolled, 7);
  assert.equal(r3.critCapped, true);
  assert.equal(r3.outputs[0].level, 6, '超出链最高等级时按最高等级产出');
  assert.equal(t3.state.rageFills, 7);

  // 第二卷细胞链最高 Lv4：普通暴击掷出 Lv5 也封顶为 4，且不额外产生 Lv5
  const cellGame = newGame();
  cellGame.state.cells = buildFullCleanCells();
  cellGame.state.cells[cellIndex(4, 3)] = { kind: 'cell', level: 1, mother: true };
  cellGame.selected = { r: 4, c: 3 };
  cellGame.state.rage = 100;
  cellGame.state.rageFills = 0;
  const rc = cellGame.tapMother(4, 3);
  assert.equal(rc.crit, true);
  assert.equal(rc.critRolled, 5);
  assert.equal(rc.critCapped, true);
  assert.equal(rc.outputs[0].level, maxLevelOf('cell'));
  assert.equal(maxLevelOf('cell'), 4);
});

function newGameFrom(game, randomValue) {
  const clone = Object.create(Game.prototype);
  clone.state = game.state;
  clone.random = () => randomValue;
  return clone;
}

test('流星：当日消耗能量累积0-1000，500/750/1000各触发一次并携带至少3级部件、优先订单部件', () => {
  let now = 1_700_000_000_000;
  const storage = createMemoryStorageAdapter(null);
  const game = new Game({ storage, now: () => now, random: () => 0 });
  game.state.cells = buildFullCleanCells();
  game.state.cells[cellIndex(4, 3)] = { kind: 'dust', level: 1, mother: true };
  game.selected = { r: 4, c: 3 };

  // 当前订单只需神经纤维 Lv4 → 流星优先携带该部件（minLevel=3 不降级）
  game.ensureLoop().tasks = [
    { id: 'meteor-task', text: '流星优先测试', gold: 10, items: [{ kind: 'nerve', level: 4, count: 1 }] },
  ];

  const events = [];
  let r = game.addDailyEnergy(499, events);
  assert.equal(game.state.meteor.progress, 499);
  assert.equal(r.triggered.length, 0);

  // 再消耗 1 点能量（母体 x1 产出）正好满 500 → 第一次流星
  game.state.energy = 100;
  const prod = game.tapMother(4, 3);
  assert.equal(prod.ok, true);
  assert.equal(game.state.meteor.progress, 500);
  assert.equal(prod.meteor.triggered.length, 1);
  const first = prod.meteor.triggered[0];
  assert.equal(first.threshold, 500);
  assert.ok(first.budget >= 50 && first.budget <= 70, '500档预算 50~70');
  assert.ok(first.parts.length >= 1);
  assert.ok(first.parts.every((p) => p.level >= CONFIG.meteor.minLevel), '至少3级起步');
  assert.ok(first.parts.every((p) => p.kind === 'nerve' && p.level === 4), '优先当前订单任务部件');
  const sum500 = first.parts.reduce((s, p) => s + p.level, 0);
  assert.ok(sum500 <= first.budget && sum500 > first.budget - CONFIG.meteor.minLevel);
  assert.ok(events.concat(prod.events).some((e) => e.type === 'toast' && e.text.includes('外太空资源 500')));

  // 750 档：预算 70~90，仍优先订单部件
  r = game.addDailyEnergy(250, events);
  assert.equal(game.state.meteor.progress, 750);
  assert.equal(r.triggered.length, 1);
  const second = r.triggered[0];
  assert.equal(second.threshold, 750);
  assert.ok(second.budget >= 70 && second.budget <= 90);
  assert.ok(second.parts.every((p) => p.level >= 3));
  assert.ok(second.parts.every((p) => p.kind === 'nerve'));

  // 1000 档：预算 100~120，达到上限后不再累积/触发
  r = game.addDailyEnergy(250, events);
  assert.equal(game.state.meteor.progress, 1000);
  assert.equal(r.triggered.length, 1);
  const third = r.triggered[0];
  assert.equal(third.threshold, 1000);
  assert.ok(third.budget >= 100 && third.budget <= 120);
  assert.ok(third.parts.every((p) => p.level >= 3));

  const overflow = game.addDailyEnergy(80, events);
  assert.equal(overflow.gained, 0);
  assert.equal(overflow.triggered.length, 0);
  assert.equal(game.state.meteor.progress, 1000);
  assert.equal(game.state.meteor.claimed.length, 3);

  // 次日重置：进度归零、三档可再次触发；怒气与仓库等其它数据不受影响
  now += 24 * 3600 * 1000;
  const resetView = game.meteorView();
  assert.equal(resetView.progress, 0);
  assert.equal(resetView.claimedCount ?? game.state.meteor.claimed.length, 0);
  assert.equal(resetView.milestones.some((m) => m.claimed), false);
  const nextDay = game.addDailyEnergy(500, events);
  assert.equal(nextDay.triggered.length, 1);
  assert.equal(nextDay.triggered[0].threshold, 500);
});

test('流星：非优先时所有子部件都有可能，等级均不低于3；存档保留怒气/资源并在跨日读取时重置', () => {
  let now = 1_700_000_000_000;
  const storage = createMemoryStorageAdapter(null);
  const game = new Game({ storage, now: () => now, random: () => 0.999 });
  game.state.cells = buildFullCleanCells();
  // 用满预算档验证通用池：不锁定单一订单部件
  game.ensureLoop().tasks = [];
  const reward = game.sendMeteor({ at: 1000, min: 100, max: 120 }, []);
  assert.ok(reward.budget >= 100 && reward.budget <= 120);
  assert.equal(reward.budget, 120);
  assert.ok(reward.parts.length > 0);
  assert.ok(reward.parts.every((p) => p.level >= 3));
  const kinds = new Set(reward.parts.map((p) => p.kind));
  assert.ok(kinds.size >= 1);
  assert.ok(reward.items.every((it) => it.count >= 1));
  const sum = reward.parts.reduce((s, p) => s + p.level, 0);
  assert.ok(sum <= reward.budget && sum > reward.budget - 3);

  // 存档持久化：怒气、循环计数、当日资源进度与已领取档位
  game.state.rage = 37;
  game.state.rageFills = 3;
  game.state.meteor = { date: '2023-11-15', progress: 640, claimed: [500] };
  game.save();
  const reloaded = new Game({ storage, now: () => now, random: () => 0 });
  assert.equal(reloaded.state.rage, 37);
  assert.equal(reloaded.state.rageFills, 3);
  assert.equal(reloaded.state.meteor.progress, 640);
  assert.deepEqual(reloaded.state.meteor.claimed, [500]);

  // 跨日读取：外太空资源重置，怒气保留
  now += 24 * 3600 * 1000;
  const nextDay = new Game({ storage, now: () => now, random: () => 0 });
  assert.equal(nextDay.state.rage, 37);
  assert.equal(nextDay.state.rageFills, 3);
  assert.equal(nextDay.state.meteor.progress, 0);
  assert.deepEqual(nextDay.state.meteor.claimed, []);
});
