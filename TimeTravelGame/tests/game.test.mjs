import test from 'node:test';
import assert from 'node:assert/strict';

import { CONFIG, COLS, ROWS, maxEnergyFor, productionFor, upgradeCostFor } from '../src/config.js';
import {
  TASKS_V1,
  TASKS_V2,
  itemName,
  maxLevelOf,
  findRecipe,
} from '../src/data.js';
import { createMemoryStorageAdapter } from '../src/storage.js';
import {
  Game,
  cellIndex,
  isValidCell,
  buildVolume,
  createInitialState,
} from '../src/engine.js';

const NOW = 1_800_000_000_000;

function makeGame({ raw = null, t = NOW, random = () => 0.99 } = {}) {
  const storage = createMemoryStorageAdapter(raw);
  let current = t;
  const game = new Game({ storage, now: () => current, random });
  return {
    game,
    storage,
    advance(ms) {
      current += ms;
    },
    setNow(v) {
      current = v;
    },
  };
}

function rawState(patch = {}) {
  return JSON.stringify({ ...createInitialState(NOW), ...patch });
}

test('配置：能量上限、产出与升级费用', () => {
  assert.equal(maxEnergyFor(1), 40);
  assert.equal(maxEnergyFor(2), 44);
  assert.equal(maxEnergyFor(10), 76);
  assert.equal(productionFor(1), 1);
  assert.equal(productionFor(3), 1);
  assert.equal(productionFor(4), 2);
  assert.equal(productionFor(7), 3);
  assert.equal(upgradeCostFor(1), 20);
  assert.equal(upgradeCostFor(2), 40);
  assert.equal(upgradeCostFor(10), 200);
});

test('初始状态：数值与第一卷棋盘布局', () => {
  const { game } = makeGame();
  const s = game.state;
  assert.equal(s.gold, 0);
  assert.equal(s.energy, 30);
  assert.equal(s.gems, 30);
  assert.equal(s.level, 1);
  assert.equal(s.volume, 1);
  assert.equal(s.wtUnlocked, false);
  assert.equal(s.cells.length, 63);
  const empty = s.cells.filter((c) => c === null).length;
  const frozen = s.cells.filter((c) => c && c.kind === 'frozen').length;
  const mothers = s.cells.filter((c) => c && c.mother);
  assert.equal(empty, 32);
  assert.equal(frozen, 30);
  assert.equal(mothers.length, 1);
  assert.equal(cellIndex(1, 4), s.cells.findIndex((c) => c && c.mother));
  assert.equal(mothers[0].kind, 'dust');
});

test('第二卷棋盘：3 母体 + 60 空格', () => {
  const cells = buildVolume(2);
  const mothers = cells.filter((c) => c && c.mother);
  assert.equal(cells.filter((c) => c === null).length, 60);
  assert.equal(mothers.length, 3);
  assert.equal(cells[cellIndex(1, 1)].kind, 'cell');
  assert.equal(cells[cellIndex(3, 4)].kind, 'nerve');
  assert.equal(cells[cellIndex(6, 5)].kind, 'vessel');
});

test('点击母体：扣 1 能量并在最近空格产出碎石子', () => {
  const { game } = makeGame();
  const res = game.tapMother(1, 4);
  assert.equal(res.ok, true);
  assert.deepEqual(res.target, { r: 1, c: 3 });
  assert.deepEqual(res.item, { kind: 'dust', level: 1 });
  assert.equal(game.state.energy, 29);
  assert.deepEqual(game.state.cells[cellIndex(1, 3)], { kind: 'dust', level: 1 });
  assert.equal(game.state.gold, 1);
  assert.ok(game.state.done.includes('v1-1'));
  assert.ok(res.events.some((e) => e.type === 'task' && e.id === 'v1-1'));
});

test('点击母体：能量不足优先于满格并打开补能弹窗', () => {
  const { game } = makeGame();
  game.state.energy = 0;
  const before = JSON.stringify(game.state.cells);
  const res = game.tapMother(1, 4);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'noEnergy');
  assert.equal(res.events[0].text, '能量不足，用宝石补充能量吧');
  assert.ok(res.events.some((e) => e.type === 'modal' && e.modal === 'modalEnergy'));
  assert.equal(JSON.stringify(game.state.cells), before);
});

