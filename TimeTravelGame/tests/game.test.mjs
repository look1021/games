import test from "node:test";
import assert from "node:assert/strict";

import { CONFIG, COLS, ROWS, maxEnergyFor, productionFor, upgradeCostFor } from "../src/config.js";
import {
  Game,
  buildVolume,
  cellIndex,
  maxEnergyFor as engineMaxEnergy,
  productionFor as engineProduction,
  upgradeCostFor as engineUpgradeCost
} from "../src/engine.js";
import { createMemoryStorageAdapter } from "../src/storage.js";

const NO_DROP = () => 0.999;
const ALWAYS_DROP = () => 0;

function makeGame(opts = {}) {
  const storage = opts.storage || createMemoryStorageAdapter();
  const clock = { t: opts.now ?? 1_000_000 };
  const random = opts.random || NO_DROP;
  const game = new Game({ storage, now: () => clock.t, random });
  return { game, clock, storage };
}

function get(game, r, c) {
  return game.state.cells[cellIndex(r, c)];
}

function setCell(game, r, c, cell) {
  game.state.cells[cellIndex(r, c)] = cell;
}

function fillEmpty(game) {
  for (let i = 0; i < game.state.cells.length; i++) {
    if (game.state.cells[i].t === "empty") {
      game.state.cells[i] = { t: "item", kind: "dust", lv: 1 };
    }
  }
}

function hasToast(events, part) {
  return events.some((e) => e.type === "toast" && e.text.includes(part));
}

/* ============ 初始状态与配置 ============ */

test("配置公式：能量上限 / 母体产出 / 升级费用", () => {
  assert.equal(maxEnergyFor(1), 40);
  assert.equal(maxEnergyFor(10), 76);
  assert.equal(productionFor(1), 1);
  assert.equal(productionFor(3), 1);
  assert.equal(productionFor(4), 2);
  assert.equal(productionFor(7), 3);
  assert.equal(productionFor(10), 4);
  assert.equal(upgradeCostFor(1), 20);
  assert.equal(upgradeCostFor(2), 40);
  assert.equal(engineMaxEnergy, maxEnergyFor);
  assert.equal(engineProduction, productionFor);
  assert.equal(engineUpgradeCost, upgradeCostFor);
});

test("初始棋盘：7×9 = 63 格，32 空 + 30 冰冻 + 1 母体，初始资源正确", () => {
  const { game } = makeGame();
  const cells = game.state.cells;
  assert.equal(cells.length, COLS * ROWS);
  const count = (t) => cells.filter((c) => c.t === t).length;
  assert.equal(count("empty"), 32);
  assert.equal(count("frozen"), 30);
  assert.equal(count("mother"), 1);
  assert.deepEqual(get(game, 1, 4), { t: "mother", kind: "dust" });
  assert.equal(game.state.gold, 0);
  assert.equal(game.state.energy, 30);
  assert.equal(game.state.gems, 30);
  assert.equal(game.state.level, 1);
  assert.equal(game.state.volume, 1);
  assert.equal(game.state.wtUnlocked, false);
  assert.equal(game.state.maxLevel, 1);
  assert.equal(game.progress().total, 6);
  assert.equal(game.progress().doneCount, 0);
});

/* ============ 不可移动 / 合并规则 ============ */

test("子部件不能移动：选中后点击空格不移动任何物品，并给出提示", () => {
  const { game } = makeGame();
  setCell(game, 0, 0, { t: "item", kind: "dust", lv: 1 });
  const emptyIdx = cellIndex(0, 1);
  let res = game.clickCell(cellIndex(0, 0));
  assert.equal(res.kind, "select");
  assert.equal(game.selected, cellIndex(0, 0));

  res = game.clickCell(emptyIdx);
  assert.equal(res.kind, "no-move");
  assert.ok(hasToast(res.events, "不能移动"));
  assert.equal(game.selected, -1);
  assert.deepEqual(get(game, 0, 0), { t: "item", kind: "dust", lv: 1 });
  assert.deepEqual(game.state.cells[emptyIdx], { t: "empty" });
});

test("同种同级合并：碎石子 Lv1 + Lv1 → 星尘 Lv2，源格变空并更新 maxLevel", () => {
  const { game } = makeGame();
  game.state.done["v1-2"] = false;
  setCell(game, 0, 0, { t: "item", kind: "dust", lv: 1 });
  setCell(game, 0, 1, { t: "item", kind: "dust", lv: 1 });
  game.clickCell(cellIndex(0, 0));
  const res = game.clickCell(cellIndex(0, 1));
  assert.equal(res.kind, "merge");
  assert.equal(res.lv, 2);
  assert.deepEqual(get(game, 0, 0), { t: "empty" });
  assert.deepEqual(get(game, 0, 1), { t: "item", kind: "dust", lv: 2 });
  assert.equal(game.state.maxLevel, 2);
  assert.equal(game.selected, -1);
  // 任务 v1-2 完成 +1 金币；默认随机数不触发 30% 掉落
  assert.equal(game.state.done["v1-2"], true);
  assert.equal(game.state.gold, 1);
});

