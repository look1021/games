import {
  COLS,
  ROWS,
  CONFIG,
  maxEnergyFor,
  productionFor,
  upgradeCostFor,
} from './config.js';
import {
  ROWS_V1,
  V2_MOTHERS,
  MAX_LEVEL_BY_KIND,
  TASKS_V1,
  TASKS_V2,
  tasksOfVolume,
  itemName,
  maxLevelOf,
  findRecipe,
} from './data.js';

export {
  COLS,
  ROWS,
  maxEnergyFor,
  productionFor,
  upgradeCostFor,
  TASKS_V1,
  TASKS_V2,
  itemName,
  maxLevelOf,
  findRecipe,
};

const MOTHER_KINDS = new Set(['dust', 'cell', 'nerve', 'vessel']);
const ITEM_KINDS = new Set(['dust', 'cell', 'nerve', 'vessel', 'worm', 'annelid']);

export function cellIndex(r, c) {
  return r * COLS + c;
}

export function isValidCell(r, c) {
  return Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < ROWS && c >= 0 && c < COLS;
}

export function validCells() {
  const list = [];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) list.push({ r, c });
  }
  return list;
}

export function buildVolume(volume) {
  const cells = new Array(COLS * ROWS).fill(null);
  if (volume === 2) {
    for (const { r, c, kind } of V2_MOTHERS) {
      cells[cellIndex(r, c)] = { kind, level: 1, mother: true };
    }
    return cells;
  }
  for (let r = 0; r < ROWS; r += 1) {
    const row = ROWS_V1[r];
    for (let c = 0; c < COLS; c += 1) {
      const ch = row[c];
      if (ch === 'F') cells[cellIndex(r, c)] = { kind: 'frozen', level: 1 };
      else if (ch === 'M') cells[cellIndex(r, c)] = { kind: 'dust', level: 1, mother: true };
    }
  }
  return cells;
}

export function createInitialState(now = Date.now()) {
  return {
    volume: 1,
    gold: CONFIG.initial.gold,
    energy: CONFIG.initial.energy,
    gems: CONFIG.initial.gems,
    level: CONFIG.initial.level,
    lastEnergyAt: now,
    firstBuyUsed: false,
    maxLevel: 0,
    wtUnlocked: false,
    done: [],
    cells: buildVolume(1),
    vol1Backup: null,
    vol2Backup: null,
  };
}

function cloneCells(cells) {
  return cells.map((cell) => (cell ? { ...cell } : null));
}

function validCellEntry(cell) {
  if (cell === null) return true;
  if (!cell || typeof cell !== 'object' || Array.isArray(cell)) return false;
  if (cell.kind === 'frozen') return true;
  if (!ITEM_KINDS.has(cell.kind)) return false;
  const lv = Number(cell.level);
  if (!Number.isFinite(lv)) return false;
  const level = Math.floor(lv);
  if (level < 1 || level > maxLevelOf(cell.kind)) return false;
  if (cell.mother && !MOTHER_KINDS.has(cell.kind)) return false;
  return true;
}

function sanitizeCell(cell) {
  if (!cell) return null;
  if (cell.kind === 'frozen') return { kind: 'frozen', level: 1 };
  const level = Math.max(1, Math.min(maxLevelOf(cell.kind), Math.floor(Number(cell.level) || 1)));
  const out = { kind: cell.kind, level };
  if (cell.mother && MOTHER_KINDS.has(cell.kind)) out.mother = true;
  return out;
}

function validCellsArray(cells) {
  return (
    Array.isArray(cells) &&
    cells.length === COLS * ROWS &&
    cells.every((cell) => validCellEntry(cell))
  );
}

function sanitizeCellsArray(cells) {
  if (!validCellsArray(cells)) return null;
  return cells.map((cell) => sanitizeCell(cell));
}

function intOr(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.floor(n);
}