test('点击母体：棋盘已满提示', () => {
  const { game } = makeGame();
  game.state.cells = game.state.cells.map((c) => c || { kind: 'dust', level: 1 });
  game.state.energy = 10;
  const res = game.tapMother(1, 4);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'boardFull');
  assert.equal(res.events[0].text, '棋盘已满，先合成腾出空格');
  assert.equal(game.state.energy, 10);
});

test('点击不是母体的格子无效', () => {
  const { game } = makeGame();
  const res = game.tapMother(0, 0);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'notMother');
});

test('选中与取消选中', () => {
  const { game } = makeGame();
  game.state.cells[cellIndex(0, 0)] = { kind: 'dust', level: 1 };
  const r1 = game.clickCell(0, 0);
  assert.equal(r1.ok, true);
  assert.equal(r1.kind, 'select');
  assert.deepEqual(game.selected, { r: 0, c: 0 });
  const r2 = game.clickCell(0, 0);
  assert.equal(r2.ok, true);
  assert.equal(r2.kind, 'deselect');
  assert.equal(game.selected, null);
});

test('点击空格返回 empty', () => {
  const { game } = makeGame();
  const res = game.clickCell(0, 0);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'empty');
});

test('合成：同种同级升 1 级并触发任务奖励', () => {
  const { game } = makeGame();
  game.state.cells[cellIndex(0, 0)] = { kind: 'dust', level: 1 };
  game.state.cells[cellIndex(0, 1)] = { kind: 'dust', level: 1 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 1);
  assert.equal(res.ok, true);
  assert.equal(res.kind, 'merge');
  assert.equal(game.state.cells[cellIndex(0, 0)], null);
  assert.deepEqual(game.state.cells[cellIndex(0, 1)], { kind: 'dust', level: 2 });
  assert.equal(game.state.maxLevel, 2);
  assert.equal(game.state.gold, 1);
  assert.ok(game.state.done.includes('v1-2'));
  assert.equal(game.state.done.includes('v1-1'), false);
  assert.equal(game.selected, null);
});

test('合成：Lv4 必得 2 金币掉落', () => {
  const { game } = makeGame();
  game.state.done = ['v1-1', 'v1-2', 'v1-3'];
  game.state.cells[cellIndex(0, 0)] = { kind: 'dust', level: 3 };
  game.state.cells[cellIndex(0, 1)] = { kind: 'dust', level: 3 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 1);
  assert.equal(res.ok, true);
  assert.equal(res.dropped, 2);
  assert.equal(game.state.gold, 3);
  assert.ok(game.state.done.includes('v1-4'));
});

test('合成：同种不同级给出等级不同提示且不消耗', () => {
  const { game } = makeGame();
  game.state.cells[cellIndex(0, 0)] = { kind: 'dust', level: 1 };
  game.state.cells[cellIndex(0, 1)] = { kind: 'dust', level: 2 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 1);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'levelMismatch');
  assert.match(res.events[0].text, /等级不同/);
  assert.ok(game.state.cells[cellIndex(0, 0)]);
  assert.ok(game.state.cells[cellIndex(0, 1)]);
});

test('合成：同级最高等级提示已是最高等级', () => {
  const { game } = makeGame();
  game.state.cells[cellIndex(0, 0)] = { kind: 'dust', level: 6 };
  game.state.cells[cellIndex(0, 1)] = { kind: 'dust', level: 6 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 1);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'maxLevel');
  assert.equal(res.events[0].text, '已是最高等级');
  assert.equal(game.state.cells[cellIndex(0, 0)].level, 6);
});

