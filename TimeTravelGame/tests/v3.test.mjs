import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CONFIG, maxEnergyFor, productionFor } from '../src/config.js';
import {
  Game,
  buildVolume,
  cellIndex,
  COLS,
  ROWS,
  fogCostFor,
  tileId,
} from '../src/engine.js';
import { createMemoryStorageAdapter, createLocalStorageAdapter } from '../src/storage.js';
import {
  BIOMES,
  FLORA,
  FAUNA,
  SKY_ITEMS,
  INITIAL_VISIBLE,
  WORLD_ROWS,
  WORLD_COLS,
  defaultCatalog,
} from '../src/world.js';
import { allImages, imagesOfEpoch } from '../src/manga.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T0 = 1_800_000_000_000;

function makeGame(raw = null, { random = () => 0.99, now = () => T0 } = {}) {
  const storage = createMemoryStorageAdapter(raw);
  const game = new Game({ storage, now: () => now(), random });
  return { game, storage };
}

function findCell(game, predicate) {
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const cell = game.state.cells[cellIndex(r, c)];
      if (predicate(cell)) return { r, c, cell };
    }
  }
  return null;
}

function countFrozen(game) {
  return game.state.cells.filter((cell) => cell && cell.kind === 'frozen').length;
}

function findTile(game, predicate, epochId) {
  const view = game.worldView(epochId);
  return view.tiles.find(predicate) || null;
}

test('V3 配置：能量上限固定 100，恢复 300 秒，存档键更新', () => {
  assert.equal(CONFIG.energy.regenSeconds, 300);
  assert.equal(CONFIG.energy.maxBase, 100);
  assert.equal(CONFIG.energy.offlineCapHours, 8);
  assert.equal(CONFIG.saveKey, 'lumenv30.save.v1');
  assert.equal(CONFIG.legacySaveKey, 'lumenv22.prototype.v1');
  assert.equal(CONFIG.initial.energy, 30);
  for (let lv = 1; lv <= CONFIG.level.max; lv += 1) {
    assert.equal(maxEnergyFor(lv), 100);
  }
  assert.equal(productionFor(1), 1);
  assert.equal(productionFor(4), 2);
  assert.equal(productionFor(7), 3);
});

test('能量节奏：新档 30 能量、300 秒 +1、480 秒未满不增长', () => {
  let now = T0;
  const { game } = makeGame(null, { now: () => now });
  assert.equal(game.state.energy, 30);
  now = T0 + 299 * 1000;
  assert.equal(game.tick(), 0);
  assert.equal(game.state.energy, 30);
  now = T0 + 300 * 1000;
  assert.equal(game.tick(), 1);
  assert.equal(game.state.energy, 31);
  assert.ok(game.msToNextEnergy() > 0 && game.msToNextEnergy() <= 300 * 1000);
});

test('离线能量：最多累计 8 小时（+96），且不超过 100', () => {
  let now = T0;
  const { game } = makeGame(null, { now: () => now });
  game.state.energy = 0;
  game.state.lastEnergyAt = T0;
  now = T0 + 8 * 3600 * 1000;
  assert.equal(game.applyOfflineEnergy(), 96);
  assert.equal(game.state.energy, 96);

  let now2 = T0;
  const { game: game2 } = makeGame(null, { now: () => now2 });
  game2.state.energy = 0;
  game2.state.lastEnergyAt = T0;
  now2 = T0 + 20 * 3600 * 1000;
  assert.equal(game2.applyOfflineEnergy(), 96);
  assert.equal(game2.state.energy, 96);

  const { game: game3 } = makeGame(null);
  game3.state.energy = 30;
  game3.state.lastEnergyAt = T0;
  let now3 = T0 + 8 * 3600 * 1000;
  game3.now = () => now3;
  assert.equal(game3.applyOfflineEnergy(), 70);
  assert.equal(game3.state.energy, 100);
  assert.equal(game3.msToNextEnergy(), 0);
});