test("同种不同级不可合并；最高等级不可继续合成", () => {
  const { game } = makeGame();
  setCell(game, 0, 0, { t: "item", kind: "dust", lv: 1 });
  setCell(game, 0, 1, { t: "item", kind: "dust", lv: 2 });
  game.clickCell(cellIndex(0, 0));
  let res = game.clickCell(cellIndex(0, 1));
  assert.equal(res.kind, "level-mismatch");
  assert.ok(hasToast(res.events, "同级"));
  assert.deepEqual(get(game, 0, 0), { t: "item", kind: "dust", lv: 1 });
  assert.deepEqual(get(game, 0, 1), { t: "item", kind: "dust", lv: 2 });
  assert.equal(game.selected, cellIndex(0, 1));

  setCell(game, 2, 0, { t: "item", kind: "dust", lv: 6 });
  setCell(game, 2, 1, { t: "item", kind: "dust", lv: 6 });
  game.selected = -1;
  game.clickCell(cellIndex(2, 0));
  res = game.clickCell(cellIndex(2, 1));
  assert.equal(res.kind, "max-level");
  assert.ok(hasToast(res.events, "最高等级"));
  assert.deepEqual(get(game, 2, 0), { t: "item", kind: "dust", lv: 6 });
  assert.deepEqual(get(game, 2, 1), { t: "item", kind: "dust", lv: 6 });
});

test("点击空白取消选中；再次点击已选部件取消选中", () => {
  const { game } = makeGame();
  setCell(game, 0, 0, { t: "item", kind: "dust", lv: 1 });
  setCell(game, 0, 1, { t: "item", kind: "dust", lv: 1 });
  game.clickCell(cellIndex(0, 0));
  let res = game.clickCell(cellIndex(0, 0));
  assert.equal(res.kind, "deselect");
  assert.equal(game.selected, -1);
  res = game.clickCell(cellIndex(0, 0));
  assert.equal(res.kind, "select");
  game.clickCell(cellIndex(3, 0)); // 空格
  assert.equal(game.selected, -1);
});

/* ============ 冰冻格 ============ */

test("冰冻格不能被点亮，也不能用能量解冻", () => {
  const { game } = makeGame();
  const frozenIdx = cellIndex(0, 4);
  assert.equal(game.state.cells[frozenIdx].t, "frozen");
  const energyBefore = game.state.energy;
  const res = game.clickCell(frozenIdx);
  assert.equal(res.kind, "frozen-locked");
  assert.equal(res.ok, false);
  assert.ok(hasToast(res.events, "冰冻格不能点亮"));
  assert.equal(game.state.cells[frozenIdx].t, "frozen");
  assert.equal(game.state.energy, energyBefore);
});

test("冰冻格只能被同等级部件合并解除：碎石子 Lv1 → 星尘 Lv2，原格变空", () => {
  const { game } = makeGame();
  game.state.done = {};
  setCell(game, 0, 0, { t: "item", kind: "dust", lv: 1 });
  const frozenIdx = cellIndex(0, 4);
  game.clickCell(cellIndex(0, 0));
  const res = game.clickCell(frozenIdx);
  assert.equal(res.kind, "frozen-merge");
  assert.equal(res.ok, true);
  assert.deepEqual(get(game, 0, 0), { t: "empty" });
  assert.deepEqual(game.state.cells[frozenIdx], { t: "item", kind: "dust", lv: 2 });
  assert.equal(game.selected, -1);
  assert.equal(game.state.maxLevel, 2);
  assert.equal(game.state.done["v1-2"], true);
  assert.equal(game.state.gold, 1);
});

test("等级不匹配时点击冰冻格只提示，不消耗任何东西", () => {
  const { game } = makeGame();
  setCell(game, 0, 0, { t: "item", kind: "dust", lv: 2 });
  const frozenIdx = cellIndex(0, 4);
  game.clickCell(cellIndex(0, 0));
  const res = game.clickCell(frozenIdx);
  assert.equal(res.kind, "frozen-mismatch");
  assert.ok(hasToast(res.events, "同等级部件"));
  assert.deepEqual(get(game, 0, 0), { t: "item", kind: "dust", lv: 2 });
  assert.equal(game.state.cells[frozenIdx].t, "frozen");
  assert.equal(game.selected, cellIndex(0, 0));
});