test('第二卷配方：细胞 + 神经 → 线虫（+3 金币与任务 +10）', () => {
  const { game } = makeGame();
  game.state.wtUnlocked = true;
  game.enterVolume(2);
  game.state.gold = 0;
  game.state.done = [];
  game.state.cells[cellIndex(0, 0)] = { kind: 'cell', level: 1 };
  game.state.cells[cellIndex(0, 1)] = { kind: 'nerve', level: 1 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 1);
  assert.equal(res.ok, true);
  assert.equal(res.kind, 'recipe');
  assert.equal(res.out, 'worm');
  assert.equal(game.state.cells[cellIndex(0, 0)], null);
  assert.deepEqual(game.state.cells[cellIndex(0, 1)], { kind: 'worm', level: 1 });
  assert.equal(game.state.gold, 13);
  assert.ok(game.state.done.includes('v2-3'));
});

test('第二卷配方：顺序可互换', () => {
  const { game } = makeGame();
  game.state.wtUnlocked = true;
  game.enterVolume(2);
  game.state.gold = 0;
  game.state.done = [];
  game.state.cells[cellIndex(0, 0)] = { kind: 'nerve', level: 1 };
  game.state.cells[cellIndex(0, 1)] = { kind: 'cell', level: 1 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 1);
  assert.equal(res.ok, true);
  assert.equal(res.out, 'worm');
  assert.equal(game.state.gold, 13);
});

test('第二卷配方：线虫 + 血管 → 环节动物（+8 金币与任务 +15）', () => {
  const { game } = makeGame();
  game.state.wtUnlocked = true;
  game.enterVolume(2);
  game.state.gold = 0;
  game.state.done = ['v2-3'];
  game.state.cells[cellIndex(0, 0)] = { kind: 'worm', level: 1 };
  game.state.cells[cellIndex(0, 1)] = { kind: 'vessel', level: 1 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 1);
  assert.equal(res.ok, true);
  assert.equal(res.out, 'annelid');
  assert.equal(game.state.gold, 23);
  assert.ok(game.state.done.includes('v2-5'));
});

test('第二卷配方：必须两个都是 Lv1', () => {
  const { game } = makeGame();
  game.state.wtUnlocked = true;
  game.enterVolume(2);
  game.state.cells[cellIndex(0, 0)] = { kind: 'worm', level: 1 };
  game.state.cells[cellIndex(0, 1)] = { kind: 'vessel', level: 2 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 1);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'noRecipe');
});

test('配方不匹配：给出配方提示文案', () => {
  const { game } = makeGame();
  game.state.cells[cellIndex(0, 0)] = { kind: 'dust', level: 1 };
  game.state.cells[cellIndex(0, 1)] = { kind: 'cell', level: 1 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 1);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'noRecipe');
  assert.equal(
    res.events[0].text,
    '「碎石子」与「细胞」无法合成\n线虫 = 细胞 + 神经；环节动物 = 线虫 + 血管',
  );
});

test('冰冻格：未选中时提示点亮条件', () => {
  const { game } = makeGame();
  const res = game.clickCell(0, 4);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'frozenNoSelection');
  assert.equal(res.events[0].text, '冰冻格不能点亮：需用同等级部件合并解冻（碎石子 Lv1）');
});

test('冰冻格：选中碎石子 Lv1 点击后变为星尘 Lv2 并触发任务', () => {
  const { game } = makeGame();
  game.state.cells[cellIndex(0, 0)] = { kind: 'dust', level: 1 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 4);
  assert.equal(res.ok, true);
  assert.equal(res.kind, 'merge');
  assert.equal(game.state.cells[cellIndex(0, 0)], null);
  assert.deepEqual(game.state.cells[cellIndex(0, 4)], { kind: 'dust', level: 2 });
  assert.equal(game.state.maxLevel, 2);
  assert.ok(game.state.done.includes('v1-2'));
  assert.equal(game.state.gold, 1);
  assert.equal(game.state.energy, 30);
});

test('冰冻格：等级不符不消耗并提示', () => {
  const { game } = makeGame();
  game.state.cells[cellIndex(0, 0)] = { kind: 'dust', level: 2 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 4);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'frozenMismatch');
  assert.equal(res.events[0].text, '冰冻格需要与同等级部件合并解冻：碎石子 Lv1');
  assert.deepEqual(game.state.cells[cellIndex(0, 0)], { kind: 'dust', level: 2 });
  assert.deepEqual(game.state.cells[cellIndex(0, 4)], { kind: 'frozen', level: 1 });
});