test('冰冻格保留：第一卷 30 个冰冻格，碎石子 Lv1 点击可解冻为星尘 Lv2', () => {
  const { game } = makeGame();
  assert.equal(countFrozen(game), 30);

  const mother = findCell(game, (cell) => cell && cell.mother && cell.kind === 'dust');
  assert.ok(mother);
  const firstFrozen = findCell(game, (cell) => cell && cell.kind === 'frozen');
  assert.ok(firstFrozen);

  const noSel = game.clickCell(firstFrozen.r, firstFrozen.c);
  assert.equal(noSel.ok, false);
  assert.equal(noSel.reason, 'frozenNoSelection');

  const produced = game.clickCell(mother.r, mother.c);
  assert.equal(produced.ok, true);
  assert.equal(produced.events.some((ev) => ev.type === 'task'), false);
  assert.equal(game.state.gold, 0);
  assert.equal(game.state.energy, 29);

  const p = produced.target;
  const selected = game.clickCell(p.r, p.c);
  assert.equal(selected.ok, true);
  assert.equal(selected.kind, 'select');

  const merged = game.clickCell(firstFrozen.r, firstFrozen.c);
  assert.equal(merged.ok, true);
  assert.equal(merged.kind, 'merge');
  assert.equal(merged.level, 2);
  assert.equal(game.state.cells[cellIndex(firstFrozen.r, firstFrozen.c)].kind, 'dust');
  assert.equal(game.state.cells[cellIndex(firstFrozen.r, firstFrozen.c)].level, 2);
  assert.equal(game.state.cells[cellIndex(p.r, p.c)], null);
  assert.equal(countFrozen(game), 29);
  assert.equal(game.state.timeline.completed.includes('v1-2'), false);
});

test('冰冻格需要同等级部件：非碎石子 Lv1 选择后点击冰冻格被拒绝', () => {
  const { game } = makeGame();
  const frozen = findCell(game, (cell) => cell && cell.kind === 'frozen');
  const idx = cellIndex(frozen.r, frozen.c);
  // 模拟已选中星尘 Lv2
  game.state.cells[0] = { kind: 'dust', level: 2 };
  game.selected = { r: 0, c: 0 };
  const res = game.clickCell(frozen.r, frozen.c);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'frozenMismatch');
  assert.equal(game.state.cells[idx].kind, 'frozen');
});

test('第一卷时间线任务列表：列出需求与奖励，手动提交消耗棋盘物品', () => {
  const { game } = makeGame(null, { random: () => 0 });
  const tl0 = game.timelineView();
  assert.equal(tl0.epochId, 'earth-birth');
  assert.equal(tl0.nodes.length, 6);
  assert.equal(tl0.nodes.every((n) => n.gold === 1), true);
  assert.deepEqual(
    tl0.nodes.map((n) => n.items[0].level),
    [1, 2, 3, 4, 5, 6],
  );
  assert.equal(tl0.nodes.every((n) => n.canSubmit === false), true);

  const mother = findCell(game, (cell) => cell && cell.mother && cell.kind === 'dust');
  const produced = game.clickCell(mother.r, mother.c);
  assert.equal(produced.ok, true);
  assert.equal(game.state.timeline.completed.length, 0);
  assert.equal(game.state.gold, 0);
  assert.equal(game.timelineView().nodes[0].canSubmit, true);
  assert.equal(game.timelineView().nodes[0].items[0].name, '碎石子');

  const dustIdx = cellIndex(produced.target.r, produced.target.c);
  const submitted = game.submitTask('v1-1');
  assert.equal(submitted.ok, true);
  assert.equal(submitted.gold, 1);
  assert.equal(submitted.consumed.length, 1);
  assert.equal(submitted.consumed[0].index, dustIdx);
  assert.equal(game.state.cells[dustIdx], null);
  assert.equal(game.state.gold, 1);
  assert.equal(game.timelineView().done, 1);
  assert.equal(game.submitTask('v1-1').reason, 'done');

  for (let level = 2; level <= 6; level += 1) {
    const i = game.state.cells.findIndex((cell) => cell === null);
    game.state.cells[i] = { kind: 'dust', level };
    const res = game.submitTask(`v1-${level}`);
    assert.equal(res.ok, true);
    assert.equal(game.state.cells[i], null);
  }
  assert.equal(game.state.gold, 6);
  assert.equal(game.timelineView().done, 6);
  assert.equal(game.timelineView().current, null);

  let drops = 0;
  for (let level = 2; level <= 6; level += 1) drops += game.dropGold(level, 'dust');
  assert.equal(drops, 17);
  assert.ok(game.state.gold >= 20);

  game.state.maxLevel = 6;
  assert.equal(game.upgradeInfo().canUpgrade, true);
  const up = game.upgrade();
  assert.equal(up.ok, true);
  assert.equal(game.state.level, 2);
  assert.equal(game.state.wtUnlocked, true);
  assert.equal(game.state.gold, game.state.gold); // 20 扣除后剩余 3
  assert.equal(game.state.gold, 3);
  assert.equal(up.events.some((ev) => ev.type === 'modal' && ev.modal === 'modalTree'), true);
  assert.equal(maxEnergyFor(game.state.level), 100);
});