test("冰冻格不可移入移出：不能把其他物品放到冰冻格上（不同种类/等级均失败）", () => {
  const { game } = makeGame();
  game.state.wtUnlocked = true;
  game.state.volume = 2;
  game.state.cells = buildVolume(2);
  setCell(game, 0, 0, { t: "item", kind: "cell", lv: 1 });
  // 人为放一个冰冻格
  const f = cellIndex(0, 4);
  game.state.cells[f] = { t: "frozen" };
  game.clickCell(cellIndex(0, 0));
  const res = game.clickCell(f);
  assert.equal(res.kind, "frozen-mismatch");
  assert.equal(game.state.cells[f].t, "frozen");
  assert.deepEqual(get(game, 0, 0), { t: "item", kind: "cell", lv: 1 });
});

/* ============ 母体与能量 ============ */

test("点击母体：-1 能量，按曼哈顿最近空格（行列升序）产出碎石子 Lv1", () => {
  const { game } = makeGame();
  const mIdx = cellIndex(1, 4);
  const res = game.tapMother(mIdx);
  assert.equal(res.ok, true);
  assert.equal(res.kind, "dust");
  assert.equal(res.count, 1);
  assert.equal(game.state.energy, 29);
  // 距离 1 的唯一空格是 (1,3)
  assert.equal(res.targets[0], cellIndex(1, 3));
  assert.deepEqual(get(game, 1, 3), { t: "item", kind: "dust", lv: 1 });
  // 第二次：距离 2 的空格按行升序 -> (0,3)
  const res2 = game.tapMother(mIdx);
  assert.equal(res2.targets[0], cellIndex(0, 3));
  // 第三次 -> (1,2)
  const res3 = game.tapMother(mIdx);
  assert.equal(res3.targets[0], cellIndex(1, 2));
});

test("母体产出随等级提升：Lv4 每次 2 个，Lv10 每次 4 个", () => {
  const { game } = makeGame();
  game.state.level = 4;
  let res = game.tapMother(cellIndex(1, 4));
  assert.equal(res.count, 2);
  assert.equal(game.state.energy, 29);
  game.state.level = 10;
  res = game.tapMother(cellIndex(1, 4));
  assert.equal(res.count, 4);
  assert.equal(game.state.energy, 28);
});

test("能量为 0 时点击母体：提示并打开补能弹窗，不产出", () => {
  const { game } = makeGame();
  game.state.energy = 0;
  const res = game.tapMother(cellIndex(1, 4));
  assert.equal(res.ok, false);
  assert.equal(res.reason, "energy");
  assert.ok(hasToast(res.events, "能量不足"));
  assert.ok(res.events.some((e) => e.type === "modal" && e.modal === "modalEnergy"));
  assert.equal(game.state.cells[cellIndex(1, 3)].t, "empty");
});

test("棋盘已满时点击母体：提示棋盘已满，不扣能量", () => {
  const { game } = makeGame();
  fillEmpty(game);
  const res = game.tapMother(cellIndex(1, 4));
  assert.equal(res.ok, false);
  assert.equal(res.reason, "full");
  assert.ok(hasToast(res.events, "棋盘已满"));
  assert.equal(game.state.energy, 30);
});

test("母体产出不足时空格填满即止（空格少于产出数）", () => {
  const { game } = makeGame();
  game.state.level = 10; // 每次 4 个
  fillEmpty(game);
  // 保留 2 个空格
  setCell(game, 0, 0, { t: "empty" });
  setCell(game, 0, 1, { t: "empty" });
  const res = game.tapMother(cellIndex(1, 4));
  assert.equal(res.ok, true);
  assert.equal(res.count, 2);
  assert.equal(game.state.energy, 29);
});

test("能量自然恢复：每 60 秒 +1，未满 60 秒不加，达到上限后停表", () => {
  const { game, clock } = makeGame();
  game.state.energy = 30;
  clock.t += 59_999;
  assert.equal(game.tick(), false);
  assert.equal(game.state.energy, 30);
  clock.t += 1;
  assert.equal(game.tick(), true);
  assert.equal(game.state.energy, 31);
  // 再等 5 分钟 → +5
  clock.t += 5 * 60_000;
  game.tick();
  assert.equal(game.state.energy, 36);
  // 拉到上限
  game.state.energy = 39;
  clock.t += 60_000;
  game.tick();
  assert.equal(game.state.energy, 40);
  assert.equal(game.msToNextEnergy(), 0);
  clock.t += 10 * 60_000;
  assert.equal(game.tick(), false);
  assert.equal(game.state.energy, 40);
});

test("能量倒计时 msToNextEnergy：60 秒周期正确", () => {
  const { game, clock } = makeGame();
  game.state.energy = 10;
  clock.t += 15_000;
  assert.equal(game.msToNextEnergy(), 45_000);
  clock.t += 20_000;
  assert.equal(game.msToNextEnergy(), 25_000);
});