test('冰冻格：其他种类 Lv1 也不能解冻', () => {
  const { game } = makeGame();
  game.state.cells[cellIndex(0, 0)] = { kind: 'cell', level: 1 };
  game.clickCell(0, 0);
  const res = game.clickCell(0, 4);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'frozenMismatch');
});

test('第二卷母体：产出对应部件并触发产出任务', () => {
  const { game } = makeGame();
  game.state.wtUnlocked = true;
  game.enterVolume(2);
  game.state.gold = 0;
  game.state.done = [];
  const res = game.tapMother(1, 1);
  assert.equal(res.ok, true);
  assert.deepEqual(res.target, { r: 0, c: 1 });
  assert.deepEqual(res.item, { kind: 'cell', level: 1 });
  assert.equal(game.state.energy, 29);
  assert.equal(game.state.gold, 5);
  assert.ok(game.state.done.includes('v2-1'));
});

test('任务定义：第一卷 6 条各 1 金币，第二卷 5 条奖励正确', () => {
  assert.equal(TASKS_V1.length, 6);
  assert.deepEqual(
    TASKS_V1.map((t) => t.gold),
    [1, 1, 1, 1, 1, 1],
  );
  assert.equal(TASKS_V2.length, 5);
  assert.deepEqual(
    TASKS_V2.map((t) => t.gold),
    [5, 5, 10, 5, 15],
  );
});

test('掉落：各级概率与数量符合配置', () => {
  const { game } = makeGame();
  game.random = () => 0.29;
  assert.equal(game.dropGold(2, 'dust'), 1);
  game.random = () => 0.3;
  assert.equal(game.dropGold(2, 'dust'), 0);
  game.random = () => 0.49;
  assert.equal(game.dropGold(3, 'dust'), 2);
  game.random = () => 0.5;
  assert.equal(game.dropGold(3, 'dust'), 0);
  game.random = () => 0.99;
  assert.equal(game.dropGold(4, 'dust'), 2);
  assert.equal(game.dropGold(5, 'dust'), 4);
  assert.equal(game.dropGold(6, 'dust'), 8);
  assert.equal(game.dropGold(6, 'cell'), 0);
});

test('保底链路：6 条任务 + Lv4/5/6 掉落 = 20 金币正好升级', () => {
  const { game } = makeGame();
  game.state.gold = 0;
  game.state.done = [];
  game.state.maxLevel = 6;
  game.random = () => 0.99;
  const taskEvents = game.completeTasks({ event: 'merge', kind: 'dust', level: 6 });
  const produceEvents = game.completeTasks({ event: 'produce', kind: 'dust' });
  assert.equal(taskEvents.length, 5);
  assert.equal(produceEvents.length, 1);
  assert.equal(game.state.gold, 6);
  assert.equal(game.dropGold(4, 'dust'), 2);
  assert.equal(game.dropGold(5, 'dust'), 4);
  assert.equal(game.dropGold(6, 'dust'), 8);
  assert.equal(game.state.gold, 20);
  const info = game.upgradeInfo();
  assert.equal(info.canUpgrade, true);
});

test('离线补能：每 60 秒 +1 并保留余数', () => {
  const raw = rawState({ energy: 10, lastEnergyAt: NOW });
  const { game } = makeGame({ raw, t: NOW + 90_000 });
  assert.equal(game.state.energy, 11);
  assert.equal(game.state.lastEnergyAt, NOW + 60_000);
});

test('离线补能：最多累计 8 小时且不超过上限', () => {
  const raw = rawState({ energy: 0, lastEnergyAt: NOW });
  const { game } = makeGame({ raw, t: NOW + 20 * 3600 * 1000 });
  assert.equal(game.state.energy, 40);
  assert.equal(game.state.lastEnergyAt, NOW + 20 * 3600 * 1000);
});