test('任务提交校验：物品不足不消耗棋子、不发奖励；只消耗所需数量', () => {
  const { game } = makeGame();
  const missing = game.submitTask('v1-2');
  assert.equal(missing.ok, false);
  assert.equal(missing.reason, 'missing');
  assert.equal(missing.missing.need, 1);
  assert.equal(game.state.gold, 0);
  assert.equal(game.state.timeline.completed.length, 0);
  assert.equal(
    missing.events.some((ev) => ev.type === 'toast' && ev.text.includes('任务未集齐')),
    true,
  );
  assert.equal(game.submitTask('v9-9').reason, 'unknown');

  game.state.cells[0] = { kind: 'dust', level: 2 };
  game.state.cells[1] = { kind: 'dust', level: 2 };
  const ok = game.submitTask('v1-2');
  assert.equal(ok.ok, true);
  assert.equal(ok.consumed.length, 1);
  assert.equal(game.state.cells[ok.consumed[0].index], null);
  const left = game.state.cells.filter(
    (cell) => cell && !cell.mother && cell.kind === 'dust' && cell.level === 2,
  );
  assert.equal(left.length, 1);
  assert.equal(game.state.gold, 1);
});

test('升级门槛：Lv1 需最高合成等级 6 且 20 金币', () => {
  const { game } = makeGame();
  game.state.gold = 100;
  assert.equal(game.upgradeInfo().reason, 'needMaxLevel');
  assert.equal(game.upgrade().ok, false);
  game.state.maxLevel = 6;
  game.state.gold = 10;
  assert.equal(game.upgradeInfo().reason, 'noGold');
  game.state.gold = 20;
  const res = game.upgrade();
  assert.equal(res.ok, true);
  assert.equal(game.state.gold, 0);
});

test('第二卷时间线：5 节点奖励 5/5/10/5/15，切换世界保留第一卷备份', () => {
  const { game } = makeGame();
  assert.equal(game.enterVolume(2).reason, 'locked');
  game.state.maxLevel = 6;
  game.state.gold = 20;
  game.upgrade();
  const enter = game.enterVolume(2);
  assert.equal(enter.ok, true);
  assert.equal(game.state.volume, 2);
  assert.ok(game.state.vol1Backup);
  assert.equal(game.timelineView().epochId, 'life-birth');
  const tl = game.timelineView();
  assert.deepEqual(
    tl.nodes.map((n) => n.gold),
    [5, 5, 10, 5, 15],
  );
  const needs = [
    ['cell', 1],
    ['nerve', 1],
    ['worm', 1],
    ['vessel', 1],
    ['annelid', 1],
  ];
  tl.nodes.forEach((node, i) => {
    const idx = game.state.cells.findIndex((cell) => cell === null);
    game.state.cells[idx] = { kind: needs[i][0], level: needs[i][1] };
    const res = game.submitTask(node.id);
    assert.equal(res.ok, true);
    assert.equal(game.state.cells[idx], null);
  });
  assert.equal(game.timelineView().done, 5);
  assert.equal(game.state.gold, 40);
  assert.equal(game.worldView().epochId, 'life-birth');
  assert.equal(game.enterVolume(1).ok, true);
  assert.equal(countFrozen(game), 30);
});