test("离线能量累计：最多按 8 小时结算，且不超过当前上限", () => {
  const { game, clock, storage } = makeGame();
  game.state.energy = 5;
  game.state.gold = 77;
  game.save();
  // 离线 30 分钟 → +30
  clock.t += 30 * 60_000;
  const g2 = new Game({ storage, now: () => clock.t, random: NO_DROP });
  assert.equal(g2.state.energy, 35);
  assert.equal(g2.state.gold, 77);
  // 再离线 10 小时 → 封顶 40
  clock.t += 10 * 3600_000;
  const g3 = new Game({ storage, now: () => clock.t, random: NO_DROP });
  assert.equal(g3.state.energy, 40);
});

test("离线超过 8 小时时最多累计 8 小时（按上限截断正确）", () => {
  const { game } = makeGame();
  game.state.level = 10; // 上限 76
  game.state.energy = 10;
  const before = game.now();
  const gained = game.applyOfflineEnergy(before + 24 * 3600_000);
  assert.equal(gained, 66); // 达到上限 76
  assert.equal(game.state.energy, 76);

  game.state.level = 10;
  game.state.energy = 0;
  // 直接验证封顶：8h = 480 点 > 上限 76，仍然以 76 封顶
  game.state.lastEnergyAt = before;
  const g2 = game.applyOfflineEnergy(before + 8 * 3600_000);
  assert.equal(g2, 76);
  assert.equal(game.state.energy, 76);
});

test("补能三档：10→10 / 20→24 / 40→56，不溢出上限，宝石不足/已满不扣费", () => {
  const { game } = makeGame();
  game.state.gems = 100;
  game.state.energy = 5;
  let res = game.topUp(0);
  assert.equal(res.ok, true);
  assert.equal(res.added, 10);
  assert.equal(game.state.energy, 15);
  assert.equal(game.state.gems, 90);

  res = game.topUp(1);
  assert.equal(res.added, 24);
  assert.equal(game.state.energy, 39);
  assert.equal(game.state.gems, 70);

  // 上限 40，能量 20 时补 56 -> 实际 +20
  game.state.energy = 20;
  res = game.topUp(2);
  assert.equal(res.added, 20);
  assert.equal(res.ok, true);
  assert.equal(game.state.energy, 40);
  assert.equal(game.state.gems, 30);

  // 能量已满：不扣宝石
  res = game.topUp(0);
  assert.equal(res.ok, false);
  assert.equal(res.reason, "full");
  assert.equal(game.state.gems, 30);

  // 宝石不足
  game.state.energy = 10;
  game.state.gems = 5;
  res = game.topUp(2);
  assert.equal(res.ok, false);
  assert.equal(res.reason, "gems");
  assert.equal(game.state.gems, 5);
  assert.equal(game.state.energy, 10);
});

test("商店：首购双倍且仅一次，四档宝石数量正确", () => {
  const { game } = makeGame();
  game.state.gems = 0;
  let res = game.buySku("gem_60");
  assert.equal(res.ok, true);
  assert.equal(res.doubled, true);
  assert.equal(res.got, 120);
  assert.equal(game.state.gems, 120);

  res = game.buySku("gem_330");
  assert.equal(res.doubled, false);
  assert.equal(res.got, 330);
  assert.equal(game.state.gems, 450);

  res = game.buySku("gem_760");
  assert.equal(res.got, 760);
  res = game.buySku("gem_1460");
  assert.equal(res.got, 1460);
  assert.equal(game.state.gems, 450 + 760 + 1460);
  assert.equal(game.buySku("nope").ok, false);
});

/* ============ 金币、任务与掉落 ============ */

test("任务 v1-1：用母体产出碎石子获得 +1 金币", () => {
  const { game } = makeGame();
  game.state.done["v1-1"] = false;
  game.state.gold = 0;
  const res = game.tapMother(cellIndex(1, 4));
  assert.equal(game.state.done["v1-1"], true);
  assert.equal(game.state.gold, 1);
  assert.ok(res.events.some((e) => e.type === "task" && e.id === "v1-1"));
  assert.ok(hasToast(res.events, "任务完成"));
});

test("合成掉落概率与保底：Lv2 30%→1，Lv3 50%→2，Lv4/5/6 必得 2/4/8", () => {
  const a = makeGame({ random: () => 0 }).game;
  assert.equal(a.dropGold(2), 1);
  assert.equal(a.dropGold(3), 2);
  assert.equal(a.dropGold(4), 2);
  assert.equal(a.dropGold(5), 4);
  assert.equal(a.dropGold(6), 8);

  const b = makeGame({ random: () => 0.999 }).game;
  assert.equal(b.dropGold(2), 0);
  assert.equal(b.dropGold(3), 0);
  assert.equal(b.dropGold(4), 2);
  assert.equal(b.dropGold(5), 4);
  assert.equal(b.dropGold(6), 8);

  // 第二卷无星尘掉落
  b.state.volume = 2;
  assert.equal(b.dropGold(4), 0);
});