test('离线补能：接近上限时只补到上限', () => {
  const raw = rawState({ energy: 39, lastEnergyAt: NOW });
  const { game } = makeGame({ raw, t: NOW + 10 * 60_000 });
  assert.equal(game.state.energy, 40);
});

test('在线 tick：满能量不再累积', () => {
  const raw = rawState({ energy: 40, lastEnergyAt: NOW });
  const { game } = makeGame({ raw, t: NOW + 5 * 60_000 });
  assert.equal(game.state.energy, 40);
  assert.equal(game.state.lastEnergyAt, NOW + 5 * 60_000);
  assert.equal(game.tick(), 0);
});

test('能量倒计时计算', () => {
  const raw = rawState({ energy: 10, lastEnergyAt: NOW });
  const { game } = makeGame({ raw, t: NOW + 15_000 });
  assert.equal(game.msToNextEnergy(), 45_000);
  game.state.energy = 40;
  assert.equal(game.msToNextEnergy(), 0);
});

test('补能档位：10→10、20→24、40→56', () => {
  {
    const { game } = makeGame();
    game.state.energy = 0;
    game.state.gems = 100;
    const res = game.topUp(10);
    assert.equal(res.ok, true);
    assert.equal(res.added, 10);
    assert.equal(game.state.energy, 10);
    assert.equal(game.state.gems, 90);
  }
  {
    const { game } = makeGame();
    game.state.energy = 0;
    game.state.gems = 100;
    const res = game.topUp(20);
    assert.equal(res.ok, true);
    assert.equal(res.added, 24);
    assert.equal(game.state.energy, 24);
    assert.equal(game.state.gems, 80);
  }
  {
    const { game } = makeGame();
    game.state.level = 6;
    game.state.energy = 0;
    game.state.gems = 100;
    const res = game.topUp(40);
    assert.equal(res.ok, true);
    assert.equal(res.added, 56);
    assert.equal(game.state.energy, 56);
    assert.equal(game.state.gems, 60);
  }
});

test('补能：宝石不足与能量已满', () => {
  {
    const { game } = makeGame();
    game.state.energy = 0;
    game.state.gems = 5;
    const res = game.topUp(10);
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'noGems');
    assert.equal(game.state.gems, 5);
    assert.equal(game.state.energy, 0);
    assert.match(res.events[0].text, /宝石不足/);
  }
  {
    const { game } = makeGame();
    game.state.energy = 40;
    game.state.gems = 100;
    const res = game.topUp(10);
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'energyFull');
    assert.equal(game.state.gems, 100);
  }
  {
    const { game } = makeGame();
    const res = game.topUp(999);
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'invalidOption');
  }
});

test('商店：首购双倍且仅生效一次', () => {
  const { game } = makeGame();
  assert.equal(game.state.gems, 30);
  const first = game.buySku('s1');
  assert.equal(first.ok, true);
  assert.equal(first.doubled, true);
  assert.equal(first.gemsGained, 120);
  assert.equal(game.state.gems, 150);
  assert.equal(game.state.firstBuyUsed, true);
  const second = game.buySku('s1');
  assert.equal(second.doubled, false);
  assert.equal(second.gemsGained, 60);
  assert.equal(game.state.gems, 210);
});

test('商店：四档商品价格与宝石数', () => {
  assert.deepEqual(
    CONFIG.skus.map((s) => [s.price, s.gems]),
    [
      [6, 60],
      [30, 330],
      [128, 760],
      [648, 1460],
    ],
  );
  const { game } = makeGame();
  const res = game.buySku('nope');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'invalidSku');
});