test('迷雾：初始 4 格可见，价格 8 起每格 +2 封顶 24', () => {
  const { game } = makeGame();
  const prog = game.epochProgress();
  assert.equal(prog.visible, INITIAL_VISIBLE.length);
  assert.equal(prog.visible, 4);
  assert.equal(prog.total, WORLD_ROWS * WORLD_COLS);
  assert.equal(prog.cleared, 0);
  assert.equal(prog.fogCost, 8);
  assert.equal(fogCostFor(0), 8);
  assert.equal(fogCostFor(1), 10);
  assert.equal(fogCostFor(5), 18);
  assert.equal(fogCostFor(8), 24);
  assert.equal(fogCostFor(30), 24);

  const fogTile = findTile(game, (t) => t.fog);
  const fail = game.clearFog(fogTile.r, fogTile.c);
  assert.equal(fail.ok, false);
  assert.equal(fail.reason, 'noGold');
  assert.equal(game.state.gold, 0);

  game.state.gold = 100;
  const ok = game.clearFog(fogTile.r, fogTile.c);
  assert.equal(ok.ok, true);
  assert.equal(ok.cost, 8);
  assert.equal(game.state.gold, 92);
  assert.equal(game.epochProgress().cleared, 1);
  assert.equal(game.epochProgress().fogCost, 10);
  assert.equal(game.tileAt(fogTile.r, fogTile.c).fog, false);

  const again = game.clearFog(fogTile.r, fogTile.c);
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'notFog');
});

test('迷雾里程碑：25% / 50% / 100% 分别奖励 2 / 3 / 5 宝石且只发一次', () => {
  const { game } = makeGame();
  game.state.gold = 1000;
  const gemsStart = game.state.gems;

  const clearNext = () => {
    const tile = findTile(game, (t) => t.fog);
    return game.clearFog(tile.r, tile.c);
  };

  clearNext(); // 5 visible
  let res = clearNext(); // 6 visible => 25%
  assert.equal(game.epochProgress().visible, 6);
  assert.equal(game.state.gems, gemsStart + 2);
  assert.deepEqual(res.milestones, [0.25]);

  for (let i = 0; i < 6; i += 1) res = clearNext(); // 12 visible => 50%
  assert.equal(game.epochProgress().visible, 12);
  assert.equal(game.state.gems, gemsStart + 5);
  assert.deepEqual(res.milestones, [0.5]);

  for (let i = 0; i < 12; i += 1) res = clearNext(); // 24 visible => 100%
  assert.equal(game.epochProgress().visible, 24);
  assert.equal(game.epochProgress().cleared, 20);
  assert.equal(game.state.gems, gemsStart + 10);
  assert.deepEqual(res.milestones, [1]);
  assert.equal(game.state.world.epochs['earth-birth'].milestones.length, 3);
  assert.equal(findTile(game, (t) => t.fog), null);
});