test("掉落概率边界：std::random 0.29 < 0.3 触发，0.31 不触发；0.49 < 0.5 触发", () => {
  const low = makeGame({ random: () => 0.29 }).game;
  assert.equal(low.dropGold(2), 1);
  assert.equal(low.dropGold(3), 2);
  const high = makeGame({ random: () => 0.31 }).game;
  assert.equal(high.dropGold(2), 0);
  assert.equal(high.dropGold(3), 2); // 0.31 < 0.5
  const higher = makeGame({ random: () => 0.51 }).game;
  assert.equal(higher.dropGold(3), 0);
});

test("点亮太阳系保底金币 = 20（6 任务 + 必得掉落 2+4+8），正好满足升级费", () => {
  const { game } = makeGame(); // NO_DROP：概率掉落全部不触发
  // 1) 用母体产出 1 块碎石子 → v1-1 +1
  game.tapMother(cellIndex(1, 4));
  assert.equal(game.state.done["v1-1"], true);
  assert.equal(game.state.gold, 1);

  // 2) 依次合成 Lv2..Lv6（通过预置同级部件验证真实合并流程）
  for (let lv = 1; lv <= 5; lv++) {
    const idxA = cellIndex(0, 0);
    const idxB = cellIndex(0, 1);
    setCell(game, 0, 0, { t: "item", kind: "dust", lv });
    setCell(game, 0, 1, { t: "item", kind: "dust", lv });
    game.selected = -1;
    game.clickCell(idxA);
    const res = game.clickCell(idxB);
    assert.equal(res.kind, "merge");
    assert.equal(res.lv, lv + 1);
  }
  // 任务全完成 6 金币 + 掉落 2+4+8 = 20
  assert.equal(game.progress().doneCount, 6);
  assert.equal(game.state.maxLevel, 6);
  assert.equal(game.state.gold, 20);
  assert.equal(game.upgradeInfo().canUpgrade, true);
  assert.equal(game.upgradeInfo().cost, 20);
});

test("Lv2/Lv3 概率掉落通过合并触发（随机数命中时金币增加）", () => {
  const { game } = makeGame({ random: () => 0 }); // 全部命中
  game.state.done["v1-2"] = true; // 排除任务金币干扰
  game.state.done["v1-3"] = true;
  setCell(game, 0, 0, { t: "item", kind: "dust", lv: 1 });
  setCell(game, 0, 1, { t: "item", kind: "dust", lv: 1 });
  game.clickCell(cellIndex(0, 0));
  let res = game.clickCell(cellIndex(0, 1));
  assert.equal(res.gold, 1);
  assert.equal(game.state.gold, 1);

  setCell(game, 0, 0, { t: "item", kind: "dust", lv: 2 });
  setCell(game, 0, 1, { t: "item", kind: "dust", lv: 2 });
  game.selected = -1;
  game.clickCell(cellIndex(0, 0));
  res = game.clickCell(cellIndex(0, 1));
  assert.equal(res.gold, 2);
  assert.equal(game.state.gold, 3);
});

/* ============ 升级与世界树门槛 ============ */

test("第一卷升级门槛：未点亮太阳系不能升级；金币不足不能升级；满足后可升级并开放世界树", () => {
  const { game } = makeGame();
  game.state.gold = 100;
  game.state.maxLevel = 5;
  let info = game.upgradeInfo();
  assert.equal(info.canUpgrade, false);
  assert.equal(info.reason, "need-solar");
  let res = game.upgrade();
  assert.equal(res.ok, false);
  assert.equal(res.reason, "need-solar");
  assert.equal(game.state.gold, 100);
  assert.equal(game.state.level, 1);

  game.state.maxLevel = 6;
  game.state.gold = 19;
  info = game.upgradeInfo();
  assert.equal(info.reason, "gold");
  res = game.upgrade();
  assert.equal(res.ok, false);
  assert.equal(game.state.level, 1);

  game.state.gold = 20;
  info = game.upgradeInfo();
  assert.equal(info.canUpgrade, true);
  assert.equal(info.openTreeOnUpgrade, true);
  res = game.upgrade();
  assert.equal(res.ok, true);
  assert.equal(game.state.level, 2);
  assert.equal(game.state.gold, 0);
  assert.equal(game.state.maxLevel, 6);
  assert.equal(game.state.wtUnlocked, true);
  assert.ok(res.events.some((e) => e.type === "modal" && e.modal === "modalTree"));
  assert.equal(maxEnergyFor(game.state.level), 44);
});

test("第二卷起升级不再要求最高等级；升级费用 20×L；满级 Lv10 不可再升", () => {
  const { game } = makeGame();
  game.state.level = 2;
  game.state.wtUnlocked = true;
  game.state.maxLevel = 1;
  game.state.gold = 39;
  assert.equal(game.upgradeInfo().reason, "gold");
  game.state.gold = 40;
  const res = game.upgrade();
  assert.equal(res.ok, true);
  assert.equal(game.state.level, 3);
  assert.equal(game.state.gold, 0);

  game.state.level = 10;
  game.state.gold = 9999;
  assert.equal(game.upgradeInfo().maxed, true);
  const r2 = game.upgrade();
  assert.equal(r2.ok, false);
  assert.equal(r2.reason, "maxed");
  assert.equal(game.state.level, 10);
});