test('升级门槛：Lv1 需 maxLevel ≥ 6 且 20 金币', () => {
  const { game } = makeGame();
  game.state.maxLevel = 5;
  game.state.gold = 100;
  let info = game.upgradeInfo();
  assert.equal(info.gateLv, 6);
  assert.equal(info.canUpgrade, false);
  assert.equal(info.reason, 'needMaxLevel');
  assert.equal(game.upgrade().ok, false);

  game.state.maxLevel = 6;
  game.state.gold = 19;
  info = game.upgradeInfo();
  assert.equal(info.canUpgrade, false);
  assert.equal(info.reason, 'noGold');
  assert.equal(info.canAfford, false);
  assert.equal(game.upgrade().ok, false);

  game.state.gold = 20;
  info = game.upgradeInfo();
  assert.equal(info.canUpgrade, true);
  assert.equal(info.canAfford, true);
  assert.equal(info.reason, '');
  assert.equal(info.openTreeOnUpgrade, true);

  const res = game.upgrade();
  assert.equal(res.ok, true);
  assert.equal(game.state.level, 2);
  assert.equal(game.state.gold, 0);
  assert.equal(game.state.wtUnlocked, true);
  assert.ok(res.events.some((e) => e.type === 'modal' && e.modal === 'modalTree'));
  assert.equal(game.upgradeInfo().openTreeOnUpgrade, false);
  assert.equal(maxEnergyFor(game.state.level), 44);
});

test('升级：第二卷起无最高等级门槛，满级不可升', () => {
  const { game } = makeGame();
  game.state.level = 2;
  game.state.wtUnlocked = true;
  game.state.maxLevel = 2;
  game.state.gold = 40;
  const info = game.upgradeInfo();
  assert.equal(info.gateLv, null);
  assert.equal(info.cost, 40);
  assert.equal(info.canUpgrade, true);
  const res = game.upgrade();
  assert.equal(res.ok, true);
  assert.equal(game.state.level, 3);
  assert.equal(game.state.gold, 0);
  assert.equal(res.events.length, 0);

  game.state.level = 10;
  game.state.gold = 9999;
  const maxInfo = game.upgradeInfo();
  assert.equal(maxInfo.maxed, true);
  assert.equal(maxInfo.cost, null);
  assert.equal(maxInfo.canUpgrade, false);
  assert.equal(maxInfo.reason, 'maxed');
  const maxRes = game.upgrade();
  assert.equal(maxRes.ok, false);
  assert.equal(maxRes.reason, 'maxed');
});

test('世界树：未解锁不能进入第二卷', () => {
  const { game } = makeGame();
  const res = game.enterVolume(2);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'locked');
  assert.match(res.events[0].text, /世界树尚未开放/);
  assert.equal(game.state.volume, 1);
});

test('卷切换：双方棋盘都备份并在返回时恢复', () => {
  const { game } = makeGame();
  game.state.wtUnlocked = true;
  game.tapMother(1, 4);
  const v1Snap = JSON.parse(JSON.stringify(game.state.cells));

  const to2 = game.enterVolume(2);
  assert.equal(to2.ok, true);
  assert.equal(game.state.volume, 2);
  assert.deepEqual(game.state.vol1Backup, v1Snap);
  assert.equal(game.state.cells.filter((c) => c && c.mother).length, 3);

  game.tapMother(1, 1);
  const v2Snap = JSON.parse(JSON.stringify(game.state.cells));

  game.enterVolume(1);
  assert.equal(game.state.volume, 1);
  assert.deepEqual(game.state.cells, v1Snap);
  assert.deepEqual(game.state.vol2Backup, v2Snap);

  game.enterVolume(2);
  assert.deepEqual(game.state.cells, v2Snap);
});

test('卷切换：已在当前卷为无操作', () => {
  const { game } = makeGame();
  const res = game.enterVolume(1);
  assert.equal(res.ok, true);
  assert.equal(res.kind, 'same');
});

test('存档：操作后读档还原状态', () => {
  const { game, storage } = makeGame();
  game.tapMother(1, 4);
  const snapshot = JSON.parse(JSON.stringify(game.state));
  const raw = storage.read();
  const restored = new Game({
    storage: createMemoryStorageAdapter(raw),
    now: () => NOW,
    random: () => 0.99,
  });
  assert.deepEqual(restored.state, snapshot);
});

test('存档容错：坏 JSON 回退初始状态', () => {
  const { game } = makeGame({ raw: '{not-json' });
  assert.deepEqual(game.state, createInitialState(NOW));
});