test('长按编辑：地块选取 / 解锁地貌 / 物种兼容 / 不兼容自动收回 / 迷雾拒绝', () => {
  const { game } = makeGame();
  const visible = findTile(game, (t) => !t.fog);
  assert.equal(visible.biome, 'ocean');

  const fogTile = findTile(game, (t) => t.fog);
  assert.equal(game.editTile(fogTile.r, fogTile.c, { biome: 'forest' }).reason, 'fog');

  const locked = game.editTile(visible.r, visible.c, { biome: 'snow' });
  assert.equal(locked.ok, false);
  assert.equal(locked.reason, 'lockedBiome');

  game.state.gold = 100;
  const unlockSnow = game.unlockCatalog('biome', 'snow');
  assert.equal(unlockSnow.ok, true);
  assert.equal(game.state.gold, 80);
  assert.equal(game.state.catalog.biomes.includes('snow'), true);

  const toSnow = game.editTile(visible.r, visible.c, { biome: 'snow' });
  assert.equal(toSnow.ok, true);
  assert.equal(game.tileAt(visible.r, visible.c).biome, 'snow');

  const pineLocked = game.editTile(visible.r, visible.c, { flora: 'pine' });
  assert.equal(pineLocked.reason, 'lockedFlora');
  const unlockPine = game.unlockCatalog('flora', 'pine');
  assert.equal(unlockPine.ok, true);
  assert.equal(game.state.gold, 55);
  assert.equal(game.editTile(visible.r, visible.c, { flora: 'pine' }).ok, true);
  assert.equal(game.tileAt(visible.r, visible.c).flora, 'pine');

  const badCombo = game.editTile(visible.r, visible.c, { biome: 'desert', flora: 'pine' });
  assert.equal(badCombo.ok, false);
  assert.equal(badCombo.reason, 'incompatible');

  const toDesert = game.editTile(visible.r, visible.c, { biome: 'desert' });
  assert.equal(toDesert.ok, true);
  assert.deepEqual(toDesert.removed, ['松柏']);
  assert.equal(game.tileAt(visible.r, visible.c).flora, null);
  assert.equal(
    toDesert.events.some((ev) => ev.type === 'toast' && ev.text.includes('已收回')),
    true,
  );

  const cactusLocked = game.editTile(visible.r, visible.c, { flora: 'cactus' });
  assert.equal(cactusLocked.reason, 'lockedFlora');
  assert.equal(game.unlockCatalog('flora', 'cactus').ok, true);
  assert.equal(game.editTile(visible.r, visible.c, { flora: 'cactus' }).ok, true);
  assert.equal(game.tileAt(visible.r, visible.c).flora, 'cactus');

  const clear = game.editTile(visible.r, visible.c, { flora: null });
  assert.equal(clear.ok, true);
  assert.equal(game.tileAt(visible.r, visible.c).flora, null);
});

test('物种与地貌目录解锁消耗金币，金币不足拒绝', () => {
  const { game } = makeGame();
  const poor = game.unlockCatalog('biome', 'volcano');
  assert.equal(poor.ok, false);
  assert.equal(poor.reason, 'noGold');
  assert.equal(poor.cost, 30);
  game.state.gold = 100;
  const ok = game.unlockCatalog('fauna', 'dinosaur');
  assert.equal(ok.ok, true);
  assert.equal(game.state.gold, 65);
  assert.equal(game.state.catalog.fauna.includes('dinosaur'), true);
  const again = game.unlockCatalog('fauna', 'dinosaur');
  assert.equal(again.ok, true);
  assert.equal(again.already, true);
  assert.equal(game.state.gold, 65);
  assert.equal(game.unlockCatalog('fauna', 'unknown').ok, false);
});

test('星空装饰：6 件，购买扣金币并自动摆放，可切换摆放', () => {
  const { game } = makeGame();
  assert.equal(SKY_ITEMS.length, 6);
  const sky = game.skyView();
  assert.equal(sky.total, 6);
  assert.equal(sky.ownedCount, 1);
  assert.equal(sky.items.find((it) => it.id === 'sun').placed, true);

  const poor = game.buySky('moon');
  assert.equal(poor.ok, false);
  assert.equal(poor.reason, 'noGold');
  assert.equal(poor.cost, 15);

  game.state.gold = 100;
  const buy = game.buySky('moon');
  assert.equal(buy.ok, true);
  assert.equal(game.state.gold, 85);
  assert.equal(game.state.sky.owned.includes('moon'), true);
  assert.equal(game.state.sky.placed.includes('moon'), true);

  const off = game.toggleSky('moon');
  assert.equal(off.ok, true);
  assert.equal(off.placed, false);
  assert.equal(game.state.sky.placed.includes('moon'), false);
  const on = game.toggleSky('moon');
  assert.equal(on.placed, true);
  assert.equal(game.state.sky.placed.includes('moon'), true);

  const locked = game.toggleSky('aurora');
  assert.equal(locked.ok, false);
  assert.equal(locked.reason, 'locked');
  assert.equal(game.buySky('sun').already, true);
  assert.equal(game.buySky('aurora').ok, true);
  assert.equal(game.state.gold, 35);
});

