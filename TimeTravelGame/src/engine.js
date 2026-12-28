/* 拾光·世界树 V2.3 — 纯规则引擎（不依赖 DOM，可单元测试）
 *
 * 规则摘要：
 * - 子部件不能移动，只能点击选中后与同种同级部件或配方部件合并。
 * - 冰冻格不能点亮/不能耗能解冻、不可移入移出，只能被同等级部件（碎石子 Lv1）合并解除，得到星尘 Lv2。
 * - 母体点击 -1 能量，产出 1+floor((L-1)/3) 个对应基础件，放到曼哈顿最近空格（行列升序）。
 * - 能量上限 40+4×(L-1)，60s +1，离线最多 8h；补能三档 10→10 / 20→24 / 40→56。
 * - 金币：任务奖励 + 第一卷星尘系合成掉落；第一卷点亮太阳系 Lv6 且金币 ≥20 才可升级并开放世界树。
 * - 第二卷：三母体（细胞/神经/血管），各自只产 Lv1；线虫=细胞+神经，环节动物=线虫+血管（均需两个 Lv1）。
 */

import { CONFIG, COLS, ROWS, maxEnergyFor, productionFor, upgradeCostFor } from "./config.js";
import {
  ROWS_V1,
  V2_MOTHERS,
  RECIPES,
  TASKS_V1,
  TASKS_V2,
  itemName,
  maxLevelOf,
  findRecipe,
  tasksOfVolume
} from "./data.js";

export { COLS, ROWS, maxEnergyFor, productionFor, upgradeCostFor };

export function cellIndex(r, c) {
  return r * COLS + c;
}