/* ============ 第二卷：多母体、配方与任务 ============ */

function makeV2(opts = {}) {
  const ctx = makeGame(opts);
  ctx.game.state.wtUnlocked = true;
  const res = ctx.game.enterVolume(2);
  assert.equal(res.ok, true);
  return ctx;
}

test("未开放世界树不能进入第二卷", () => {
  const { game } = makeGame();
  const res = game.enterVolume(2);
  assert.equal(res.ok, false);
  assert.equal(res.reason, "locked");
  assert.ok(hasToast(res.events, "世界树尚未开放"));
  assert.equal(game.state.volume, 1);
});

test("第二卷棋盘：3 个母体位置与种类正确，进入后第一卷棋盘自动备份", () => {
  const ctx = makeGame();
  const { game } = ctx;
  game.state.wtUnlocked = true;
  // 修改第一卷棋盘作标记
  setCell(game, 0, 0, { t: "item", kind: "dust", lv: 3 });
  const v1Snapshot = JSON.stringify(game.state.cells);

  const res = game.enterVolume(2);
  assert.equal(res.ok, true);
  assert.equal(game.state.volume, 2);
  assert.equal(game.state.cells.length, 63);
  assert.deepEqual(get(game, 1, 1), { t: "mother", kind: "cell" });
  assert.deepEqual(get(game, 3, 4), { t: "mother", kind: "nerve" });
  assert.deepEqual(get(game, 6, 5), { t: "mother", kind: "vessel" });
  assert.equal(game.state.cells.filter((c) => c.t === "mother").length, 3);
  assert.equal(game.state.cells.filter((c) => c.t === "empty").length, 60);
  assert.equal(JSON.stringify(game.state.vol1Backup), v1Snapshot);
  assert.equal(game.selected, -1);
  assert.equal(game.progress().total, 5);

  // 返回第一卷恢复棋盘
  const back = game.enterVolume(1);
  assert.equal(back.ok, true);
  assert.equal(JSON.stringify(game.state.cells), v1Snapshot);
  assert.equal(game.state.volume, 1);
  assert.equal(game.progress().total, 6);
});

test("第二卷卷间切换保留双方棋盘进度", () => {
  const ctx = makeV2();
  const { game } = ctx;
  // 在第二卷用细胞母体产出一个细胞
  const cellPos = game.emptyCellsFrom(cellIndex(1, 1))[0].i;
  game.tapMother(cellIndex(1, 1));
  assert.deepEqual(game.state.cells[cellPos], { t: "item", kind: "cell", lv: 1 });
  const v2Snapshot = JSON.stringify(game.state.cells);

  game.enterVolume(1);
  setCell(game, 0, 0, { t: "item", kind: "dust", lv: 4 });
  const v1Snapshot = JSON.stringify(game.state.cells);

  game.enterVolume(2);
  assert.equal(JSON.stringify(game.state.cells), v2Snapshot);
  game.enterVolume(1);
  assert.equal(JSON.stringify(game.state.cells), v1Snapshot);
});

test("第二卷三个母体分别只产对应 Lv1 基础件；任务 v2-1/v2-2/v2-4 各 +5 金币", () => {
  const { game } = makeV2();
  game.state.energy = 30;

  let res = game.tapMother(cellIndex(1, 1));
  assert.equal(res.kind, "cell");
  assert.equal(res.count, 1);
  assert.equal(game.state.done["v2-1"], true);
  assert.equal(game.state.gold, 5);

  res = game.tapMother(cellIndex(3, 4));
  assert.equal(res.kind, "nerve");
  assert.equal(game.state.done["v2-2"], true);
  assert.equal(game.state.gold, 10);

  res = game.tapMother(cellIndex(6, 5));
  assert.equal(res.kind, "vessel");
  assert.equal(game.state.done["v2-4"], true);
  assert.equal(game.state.gold, 15);
  assert.equal(game.state.energy, 27);
});