test('旧档迁移：V2.3 存档保留进度、冰冻格与能量，并补齐 V3 字段', () => {
  const old = {
    volume: 1,
    gold: 7,
    energy: 25,
    gems: 30,
    level: 1,
    lastEnergyAt: T0,
    firstBuyUsed: false,
    maxLevel: 2,
    wtUnlocked: false,
    done: ['v1-1', 'v1-2', 'not-a-node'],
    cells: buildVolume(1),
    vol1Backup: null,
    vol2Backup: null,
  };
  const { game, storage } = makeGame(JSON.stringify(old));
  assert.equal(game.state.gold, 7);
  assert.equal(game.state.energy, 25);
  assert.deepEqual(game.state.timeline.completed, ['v1-1', 'v1-2']);
  assert.equal('done' in game.state, false);
  assert.equal(game.timelineView().done, 2);
  assert.equal(game.timelineView().current.id, 'v1-3');
  assert.equal(countFrozen(game), 30);
  assert.equal(game.epochProgress().visible, 4);
  assert.equal(game.state.sky.owned.includes('sun'), true);
  assert.deepEqual(game.state.catalog, defaultCatalog());
  assert.equal(Object.keys(game.state.world.epochs).length, 2);

  const saved = JSON.parse(storage.read());
  assert.equal(saved.timeline.completed.length, 2);
  assert.equal(saved.done, undefined);
  assert.ok(saved.world.epochs['earth-birth']);
});

test('旧档迁移：第二卷存档保持在第二卷，时间线节点保留', () => {
  const old = {
    volume: 2,
    gold: 12,
    energy: 40,
    gems: 30,
    level: 2,
    lastEnergyAt: T0,
    maxLevel: 6,
    wtUnlocked: true,
    done: ['v1-1', 'v1-2', 'v1-3', 'v1-4', 'v1-5', 'v1-6', 'v2-1'],
    cells: buildVolume(2),
    vol1Backup: buildVolume(1),
    vol2Backup: null,
  };
  const { game } = makeGame(JSON.stringify(old));
  assert.equal(game.state.volume, 2);
  assert.equal(game.state.level, 2);
  assert.equal(game.timelineView().epochId, 'life-birth');
  assert.equal(game.timelineView().done, 1);
  assert.equal(game.timelineView().current.id, 'v2-2');
  assert.equal(game.worldView().epochId, 'life-birth');
  assert.equal(game.worldView().tiles.some((t) => t.biome === 'shallow'), true);
});

test('存档迁移：损坏存档回落初始状态；旧键回退读取并写入新键', () => {
  const { game } = makeGame('{broken json');
  assert.equal(game.state.gold, 0);
  assert.equal(game.state.energy, 30);
  assert.equal(game.state.level, 1);
  assert.equal(countFrozen(game), 30);

  const original = globalThis.localStorage;
  try {
    globalThis.localStorage = {
      data: { 'lumenv22.prototype.v1': 'legacy-raw' },
      getItem(key) {
        return Object.prototype.hasOwnProperty.call(this.data, key) ? this.data[key] : null;
      },
      setItem(key, value) {
        this.data[key] = String(value);
      },
    };
    const adapter = createLocalStorageAdapter('lumenv30.save.v1', 'lumenv22.prototype.v1');
    assert.equal(adapter.read(), 'legacy-raw');
    adapter.write('new-raw');
    assert.equal(globalThis.localStorage.getItem('lumenv30.save.v1'), 'new-raw');
    assert.equal(adapter.read(), 'new-raw');
    assert.equal(globalThis.localStorage.getItem('lumenv22.prototype.v1'), 'legacy-raw');
  } finally {
    globalThis.localStorage = original;
  }
});