function normalizeState(parsed, nowMs) {
  const base = createInitialState(nowMs);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return base;

  let level = intOr(parsed.level, base.level);
  level = Math.max(1, Math.min(CONFIG.level.max, level));
  const cap = maxEnergyFor(level);

  let gold = Math.max(0, intOr(parsed.gold, base.gold));
  let gems = Math.max(0, intOr(parsed.gems, base.gems));
  let energy = intOr(parsed.energy, base.energy);
  energy = Math.max(0, Math.min(cap, energy));

  let maxLevel = Math.max(0, Math.min(6, intOr(parsed.maxLevel, 0)));
  for (const cell of Array.isArray(parsed.cells) ? parsed.cells : []) {
    if (cell && ITEM_KINDS.has(cell.kind) && !cell.mother) {
      maxLevel = Math.max(maxLevel, Math.floor(Number(cell.level) || 0));
    }
  }

  const wtUnlocked = Boolean(parsed.wtUnlocked);
  let volume = parsed.volume === 2 ? 2 : 1;
  const volumeFallback = volume === 2 && !wtUnlocked;
  if (volumeFallback) volume = 1;

  const done = Array.isArray(parsed.done)
    ? [...new Set(parsed.done.filter((id) => typeof id === 'string'))]
    : [];

  let lastEnergyAt = Number(parsed.lastEnergyAt);
  if (!Number.isFinite(lastEnergyAt) || lastEnergyAt <= 0) lastEnergyAt = nowMs;
  if (lastEnergyAt > nowMs) lastEnergyAt = nowMs;

  const vol1Backup = sanitizeCellsArray(parsed.vol1Backup);
  const vol2Backup = sanitizeCellsArray(parsed.vol2Backup);
  let cells;
  if (volumeFallback) cells = vol1Backup ? cloneCells(vol1Backup) : buildVolume(1);
  else cells = sanitizeCellsArray(parsed.cells) || buildVolume(volume);

  return {
    volume,
    gold,
    energy,
    gems,
    level,
    lastEnergyAt,
    firstBuyUsed: Boolean(parsed.firstBuyUsed),
    maxLevel,
    wtUnlocked,
    done,
    cells,
    vol1Backup,
    vol2Backup,
  };
}

export class Game {
  constructor({ storage, now, random } = {}) {
    this.storage = storage;
    this.now = typeof now === 'function' ? now : () => Date.now();
    this.random = typeof random === 'function' ? random : Math.random;
    this.selected = null;
    this.state = createInitialState(this.now());
    this.load();
  }