test("第二卷同种基础件可升级：Lv1+Lv1→Lv2，最高 Lv3", () => {
  const { game } = makeV2();
  setCell(game, 0, 0, { t: "item", kind: "cell", lv: 1 });
  setCell(game, 0, 1, { t: "item", kind: "cell", lv: 1 });
  game.clickCell(cellIndex(0, 0));
  let res = game.clickCell(cellIndex(0, 1));
  assert.equal(res.kind, "merge");
  assert.deepEqual(get(game, 0, 1), { t: "item", kind: "cell", lv: 2 });
  assert.deepEqual(get(game, 0, 0), { t: "empty" });

  // Lv2 + Lv2 → Lv3
  setCell(game, 0, 0, { t: "item", kind: "cell", lv: 2 });
  game.selected = -1;
  game.clickCell(cellIndex(0, 0));
  res = game.clickCell(cellIndex(0, 1));
  assert.equal(res.kind, "merge");
  assert.deepEqual(get(game, 0, 1), { t: "item", kind: "cell", lv: 3 });

  // Lv3 已满级
  setCell(game, 0, 0, { t: "item", kind: "cell", lv: 3 });
  setCell(game, 0, 2, { t: "item", kind: "cell", lv: 3 });
  game.selected = -1;
  game.clickCell(cellIndex(0, 0));
  res = game.clickCell(cellIndex(0, 2));
  assert.equal(res.kind, "max-level");
  assert.deepEqual(get(game, 0, 0), { t: "item", kind: "cell", lv: 3 });
  assert.deepEqual(get(game, 0, 2), { t: "item", kind: "cell", lv: 3 });
});

test("配方合成：细胞 + 神经 → 线虫（+3 金币），线虫 + 血管 → 环节动物（+8 金币），并完成任务", () => {
  const { game } = makeV2();
  game.state.gold = 0;
  game.state.done = {};

  // 线虫
  setCell(game, 0, 0, { t: "item", kind: "cell", lv: 1 });
  setCell(game, 0, 1, { t: "item", kind: "nerve", lv: 1 });
  game.clickCell(cellIndex(0, 0));
  let res = game.clickCell(cellIndex(0, 1));
  assert.equal(res.kind, "recipe");
  assert.equal(res.out, "worm");
  assert.deepEqual(get(game, 0, 1), { t: "item", kind: "worm", lv: 1 });
  assert.deepEqual(get(game, 0, 0), { t: "empty" });
  assert.equal(game.state.done["v2-3"], true);
  assert.equal(game.state.gold, 3 + 10);

  // 环节动物
  setCell(game, 0, 2, { t: "item", kind: "vessel", lv: 1 });
  game.selected = -1;
  game.clickCell(cellIndex(0, 1));
  res = game.clickCell(cellIndex(0, 2));
  assert.equal(res.kind, "recipe");
  assert.equal(res.out, "annelid");
  assert.deepEqual(get(game, 0, 2), { t: "item", kind: "annelid", lv: 1 });
  assert.equal(game.state.done["v2-5"], true);
  assert.equal(game.state.gold, 13 + 8 + 15);

  // 完成 v2 全部 5 条任务共 40 金币（这里补上 v2-1/2/4 的产出）
  game.tapMother(cellIndex(1, 1));
  game.tapMother(cellIndex(3, 4));
  game.tapMother(cellIndex(6, 5));
  assert.equal(game.progress().doneCount, 5);
  assert.equal(game.state.gold, 40 + 5 + 5 + 5 + 3 + 8 - 15); // 任务合计 40 + 配方额外 11
  assert.equal(game.state.gold, 51);
});

test("配方合成顺序可互换，且配方必须是两个 Lv1", () => {
  const { game } = makeV2();
  // 神经先选，细胞后选
  setCell(game, 0, 0, { t: "item", kind: "nerve", lv: 1 });
  setCell(game, 0, 1, { t: "item", kind: "cell", lv: 1 });
  game.clickCell(cellIndex(0, 0));
  let res = game.clickCell(cellIndex(0, 1));
  assert.equal(res.kind, "recipe");
  assert.equal(res.out, "worm");

  // 细胞 Lv2 + 神经 Lv1 不能合成
  setCell(game, 0, 0, { t: "item", kind: "cell", lv: 2 });
  setCell(game, 0, 2, { t: "item", kind: "nerve", lv: 1 });
  game.selected = -1;
  game.clickCell(cellIndex(0, 0));
  res = game.clickCell(cellIndex(0, 2));
  assert.equal(res.kind, "recipe-needs-lv1");
  assert.deepEqual(get(game, 0, 0), { t: "item", kind: "cell", lv: 2 });
  assert.deepEqual(get(game, 0, 2), { t: "item", kind: "nerve", lv: 1 });
  assert.equal(game.selected, cellIndex(0, 2));
});

test("不匹配配方：提示规则且不产生变化；物种本身不可继续同种合成", () => {
  const { game } = makeV2();
  game.state.gold = 0;
  setCell(game, 0, 0, { t: "item", kind: "cell", lv: 1 });
  setCell(game, 0, 1, { t: "item", kind: "vessel", lv: 1 });
  game.clickCell(cellIndex(0, 0));
  let res = game.clickCell(cellIndex(0, 1));
  assert.equal(res.kind, "incompatible");
  assert.ok(hasToast(res.events, "无法合成"));
  assert.ok(hasToast(res.events, "线虫 = 细胞 + 神经"));
  assert.deepEqual(get(game, 0, 0), { t: "item", kind: "cell", lv: 1 });
  assert.deepEqual(get(game, 0, 1), { t: "item", kind: "vessel", lv: 1 });
  assert.equal(game.state.gold, 0);

  // 两个线虫：已是最高等级
  setCell(game, 1, 0, { t: "item", kind: "worm", lv: 1 });
  setCell(game, 1, 1, { t: "item", kind: "worm", lv: 1 });
  game.selected = -1;
  game.clickCell(cellIndex(1, 0));
  res = game.clickCell(cellIndex(1, 1));
  assert.equal(res.kind, "max-level");
  assert.ok(hasToast(res.events, "最高等级"));
});