test('存档容错：字段类型、范围与非法棋盘清洗', () => {
  const raw = JSON.stringify({
    ...createInitialState(NOW),
    gold: -5,
    gems: 'x',
    energy: 9999,
    level: 99,
    maxLevel: -3,
    volume: 2,
    wtUnlocked: false,
    cells: 'bad',
    done: 'x',
    lastEnergyAt: 'bad',
  });
  const { game } = makeGame({ raw });
  const s = game.state;
  assert.equal(s.level, 10);
  assert.equal(s.gold, 0);
  assert.equal(s.gems, 30);
  assert.equal(s.energy, 76);
  assert.equal(s.maxLevel, 0);
  assert.equal(s.volume, 1);
  assert.equal(s.cells.length, 63);
  assert.equal(s.cells.filter((c) => c && c.kind === 'frozen').length, 30);
  assert.equal(s.cells[cellIndex(1, 4)].mother, true);
  assert.deepEqual(s.done, []);
  assert.equal(s.lastEnergyAt, NOW);
});

test('存档容错：第二卷未解锁时回退第一卷棋盘', () => {
  const raw = JSON.stringify({
    ...createInitialState(NOW),
    volume: 2,
    wtUnlocked: false,
    cells: buildVolume(2),
    vol1Backup: buildVolume(1),
  });
  const { game } = makeGame({ raw });
  assert.equal(game.state.volume, 1);
  assert.equal(game.state.cells[cellIndex(1, 4)].mother, true);
  assert.equal(game.state.cells.filter((c) => c && c.kind === 'frozen').length, 30);
});

test('存档容错：非法备份置空，重复任务去重', () => {
  const raw = rawState({
    done: ['v1-1', 'v1-1', 'v1-2', 123],
    vol1Backup: [{ kind: 'hack' }],
    vol2Backup: 'x',
  });
  const { game } = makeGame({ raw });
  assert.deepEqual(game.state.done, ['v1-1', 'v1-2']);
  assert.equal(game.state.vol1Backup, null);
  assert.equal(game.state.vol2Backup, null);
});

test('任务视图与进度', () => {
  const { game } = makeGame();
  const tasks = game.tasksView();
  assert.equal(tasks.length, 6);
  assert.equal(tasks[0].done, false);
  let p = game.progress();
  assert.deepEqual(
    { volume: p.volume, total: p.total, done: p.done, gold: p.gold, energy: p.energy },
    { volume: 1, total: 6, done: 0, gold: 0, energy: 30 },
  );
  game.tapMother(1, 4);
  p = game.progress();
  assert.equal(p.done, 1);
  assert.equal(p.gold, 1);
  assert.equal(p.energy, 29);
  assert.equal(game.tasksView()[0].done, true);
});

test('部件名称、最高等级与配方查询', () => {
  assert.equal(itemName('dust', 1), '碎石子');
  assert.equal(itemName('dust', 2), '星尘');
  assert.equal(itemName('dust', 3), '陨石');
  assert.equal(itemName('dust', 4), '原行星');
  assert.equal(itemName('dust', 5), '行星');
  assert.equal(itemName('dust', 6), '太阳系');
  assert.equal(itemName('worm', 1), '线虫');
  assert.equal(maxLevelOf('dust'), 6);
  assert.equal(maxLevelOf('cell'), 3);
  assert.equal(maxLevelOf('nerve'), 3);
  assert.equal(maxLevelOf('vessel'), 3);
  assert.equal(maxLevelOf('worm'), 1);
  assert.equal(maxLevelOf('annelid'), 1);
  assert.equal(findRecipe('cell', 'nerve').out, 'worm');
  assert.equal(findRecipe('nerve', 'cell').out, 'worm');
  assert.equal(findRecipe('worm', 'vessel').out, 'annelid');
  assert.equal(findRecipe('cell', 'cell'), null);
  assert.equal(isValidCell(8, 6), true);
  assert.equal(isValidCell(9, 0), false);
  assert.equal(COLS, 7);
  assert.equal(ROWS, 9);
});