function isPlainObject(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

export function isValidCell(c) {
  if (!isPlainObject(c)) return false;
  if (c.t === "empty" || c.t === "frozen") return true;
  if (c.t === "mother") return typeof c.kind === "string";
  if (c.t === "item") return typeof c.kind === "string" && Number.isInteger(c.lv) && c.lv >= 1;
  return false;
}

export function validCells(cells) {
  return Array.isArray(cells) && cells.length === COLS * ROWS && cells.every(isValidCell);
}

export function buildVolume(volume) {
  const cells = Array.from({ length: COLS * ROWS }, () => ({ t: "empty" }));
  if (volume === 2) {
    for (const m of V2_MOTHERS) {
      cells[cellIndex(m.r, m.c)] = { t: "mother", kind: m.kind };
    }
    return cells;
  }
  ROWS_V1.forEach((line, r) => {
    for (let c = 0; c < COLS; c++) {
      const ch = line.charAt(c);
      if (ch === "F") cells[cellIndex(r, c)] = { t: "frozen" };
      else if (ch === "M") cells[cellIndex(r, c)] = { t: "mother", kind: "dust" };
    }
  });
  return cells;
}

export function createInitialState() {
  return {
    gold: CONFIG.initial.gold,
    energy: CONFIG.initial.energy,
    gems: CONFIG.initial.gems,
    level: CONFIG.initial.level,
    lastEnergyAt: 0,
    firstBuyUsed: false,
    maxLevel: 1,
    volume: 1,
    done: {},
    wtUnlocked: false,
    cells: buildVolume(1),
    vol1Backup: null,
    vol2Backup: null
  };
}

function sanitizeState(raw) {
  if (!isPlainObject(raw)) return null;
  const base = createInitialState();
  const level = Number.isInteger(raw.level)
    ? Math.min(CONFIG.level.max, Math.max(1, raw.level))
    : base.level;
  return {
    gold: Number.isFinite(raw.gold) && raw.gold >= 0 ? Math.floor(raw.gold) : base.gold,
    energy: Number.isFinite(raw.energy) && raw.energy >= 0 ? Math.floor(raw.energy) : base.energy,
    gems: Number.isFinite(raw.gems) && raw.gems >= 0 ? Math.floor(raw.gems) : base.gems,
    level,
    lastEnergyAt: Number.isFinite(raw.lastEnergyAt) ? raw.lastEnergyAt : 0,
    firstBuyUsed: !!raw.firstBuyUsed,
    maxLevel: Number.isFinite(raw.maxLevel)
      ? Math.min(6, Math.max(1, Math.floor(raw.maxLevel)))
      : 1,
    volume: raw.volume === 2 ? 2 : 1,
    done: isPlainObject(raw.done)
      ? Object.fromEntries(Object.entries(raw.done).filter(([, v]) => v === true))
      : {},
    wtUnlocked: !!raw.wtUnlocked,
    cells: validCells(raw.cells) ? raw.cells : null,
    vol1Backup: validCells(raw.vol1Backup) ? raw.vol1Backup : null,
    vol2Backup: validCells(raw.vol2Backup) ? raw.vol2Backup : null
  };
}

function taskMatches(task, evt) {
  const on = task.on;
  if (!on) return false;
  if (on.event === "produce") return evt.type === "produce" && evt.kind === on.kind;
  if (on.event === "merge") return evt.type === "merge" && evt.kind === on.kind && evt.lv >= on.minLv;
  if (on.event === "recipe") return evt.type === "recipe" && evt.out === on.out;
  return false;
}

export class Game {
  constructor({ storage = null, now = () => Date.now(), random = Math.random } = {}) {
    this.storage = storage;
    this.now = now;
    this.random = random;
    this.state = createInitialState();
    this.selected = -1;
    this.load();
  }

  /* ---------------- 存档 ---------------- */
  load() {
    const now = this.now();
    let loaded = null;
    if (this.storage) {
      try {
        loaded = sanitizeState(JSON.parse(this.storage.read() || "null"));
      } catch (e) {
        loaded = null;
      }
    }
    if (loaded) {
      this.state = loaded;
      if (this.state.volume === 2 && !this.state.wtUnlocked) {
        this.state.volume = 1;
        this.state.cells = this.state.vol1Backup || buildVolume(1);
        this.state.vol1Backup = null;
      }
      if (!this.state.cells) {
        if (this.state.volume === 2 && this.state.vol1Backup) {
          this.state.cells = this.state.vol1Backup;
          this.state.vol1Backup = null;
          this.state.volume = 1;
        } else {
          this.state.cells = buildVolume(this.state.volume);
        }
      }
    } else {
      this.state = createInitialState();
      this.state.lastEnergyAt = now;
    }
    this.applyOfflineEnergy(now);
    this.save();
  }

  save() {
    if (this.storage) this.storage.write(JSON.stringify(this.state));
  }

  applyOfflineEnergy(now) {
    const s = this.state;
    const cap = maxEnergyFor(s.level);
    if (s.energy > cap) s.energy = cap;
    if (s.energy >= cap) {
      s.energy = cap;
      s.lastEnergyAt = now;
      return 0;
    }
    const last = s.lastEnergyAt || now;
    const elapsed = Math.max(0, Math.min(now - last, CONFIG.energy.offlineCapMs));
    const gained = Math.min(cap - s.energy, Math.floor(elapsed / CONFIG.energy.regenMs));
    if (gained > 0) {
      s.energy += gained;
      s.lastEnergyAt = s.energy >= cap ? now : last + gained * CONFIG.energy.regenMs;
    } else if (!s.lastEnergyAt) {
      s.lastEnergyAt = now;
    }
    return gained;
  }

  /* ---------------- 能量恢复 ---------------- */
  tick() {
    const s = this.state;
    const now = this.now();
    const cap = maxEnergyFor(s.level);
    if (s.energy >= cap) {
      s.energy = cap;
      s.lastEnergyAt = now;
      return false;
    }
    const elapsed = now - s.lastEnergyAt;
    if (elapsed < CONFIG.energy.regenMs) return false;
    const gain = Math.min(cap - s.energy, Math.floor(elapsed / CONFIG.energy.regenMs));
    s.energy += gain;
    s.lastEnergyAt = s.energy >= cap ? now : s.lastEnergyAt + gain * CONFIG.energy.regenMs;
    this.save();
    return true;
  }

  msToNextEnergy() {
    const s = this.state;
    const cap = maxEnergyFor(s.level);
    if (s.energy >= cap) return 0;
    const elapsed = Math.max(0, this.now() - s.lastEnergyAt);
    return CONFIG.energy.regenMs - (elapsed % CONFIG.energy.regenMs);
  }

  /* ---------------- 工具 ---------------- */
  toast(events, text, ms) {
    events.push({ type: "toast", text, ms: ms || 1800 });
  }

  emptyCellsFrom(originIdx) {
    const or = Math.floor(originIdx / COLS);
    const oc = originIdx % COLS;
    const list = [];
    for (let i = 0; i < this.state.cells.length; i++) {
      if (this.state.cells[i].t === "empty") {
        const r = Math.floor(i / COLS);
        const c = i % COLS;
        list.push({ i, d: Math.abs(r - or) + Math.abs(c - oc), r, c });
      }
    }
    list.sort((a, b) => a.d - b.d || a.r - b.r || a.c - b.c);
    return list;
  }

  /* ---------------- 任务 / 金币 ---------------- */
  completeTasks(evt, events) {
    for (const task of tasksOfVolume(this.state.volume)) {
      if (this.state.done[task.id]) continue;
      if (!taskMatches(task, evt)) continue;
      this.state.done[task.id] = true;
      this.state.gold += task.gold;
      events.push({ type: "task", id: task.id, gold: task.gold });
      if (task.gold > 0) {
        this.toast(events, `任务完成：${task.title}  金币 +${task.gold}`, 1800);
      } else {
        this.toast(events, `任务完成：${task.title}`, 1500);
      }
    }
  }

  dropGold(newLv) {
    if (this.state.volume !== 1) return 0;
    const drop = CONFIG.drops[newLv];
    if (!drop) return 0;
    if (this.random() < drop.chance) {
      this.state.gold += drop.gold;
      return drop.gold;
    }
    return 0;
  }

  /* ---------------- 母体 ---------------- */
  tapMother(idx) {
    const s = this.state;
    const events = [];
    const cell = s.cells[idx];
    if (!cell || cell.t !== "mother") {
      return { ok: false, reason: "not-mother", events };
    }
    if (s.energy <= 0) {
      this.toast(events, "能量不足，用宝石补充能量吧", 1600);
      events.push({ type: "modal", modal: "modalEnergy" });
      return { ok: false, reason: "energy", events };
    }
    const empties = this.emptyCellsFrom(idx);
    if (!empties.length) {
      this.toast(events, "棋盘已满，先合成腾出空格", 1600);
      return { ok: false, reason: "full", events };
    }
    const kind = cell.kind;
    const count = Math.min(productionFor(s.level), empties.length);
    s.energy -= 1;
    if (s.energy >= maxEnergyFor(s.level)) s.lastEnergyAt = this.now();
    const targets = [];
    for (let k = 0; k < count; k++) {
      const target = empties[k].i;
      s.cells[target] = { t: "item", kind, lv: 1 };
      targets.push(target);
    }
    this.toast(events, `母体产出 ×${count} ${itemName(kind, 1)}`, 900);
    this.completeTasks({ type: "produce", kind, lv: 1 }, events);
    this.save();
    return { ok: true, kind, count, targets, events };
  }

  /* ---------------- 棋盘点击 ---------------- */
  clickCell(idx) {
    const s = this.state;
    const events = [];
    const cell = s.cells[idx];
    if (!cell) return { kind: "invalid", ok: false, changed: false, events };

    if (cell.t === "mother") {
      return { kind: "mother", ok: true, changed: false, events };
    }

    if (cell.t === "empty") {
      if (this.selected !== -1) {
        this.selected = -1;
        this.toast(events, "部件不能移动，只能与同种同级或配方匹配部件合并", 1500);
        return { kind: "no-move", ok: false, changed: true, events };
      }
      return { kind: "empty", ok: true, changed: false, events };
    }

    if (cell.t === "frozen") {
      if (this.selected === -1) {
        this.toast(events, "冰冻格不能点亮：需用同等级部件合并解冻（碎石子 Lv1）", 1600);
        return { kind: "frozen-locked", ok: false, changed: false, events };
      }
      const sel = s.cells[this.selected];
      if (!sel || sel.t !== "item") {
        this.selected = -1;
        return { kind: "frozen-reset", ok: false, changed: true, events };
      }
      if (sel.kind === "dust" && sel.lv === 1) {
        s.cells[this.selected] = { t: "empty" };
        s.cells[idx] = { t: "item", kind: "dust", lv: 2 };
        s.maxLevel = Math.max(s.maxLevel, 2);
        const gold = this.dropGold(2);
        this.selected = -1;
        this.toast(
          events,
          "合并解除冰冻：合成「星尘」（Lv2）" + (gold > 0 ? " · 金币 +" + gold : ""),
          1500
        );
        this.completeTasks({ type: "merge", kind: "dust", lv: 2 }, events);
        this.save();
        return { kind: "frozen-merge", ok: true, changed: true, events, pop: [idx], gold };
      }
      this.toast(events, "冰冻格需要与同等级部件合并解冻：碎石子 Lv1", 1600);
      return { kind: "frozen-mismatch", ok: false, changed: false, events };
    }

    // cell.t === "item"
    if (this.selected === -1) {
      this.selected = idx;
      return { kind: "select", ok: true, changed: true, events };
    }
    if (this.selected === idx) {
      this.selected = -1;
      return { kind: "deselect", ok: true, changed: true, events };
    }
    const a = s.cells[this.selected];
    if (!a || a.t !== "item") {
      this.selected = idx;
      return { kind: "select", ok: true, changed: true, events };
    }

    // 1) 同种
    if (a.kind === cell.kind) {
      if (a.lv === cell.lv) {
        if (cell.lv >= maxLevelOf(cell.kind)) {
          this.toast(events, `「${itemName(cell.kind, cell.lv)}」已是最高等级，无法继续合成`, 1500);
          return { kind: "max-level", ok: false, changed: false, events };
        }
        const nl = cell.lv + 1;
        s.cells[this.selected] = { t: "empty" };
        s.cells[idx] = { t: "item", kind: cell.kind, lv: nl };
        if (cell.kind === "dust") s.maxLevel = Math.max(s.maxLevel, nl);
        const gold = cell.kind === "dust" ? this.dropGold(nl) : 0;
        this.selected = -1;
        this.toast(
          events,
          `合成「${itemName(cell.kind, nl)}」成功` + (gold > 0 ? ` · 金币 +${gold}` : ""),
          1400
        );
        this.completeTasks({ type: "merge", kind: cell.kind, lv: nl }, events);
        this.save();
        return {
          kind: "merge",
          ok: true,
          changed: true,
          events,
          pop: [idx],
          itemKind: cell.kind,
          lv: nl,
          gold
        };
      }
      this.toast(events, `需要两个同级的「${itemName(a.kind, a.lv)}」才能合成`, 1500);
      this.selected = idx;
      return { kind: "level-mismatch", ok: false, changed: true, events };
    }

    // 2) 不同种：配方合成（两个 Lv1）
    if (a.lv === 1 && cell.lv === 1) {
      const recipe = findRecipe(a.kind, cell.kind);
      if (recipe) {
        s.cells[this.selected] = { t: "empty" };
        s.cells[idx] = { t: "item", kind: recipe.out, lv: 1 };
        s.gold += recipe.gold;
        this.selected = -1;
        this.toast(events, `合成「${recipe.name}」成功 · 金币 +${recipe.gold}`, 1600);
        this.completeTasks({ type: "recipe", out: recipe.out }, events);
        this.save();
        return {
          kind: "recipe",
          ok: true,
          changed: true,
          events,
          pop: [idx],
          out: recipe.out,
          gold: recipe.gold
        };
      }
      this.toast(
        events,
        `「${itemName(a.kind, a.lv)}」与「${itemName(cell.kind, cell.lv)}」无法合成\n线虫 = 细胞 + 神经；环节动物 = 线虫 + 血管`,
        1900
      );
      this.selected = idx;
      return { kind: "incompatible", ok: false, changed: true, events };
    }

    this.toast(events, "配方合成需要 Lv1 的基础子件", 1500);
    this.selected = idx;
    return { kind: "recipe-needs-lv1", ok: false, changed: true, events };
  }

  /* ---------------- 补能 / 商店 ---------------- */
  topUp(index) {
    const tier = CONFIG.topup[index];
    const events = [];
    if (!tier) return { ok: false, reason: "invalid", events };
    if (this.state.gems < tier.gems) {
      return { ok: false, reason: "gems", events };
    }
    const cap = maxEnergyFor(this.state.level);
    const real = Math.min(tier.energy, cap - this.state.energy);
    if (real <= 0) {
      this.toast(events, "能量已满", 1200);
      return { ok: false, reason: "full", events };
    }
    this.state.gems -= tier.gems;
    this.state.energy = Math.min(cap, this.state.energy + tier.energy);
    if (this.state.energy >= cap) this.state.lastEnergyAt = this.now();
    this.toast(events, "能量 +" + real, 1200);
    this.save();
    return { ok: true, added: real, events };
  }

  buySku(id) {
    const sku = CONFIG.skus.find((s) => s.id === id);
    const events = [];
    if (!sku) return { ok: false, reason: "invalid", events };
    const doubled = !this.state.firstBuyUsed;
    const got = doubled ? sku.gems * 2 : sku.gems;
    this.state.gems += got;
    this.state.firstBuyUsed = true;
    this.toast(events, "模拟购买成功：宝石 +" + got, 1600);
    this.save();
    return { ok: true, got, doubled, events };
  }

  /* ---------------- 升级 / 世界树 ---------------- */
  upgradeInfo() {
    const s = this.state;
    const level = s.level;
    const maxed = level >= CONFIG.level.max;
    const cost = upgradeCostFor(level);
    const gateLv = level === 1 && !s.wtUnlocked && s.maxLevel < 6;
    let reason = null;
    if (maxed) reason = "maxed";
    else if (gateLv) reason = "need-solar";
    else if (s.gold < cost) reason = "gold";
    return {
      level,
      next: maxed ? level : level + 1,
      maxed,
      cost,
      gateLv,
      maxLevel: s.maxLevel,
      canAfford: s.gold >= cost,
      canUpgrade: !reason,
      reason,
      openTreeOnUpgrade: level === 1 && !s.wtUnlocked
    };
  }

  upgrade() {
    const events = [];
    const info = this.upgradeInfo();
    if (info.maxed) return { ok: false, reason: "maxed", events };
    if (info.gateLv) {
      this.toast(events, "需先点亮太阳系（Lv6）", 1500);
      return { ok: false, reason: "need-solar", events };
    }
    if (this.state.gold < info.cost) {
      this.toast(events, "金币不足", 1200);
      return { ok: false, reason: "gold", events };
    }
    this.state.gold -= info.cost;
    this.state.level = info.level + 1;
    if (this.state.energy >= maxEnergyFor(this.state.level)) this.state.lastEnergyAt = this.now();
    let openedTree = false;
    if (info.openTreeOnUpgrade) {
      this.state.wtUnlocked = true;
      openedTree = true;
      this.toast(events, "升级成功！世界树界面已开放", 1600);
      events.push({ type: "modal", modal: "modalTree" });
    } else {
      this.toast(events, "升级成功！能量上限 +" + CONFIG.energy.maxPerLevel, 1400);
      events.push({ type: "modal", modal: "modalUpgrade" });
    }
    this.save();
    return { ok: true, level: this.state.level, openedTree, events };
  }

  /* ---------------- 卷切换 ---------------- */
  enterVolume(volume) {
    const events = [];
    if (volume !== 1 && volume !== 2) return { ok: false, reason: "invalid", events };
    if (volume === 2 && !this.state.wtUnlocked) {
      this.toast(events, "世界树尚未开放：完成第一卷并升级后解锁", 1600);
      return { ok: false, reason: "locked", events };
    }
    if (volume === this.state.volume) return { ok: true, changed: false, events };
    if (volume === 2) {
      this.state.vol1Backup = this.state.cells;
      this.state.cells = validCells(this.state.vol2Backup)
        ? this.state.vol2Backup
        : buildVolume(2);
      this.state.vol2Backup = null;
      this.state.volume = 2;
      this.toast(events, "进入第二卷 · 生命的诞生", 1400);
    } else {
      this.state.vol2Backup = this.state.cells;
      this.state.cells = validCells(this.state.vol1Backup)
        ? this.state.vol1Backup
        : buildVolume(1);
      this.state.vol1Backup = null;
      this.state.volume = 1;
      this.toast(events, "返回第一卷 · 星球诞生", 1400);
    }
    this.selected = -1;
    this.save();
    return { ok: true, changed: true, volume, events };
  }

  /* ---------------- 视图辅助 ---------------- */
  tasksView() {
    return tasksOfVolume(this.state.volume).map((t) => [t, !!this.state.done[t.id]]);
  }

  progress() {
    const list = this.tasksView();
    const doneCount = list.filter(([, done]) => done).length;
    const current = list.find(([, done]) => !done);
    return {
      volume: this.state.volume,
      doneCount,
      total: list.length,
      current: current ? current[0] : null
    };
  }
}

export { TASKS_V1, TASKS_V2, RECIPES };