  load() {
    const nowMs = this.now();
    let parsed = null;
    const raw = this.storage && typeof this.storage.read === 'function' ? this.storage.read() : null;
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = null;
      }
    }
    this.state = normalizeState(parsed, nowMs);
    this.selected = null;
    this.applyOfflineEnergy();
    this.save();
  }

  save() {
    if (this.storage && typeof this.storage.write === 'function') {
      this.storage.write(JSON.stringify(this.state));
    }
  }

  toast(text, ms = 1800) {
    return { type: 'toast', text, ms };
  }

  applyOfflineEnergy() {
    const nowMs = this.now();
    const cap = maxEnergyFor(this.state.level);
    if (this.state.energy >= cap) {
      this.state.lastEnergyAt = nowMs;
      return 0;
    }
    const capMs = CONFIG.energy.offlineCapHours * 3600 * 1000;
    const elapsed = Math.min(Math.max(0, nowMs - this.state.lastEnergyAt), capMs);
    const steps = Math.floor(elapsed / (CONFIG.energy.regenSeconds * 1000));
    if (steps <= 0) return 0;
    const gain = Math.min(steps, cap - this.state.energy);
    this.state.energy += gain;
    if (this.state.energy >= cap) this.state.lastEnergyAt = nowMs;
    else {
      this.state.lastEnergyAt = nowMs - (elapsed - steps * CONFIG.energy.regenSeconds * 1000);
    }
    return gain;
  }

  tick() {
    const gained = this.applyOfflineEnergy();
    if (gained > 0) this.save();
    return gained;
  }

  msToNextEnergy() {
    const cap = maxEnergyFor(this.state.level);
    if (this.state.energy >= cap) return 0;
    const elapsed = Math.max(0, this.now() - this.state.lastEnergyAt);
    const period = CONFIG.energy.regenSeconds * 1000;
    const rem = period - (elapsed % period);
    return rem <= 0 ? period : rem;
  }

  emptyCellsFrom(r, c) {
    const list = [];
    for (let rr = 0; rr < ROWS; rr += 1) {
      for (let cc = 0; cc < COLS; cc += 1) {
        if (this.state.cells[cellIndex(rr, cc)] === null) {
          list.push({ r: rr, c: cc, d: Math.abs(rr - r) + Math.abs(cc - c) });
        }
      }
    }
    list.sort((a, b) => a.d - b.d || a.r - b.r || a.c - b.c);
    return list.map(({ r: rr, c: cc }) => ({ r: rr, c: cc }));
  }

  completeTasks(match) {
    const events = [];
    const tasks = tasksOfVolume(this.state.volume);
    for (const task of tasks) {
      if (this.state.done.includes(task.id)) continue;
      let hit = false;
      if (match.event === 'produce') {
        hit = task.on.event === 'produce' && task.on.kind === match.kind;
      } else if (match.event === 'merge') {
        hit =
          task.on.event === 'merge' &&
          task.on.kind === match.kind &&
          match.level >= (task.on.minLv || 1);
      }
      if (!hit) continue;
      this.state.done.push(task.id);
      this.state.gold += task.gold;
      events.push({ type: 'task', id: task.id, gold: task.gold, text: task.text });
    }
    return events;
  }

  dropGold(level, kind) {
    if (kind !== 'dust') return 0;
    const drop = CONFIG.drops[level];
    if (!drop) return 0;
    if (drop.chance < 1 && this.random() >= drop.chance) return 0;
    this.state.gold += drop.amount;
    return drop.amount;
  }

  tapMother(r, c) {
    if (!isValidCell(r, c)) return { ok: false, reason: 'invalid', events: [] };
    const cell = this.state.cells[cellIndex(r, c)];
    if (!cell || !cell.mother) return { ok: false, reason: 'notMother', events: [] };

    if (this.state.energy <= 0) {
      return {
        ok: false,
        reason: 'noEnergy',
        events: [
          { type: 'toast', text: '能量不足，用宝石补充能量吧' },
          { type: 'modal', modal: 'modalEnergy' },
        ],
      };
    }

    const empties = this.emptyCellsFrom(r, c);
    if (empties.length === 0) {
      return {
        ok: false,
        reason: 'boardFull',
        events: [{ type: 'toast', text: '棋盘已满，先合成腾出空格' }],
      };
    }

    this.state.energy -= 1;
    const target = empties[0];
    const item = { kind: cell.kind, level: 1 };
    this.state.cells[cellIndex(target.r, target.c)] = item;
    this.state.maxLevel = Math.max(this.state.maxLevel, 1);
    const events = this.completeTasks({ event: 'produce', kind: item.kind });
    this.save();
    return { ok: true, target, item, events };
  }

  clickCell(r, c) {
    if (!isValidCell(r, c)) return { ok: false, reason: 'invalid', events: [] };
    const idx = cellIndex(r, c);
    const cell = this.state.cells[idx];
    if (!cell) {
      return { ok: false, reason: 'empty', events: [] };
    }
    if (cell.mother) return this.tapMother(r, c);

    if (this.selected) {
      const sIdx = cellIndex(this.selected.r, this.selected.c);
      const sCell = this.state.cells[sIdx];
      if (!sCell || sCell.kind === 'frozen' || sCell.mother) this.selected = null;
    }

    if (cell.kind === 'frozen') {
      if (!this.selected) {
        return {
          ok: false,
          reason: 'frozenNoSelection',
          events: [this.toast('冰冻格不能点亮：需用同等级部件合并解冻（碎石子 Lv1）', 2200)],
        };
      }
      const sIdx = cellIndex(this.selected.r, this.selected.c);
      const sCell = this.state.cells[sIdx];
      if (sCell.kind !== 'dust' || sCell.level !== 1) {
        return {
          ok: false,
          reason: 'frozenMismatch',
          events: [this.toast('冰冻格需要与同等级部件合并解冻：碎石子 Lv1', 2200)],
        };
      }
      this.state.cells[sIdx] = null;
      this.state.cells[idx] = { kind: 'dust', level: 2 };
      this.state.maxLevel = Math.max(this.state.maxLevel, 2);
      this.selected = null;
      const events = this.completeTasks({ event: 'merge', kind: 'dust', level: 2 });
      const dropped = this.dropGold(2, 'dust');
      if (dropped > 0) events.push(this.toast(`掉落奖励：+${dropped} 金币`, 1600));
      this.save();
      return { ok: true, kind: 'merge', target: { r, c }, level: 2, dropped, events };
    }

    if (!this.selected) {
      this.selected = { r, c };
      return { ok: true, kind: 'select', selected: { r, c }, events: [] };
    }

    if (this.selected.r === r && this.selected.c === c) {
      this.selected = null;
      return { ok: true, kind: 'deselect', events: [] };
    }

    const sIdx = cellIndex(this.selected.r, this.selected.c);
    const sCell = this.state.cells[sIdx];
    if (!sCell) {
      this.selected = { r, c };
      return { ok: true, kind: 'select', selected: { r, c }, events: [] };
    }

    if (sCell.kind === cell.kind) {
      if (sCell.level === cell.level) {
        if (cell.level >= maxLevelOf(cell.kind)) {
          return {
            ok: false,
            reason: 'maxLevel',
            events: [this.toast('已是最高等级')],
          };
        }
        const newLevel = cell.level + 1;
        this.state.cells[sIdx] = null;
        this.state.cells[idx] = { kind: cell.kind, level: newLevel };
        this.selected = null;
        this.state.maxLevel = Math.max(this.state.maxLevel, newLevel);
        const events = this.completeTasks({ event: 'merge', kind: cell.kind, level: newLevel });
        const dropped = this.dropGold(newLevel, cell.kind);
        if (dropped > 0) events.push(this.toast(`掉落奖励：+${dropped} 金币`, 1600));
        this.save();
        return {
          ok: true,
          kind: 'merge',
          target: { r, c },
          level: newLevel,
          dropped,
          events,
        };
      }
      return {
        ok: false,
        reason: 'levelMismatch',
        events: [
          this.toast(
            `「${itemName(sCell.kind, sCell.level)}」与「${itemName(cell.kind, cell.level)}」等级不同，无法合成`,
          ),
        ],
      };
    }

    const recipe =
      sCell.level === 1 && cell.level === 1 ? findRecipe(sCell.kind, cell.kind) : null;
    if (recipe) {
      this.state.cells[sIdx] = null;
      this.state.cells[idx] = { kind: recipe.out, level: 1 };
      this.selected = null;
      this.state.maxLevel = Math.max(this.state.maxLevel, 1);
      this.state.gold += recipe.gain;
      const events = this.completeTasks({ event: 'merge', kind: recipe.out, level: 1 });
      events.push(this.toast(`合成「${itemName(recipe.out, 1)}」，获得 ${recipe.gain} 金币`, 1800));
      this.save();
      return {
        ok: true,
        kind: 'recipe',
        target: { r, c },
        out: recipe.out,
        gained: recipe.gain,
        events,
      };
    }

    return {
      ok: false,
      reason: 'noRecipe',
      events: [
        this.toast(
          `「${itemName(sCell.kind, sCell.level)}」与「${itemName(cell.kind, cell.level)}」无法合成\n线虫 = 细胞 + 神经；环节动物 = 线虫 + 血管`,
          2600,
        ),
      ],
    };
  }

  upgradeInfo() {
    const level = this.state.level;
    const maxed = level >= CONFIG.level.max;
    const cost = maxed ? null : upgradeCostFor(level);
    const gateLv = level === 1 && !this.state.wtUnlocked ? 6 : null;
    const canAfford = !maxed && this.state.gold >= cost;
    let reason = '';
    if (maxed) reason = 'maxed';
    else if (level === 1 && this.state.maxLevel < 6) reason = 'needMaxLevel';
    else if (!canAfford) reason = 'noGold';
    return {
      level,
      next: Math.min(CONFIG.level.max, level + 1),
      maxed,
      cost,
      gateLv,
      maxLevel: this.state.maxLevel,
      canAfford,
      canUpgrade: !reason,
      reason,
      openTreeOnUpgrade: level === 1 && !this.state.wtUnlocked,
    };
  }

  upgrade() {
    const info = this.upgradeInfo();
    if (!info.canUpgrade) {
      return { ok: false, reason: info.reason, events: [] };
    }
    const oldLevel = this.state.level;
    this.state.gold -= info.cost;
    this.state.level = oldLevel + 1;
    const events = [];
    if (oldLevel === 1 && !this.state.wtUnlocked) {
      this.state.wtUnlocked = true;
      events.push(this.toast('世界树已开放', 1800));
      events.push({ type: 'modal', modal: 'modalTree' });
    }
    this.save();
    return { ok: true, level: this.state.level, events };
  }

  enterVolume(volume) {
    if (volume !== 1 && volume !== 2) {
      return { ok: false, reason: 'invalid', events: [] };
    }
    if (volume === 2 && !this.state.wtUnlocked) {
      return {
        ok: false,
        reason: 'locked',
        events: [this.toast('世界树尚未开放：完成第一卷并升级后解锁', 2200)],
      };
    }
    if (volume === this.state.volume) {
      return { ok: true, kind: 'same', events: [] };
    }
    if (volume === 2) {
      this.state.vol1Backup = cloneCells(this.state.cells);
      this.state.cells = this.state.vol2Backup
        ? cloneCells(this.state.vol2Backup)
        : buildVolume(2);
    } else {
      this.state.vol2Backup = cloneCells(this.state.cells);
      this.state.cells = this.state.vol1Backup
        ? cloneCells(this.state.vol1Backup)
        : buildVolume(1);
    }
    this.state.volume = volume;
    this.selected = null;
    this.save();
    return { ok: true, kind: 'switch', volume, events: [] };
  }

  topUp(cost) {
    const opt = CONFIG.topup.find((t) => t.cost === Number(cost));
    if (!opt) return { ok: false, reason: 'invalidOption', events: [] };
    const cap = maxEnergyFor(this.state.level);
    if (this.state.energy >= cap) {
      return { ok: false, reason: 'energyFull', events: [this.toast('能量已满')] };
    }
    if (this.state.gems < opt.cost) {
      return {
        ok: false,
        reason: 'noGems',
        events: [this.toast('宝石不足，前往商店购买', 1800)],
      };
    }
    this.state.gems -= opt.cost;
    const before = this.state.energy;
    this.state.energy = Math.min(cap, before + opt.gain);
    const added = this.state.energy - before;
    this.save();
    return { ok: true, added, events: [this.toast(`能量 +${added}`, 1400)] };
  }

  buySku(id) {
    const sku = CONFIG.skus.find((s) => s.id === id);
    if (!sku) return { ok: false, reason: 'invalidSku', events: [] };
    const doubled = !this.state.firstBuyUsed;
    const gained = sku.gems * (doubled ? 2 : 1);
    this.state.gems += gained;
    this.state.firstBuyUsed = true;
    this.save();
    return {
      ok: true,
      gemsGained: gained,
      doubled,
      events: [
        this.toast(doubled ? `首购双倍：宝石 +${gained}` : `宝石 +${gained}`, 1800),
      ],
    };
  }

  tasksView() {
    return tasksOfVolume(this.state.volume).map((t) => ({
      id: t.id,
      text: t.text,
      gold: t.gold,
      done: this.state.done.includes(t.id),
    }));
  }

  progress() {
    const tasks = this.tasksView();
    const doneCount = tasks.filter((t) => t.done).length;
    return {
      volume: this.state.volume,
      total: tasks.length,
      done: doneCount,
      gold: this.state.gold,
      energy: this.state.energy,
      gems: this.state.gems,
      level: this.state.level,
      maxLevel: this.state.maxLevel,
      wtUnlocked: this.state.wtUnlocked,
    };
  }
}