test('持久化：驱散迷雾、编辑地块、星空购买在新实例中恢复', () => {
  const { game, storage } = makeGame();
  game.state.gold = 200;
  const visible = findTile(game, (t) => !t.fog);
  const fogTile = findTile(game, (t) => t.fog);
  assert.equal(game.clearFog(fogTile.r, fogTile.c).ok, true);
  assert.equal(game.editTile(visible.r, visible.c, { biome: 'forest', flora: 'fern' }).ok, true);
  assert.equal(game.buySky('moon').ok, true);

  const reloaded = new Game({ storage });
  const t = reloaded.tileAt(fogTile.r, fogTile.c);
  assert.equal(t.fog, false);
  const edited = reloaded.tileAt(visible.r, visible.c);
  assert.equal(edited.biome, 'forest');
  assert.equal(edited.flora, 'fern');
  assert.equal(reloaded.epochProgress().cleared, 1);
  assert.equal(reloaded.state.sky.owned.includes('moon'), true);
});

test('世界情报：返回当前纪元状态、4 张漫画图与官方资料来源', () => {
  const { game } = makeGame();
  const info = game.worldInfo();
  assert.equal(info.epochId, 'earth-birth');
  assert.ok(info.timeStatus.includes('46 亿年前'));
  assert.ok(info.title);
  assert.ok(info.lead.length > 10);
  assert.ok(info.worldStatus.includes('时间迷雾'));
  assert.equal(info.progress.done, 0);
  assert.equal(info.progress.total, 6);
  assert.equal(info.progress.visible, 4);
  assert.equal(info.images.length, 2);
  assert.equal(info.other.images.length, 2);
  assert.equal(allImages().length, 4);
  assert.ok(info.sources.length >= 2);
  assert.ok(info.facts.length >= 2);

  const srcs = [...info.images, ...info.other.images].map((img) => img.src);
  assert.equal(new Set(srcs).size, 4);
  for (const src of srcs) {
    const file = path.join(ROOT, src.replace('./', ''));
    assert.equal(fs.existsSync(file), true, `缺少配图 ${src}`);
    assert.ok(fs.statSync(file).size > 10_000, `配图过小 ${src}`);
  }
  for (const img of imagesOfEpoch('life-birth')) {
    assert.ok(fs.existsSync(path.join(ROOT, img.src.replace('./', ''))));
  }

  game.state.gold = 50;
  const tile = findTile(game, (t) => t.fog);
  game.clearFog(tile.r, tile.c);
  const info2 = game.worldInfo();
  assert.equal(info2.progress.cleared, 1);
  assert.ok(info2.worldStatus.includes('驱散 1 格'));
});

test('世界地图：两纪元各 24 格，默认目录与兼容关系正确', () => {
  const { game } = makeGame();
  const view = game.worldView();
  assert.equal(view.tiles.length, 24);
  assert.equal(view.tiles.filter((t) => !t.fog).length, 4);
  assert.equal(game.worldView('life-birth').tiles.length, 24);
  assert.equal(BIOMES.length, 8);
  assert.equal(FLORA.length, 5);
  assert.equal(FAUNA.length, 6);
  assert.deepEqual(defaultCatalog().biomes, [
    'ocean',
    'shallow',
    'beach',
    'forest',
    'grassland',
    'desert',
  ]);
  assert.equal(
    game.epochProgress().milestones.every((m) => typeof m === 'number'),
    true,
  );
  assert.equal(tileId(1, 2), 'r1c2');
});