test("第二卷任务列表构建正确（任务、奖励金币合计 40）", () => {
  const { game } = makeV2();
  const view = game.tasksView();
  assert.equal(view.length, 5);
  const total = view.reduce((sum, [t]) => sum + t.gold, 0);
  assert.equal(total, 40);
  assert.deepEqual(
    view.map(([t]) => t.id),
    ["v2-1", "v2-2", "v2-3", "v2-4", "v2-5"]
  );
});

/* ============ 存档 ============ */

test("存档恢复：金币/宝石/等级/棋盘/任务/卷进度/世界树状态完整恢复", () => {
  const { game, clock, storage } = makeGame();
  game.state.gems = 88;
  game.state.gold = 6;
  game.state.maxLevel = 3;
  game.state.done["v1-1"] = true;
  game.state.done["v1-2"] = true;
  setCell(game, 2, 2, { t: "item", kind: "dust", lv: 3 });
  game.save();

  clock.t += 5 * 60_000; // 离线 5 分钟
  const g2 = new Game({ storage, now: () => clock.t, random: NO_DROP });
  assert.equal(g2.state.gems, 88);
  assert.equal(g2.state.gold, 6);
  assert.equal(g2.state.maxLevel, 3);
  assert.equal(g2.state.done["v1-1"], true);
  assert.deepEqual(get(g2, 2, 2), { t: "item", kind: "dust", lv: 3 });
  assert.equal(g2.state.energy, 35); // 30 + 5
  assert.equal(g2.selected, -1);
});

test("存档恢复第二卷：母体棋盘与第一卷备份都可读取", () => {
  const ctx = makeV2();
  const { game, clock, storage } = ctx;
  game.tapMother(cellIndex(1, 1));
  game.save();
  clock.t += 60_000;
  const g2 = new Game({ storage, now: () => clock.t, random: NO_DROP });
  assert.equal(g2.state.volume, 2);
  assert.equal(g2.state.wtUnlocked, true);
  assert.deepEqual(get(g2, 1, 1), { t: "mother", kind: "cell" });
  assert.deepEqual(get(g2, 3, 4), { t: "mother", kind: "nerve" });
  assert.ok(Array.isArray(g2.state.vol1Backup));
  g2.enterVolume(1);
  assert.equal(g2.state.cells.filter((c) => c.t === "frozen").length, 30);
});

test("损坏存档与不完整存档容错：回退初始状态且不抛错", () => {
  const bad = createMemoryStorageAdapter("{not-json");
  const g1 = new Game({ storage: bad, now: () => 5000, random: NO_DROP });
  assert.equal(g1.state.energy, 30);
  assert.equal(g1.state.cells.length, 63);

  const partial = createMemoryStorageAdapter(
    JSON.stringify({ gold: 10, energy: 200, level: 99, cells: ["bad"] })
  );
  const g2 = new Game({ storage: partial, now: () => 5000, random: NO_DROP });
  assert.equal(g2.state.gold, 10);
  assert.equal(g2.state.level, 10);
  assert.equal(g2.state.energy, 76); // 被截断到 Lv10 上限
  assert.equal(g2.state.cells.length, 63);
  assert.equal(g2.state.cells.filter((c) => c.t === "frozen").length, 30);
});

test("第二卷中非法存档（未开放世界树却在第二卷）回退到第一卷棋盘", () => {
  const raw = JSON.stringify({
    wtUnlocked: false,
    volume: 2,
    cells: buildVolume(2),
    vol1Backup: buildVolume(1)
  });
  const storage = createMemoryStorageAdapter(raw);
  const g = new Game({ storage, now: () => 5000, random: NO_DROP });
  assert.equal(g.state.volume, 1);
  assert.equal(g.state.cells.filter((c) => c.t === "frozen").length, 30);
});

test("tasksView 与 progress 返回当前卷任务进度", () => {
  const { game } = makeGame();
  let p = game.progress();
  assert.equal(p.doneCount, 0);
  assert.equal(p.total, 6);
  assert.equal(p.current.id, "v1-1");
  game.tapMother(cellIndex(1, 4));
  p = game.progress();
  assert.equal(p.doneCount, 1);
  assert.equal(p.current.id, "v1-2");
});
