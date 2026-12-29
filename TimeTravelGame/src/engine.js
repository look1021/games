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
  itemName,
  maxLevelOf,
  findRecipe,
} from './data.js';
import {
  EPOCHS,
  allNodeIds,
  epochById,
  epochOfVolume,
} from './timeline.js';
import {
  BIOMES,
  FLORA,
  FAUNA,
  SKY_ITEMS,
  INITIAL_VISIBLE,
  MILESTONES,
  WORLD_ROWS,
  WORLD_COLS,
  defaultCatalog,
  createWorldState,
  createSkyState,
  getCatalogItem,
  isCompatible,
  tileId,
  fogCostFor,
} from './world.js';
import { imagesOfEpoch, infoOfEpoch, allImages } from './manga.js';

export {
  COLS,
  ROWS,
  maxEnergyFor,
  productionFor,
  upgradeCostFor,
  itemName,
  maxLevelOf,
  findRecipe,
  fogCostFor,
  tileId,
};

const TASKS_V1 = EPOCHS.find((e) => e.id === 'earth-birth').nodes;
const TASKS_V2 = EPOCHS.find((e) => e.id === 'life-birth').nodes;
export { TASKS_V1, TASKS_V2 };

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
    cells: buildVolume(1),
    vol1Backup: null,
    vol2Backup: null,
    timeline: { completed: [] },
    world: createWorldState(),
    sky: createSkyState(),
    catalog: defaultCatalog(),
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

function mergeUnlocked(defaults, source, list) {
  const valid = new Set(list.map((item) => item.id));
  const out = [...defaults];
  if (Array.isArray(source)) {
    for (const id of source) {
      if (typeof id === 'string' && valid.has(id) && !out.includes(id)) out.push(id);
    }
  }
  return out;
}

function normalizeWorld(parsed) {
  const base = createWorldState();
  const srcEpochs =
    parsed && parsed.world && parsed.world.epochs && typeof parsed.world.epochs === 'object'
      ? parsed.world.epochs
      : null;
  const epochs = {};
  for (const eid of Object.keys(base.epochs)) {
    const baseEpoch = base.epochs[eid];
    const srcEpoch =
      srcEpochs && srcEpochs[eid] && typeof srcEpochs[eid] === 'object' ? srcEpochs[eid] : null;
    const tiles = {};
    for (const id of Object.keys(baseEpoch.tiles)) {
      const baseTile = baseEpoch.tiles[id];
      const src =
        srcEpoch && srcEpoch.tiles && typeof srcEpoch.tiles === 'object'
          ? srcEpoch.tiles[id]
          : null;
      const tile = { ...baseTile };
      if (src && typeof src === 'object') {
        const biome = BIOMES.some((b) => b.id === src.biome) ? src.biome : baseTile.biome;
        tile.biome = biome;
        tile.flora =
          typeof src.flora === 'string' &&
          FLORA.some((f) => f.id === src.flora) &&
          isCompatible('flora', src.flora, biome)
            ? src.flora
            : null;
        tile.fauna =
          typeof src.fauna === 'string' &&
          FAUNA.some((f) => f.id === src.fauna) &&
          isCompatible('fauna', src.fauna, biome)
            ? src.fauna
            : null;
        tile.fog = baseTile.fog ? src.fog === true : false;
      }
      tiles[id] = tile;
    }
    const visible = Object.values(tiles).filter((tile) => !tile.fog).length;
    const milestones = Array.isArray(srcEpoch && srcEpoch.milestones)
      ? [
          ...new Set(
            srcEpoch.milestones.filter((m) =>
              MILESTONES.some((item) => item.threshold === m),
            ),
          ),
        ]
      : [];
    epochs[eid] = {
      tiles,
      cleared: Math.max(0, visible - INITIAL_VISIBLE.length),
      milestones,
    };
  }
  return { epochs };
}

function normalizeSky(parsed) {
  const base = createSkyState();
  const src = parsed && parsed.sky && typeof parsed.sky === 'object' ? parsed.sky : null;
  if (!src) return base;
  const owned = mergeUnlocked(base.owned, src.owned, SKY_ITEMS);
  const placed = Array.isArray(src.placed)
    ? [...new Set(src.placed.filter((id) => typeof id === 'string' && owned.includes(id)))]
    : base.placed.filter((id) => owned.includes(id));
  return { owned, placed };
}

function normalizeCatalog(parsed) {
  const base = defaultCatalog();
  const src = parsed && parsed.catalog && typeof parsed.catalog === 'object' ? parsed.catalog : {};
  return {
    biomes: mergeUnlocked(base.biomes, src.biomes, BIOMES),
    flora: mergeUnlocked(base.flora, src.flora, FLORA),
    fauna: mergeUnlocked(base.fauna, src.fauna, FAUNA),
  };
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

  const validNodeIds = allNodeIds();
  const legacyDone = Array.isArray(parsed.done) ? parsed.done : [];
  const srcCompleted =
    parsed.timeline && Array.isArray(parsed.timeline.completed)
      ? parsed.timeline.completed
      : [];
  const completed = [
    ...new Set(
      [...legacyDone, ...srcCompleted].filter(
        (id) => typeof id === 'string' && validNodeIds.has(id),
      ),
    ),
  ];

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
    cells,
    vol1Backup,
    vol2Backup,
    timeline: { completed },
    world: normalizeWorld(parsed),
    sky: normalizeSky(parsed),
    catalog: normalizeCatalog(parsed),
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

  currentEpochId() {
    return epochOfVolume(this.state.volume).id;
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

  boardCount(kind, level) {
    return this.state.cells.filter(
      (cell) => cell && !cell.mother && cell.kind === kind && cell.level === level,
    ).length;
  }

  taskNodeView(node) {
    const done = this.state.timeline.completed.includes(node.id);
    const items = (node.items || []).map((it) => {
      const have = this.boardCount(it.kind, it.level);
      return {
        kind: it.kind,
        level: it.level,
        count: it.count,
        name: itemName(it.kind, it.level),
        have: Math.min(have, it.count),
        enough: have >= it.count,
      };
    });
    const ready = items.every((it) => it.enough);
    return {
      id: node.id,
      text: node.text,
      gold: node.gold,
      items,
      ready,
      done,
      canSubmit: !done && ready,
    };
  }

  submitTask(nodeId) {
    const epoch = epochOfVolume(this.state.volume);
    const node = epoch.nodes.find((n) => n.id === nodeId);
    if (!node) {
      return {
        ok: false,
        reason: 'unknown',
        events: [this.toast('该任务不在当前时间线')],
      };
    }
    if (this.state.timeline.completed.includes(node.id)) {
      return { ok: false, reason: 'done', events: [this.toast('该时间线节点已完成')] };
    }
    const items = node.items || [];
    for (const it of items) {
      const have = this.boardCount(it.kind, it.level);
      if (have < it.count) {
        const name = itemName(it.kind, it.level);
        return {
          ok: false,
          reason: 'missing',
          missing: {
            kind: it.kind,
            level: it.level,
            need: it.count,
            have,
            name,
          },
          events: [
            this.toast(`任务未集齐：还需要「${name}」×${it.count}（棋盘 ${have}/${it.count}）`, 2000),
          ],
        };
      }
    }

    const consumed = [];
    for (const it of items) {
      let left = it.count;
      for (let i = this.state.cells.length - 1; i >= 0 && left > 0; i -= 1) {
        const cell = this.state.cells[i];
        if (!cell || cell.mother) continue;
        if (cell.kind !== it.kind || cell.level !== it.level) continue;
        this.state.cells[i] = null;
        left -= 1;
        consumed.push({
          index: i,
          r: Math.floor(i / COLS),
          c: i % COLS,
          kind: it.kind,
          level: it.level,
        });
      }
    }
    if (this.selected) {
      const sIdx = cellIndex(this.selected.r, this.selected.c);
      if (!this.state.cells[sIdx]) this.selected = null;
    }

    this.state.timeline.completed.push(node.id);
    this.state.gold += node.gold;
    this.save();
    return {
      ok: true,
      id: node.id,
      gold: node.gold,
      consumed,
      events: [
        { type: 'task', id: node.id, gold: node.gold, text: node.text },
        this.toast(`提交任务「${node.text}」完成，+${node.gold} 金币`, 1800),
      ],
    };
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
    this.save();
    return { ok: true, target, item, events: [] };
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
      const events = [];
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
        const events = [];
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
      const events = [
        this.toast(`合成「${itemName(recipe.out, 1)}」，获得 ${recipe.gain} 金币`, 1800),
      ];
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

  // ---------- Timeline ----------
  timelineView(epochId) {
    const fallback = epochOfVolume(this.state.volume);
    const epoch = (epochId && epochById(epochId)) || fallback;
    const nodes = epoch.nodes.map((node) => this.taskNodeView(node));
    const done = nodes.filter((node) => node.done).length;
    const current = nodes.find((node) => !node.done) || null;
    return {
      epochId: epoch.id,
      name: epoch.name,
      shortName: epoch.shortName,
      era: epoch.era,
      volume: epoch.volume,
      nodes,
      current,
      done,
      total: nodes.length,
      completedAll: done === nodes.length,
    };
  }

  tasksView() {
    return this.timelineView().nodes;
  }

  progress() {
    const tl = this.timelineView();
    return {
      volume: this.state.volume,
      total: tl.total,
      done: tl.done,
      gold: this.state.gold,
      energy: this.state.energy,
      gems: this.state.gems,
      level: this.state.level,
      maxLevel: this.state.maxLevel,
      wtUnlocked: this.state.wtUnlocked,
    };
  }

  // ---------- World / fog ----------
  epochWorld(epochId) {
    const id = (epochId && epochById(epochId) && epochId) || this.currentEpochId();
    return this.state.world.epochs[id];
  }

  epochProgress(epochId) {
    const eid = (epochId && epochById(epochId) && epochId) || this.currentEpochId();
    const epoch = this.state.world.epochs[eid];
    const tiles = Object.values(epoch.tiles);
    const total = tiles.length;
    const visible = tiles.filter((tile) => !tile.fog).length;
    const cleared = Math.max(0, visible - INITIAL_VISIBLE.length);
    return {
      visible,
      total,
      cleared,
      percent: total ? visible / total : 0,
      fogCost: fogCostFor(cleared),
      milestones: [...epoch.milestones],
    };
  }

  worldView(epochId) {
    const eid = (epochId && epochById(epochId) && epochId) || this.currentEpochId();
    const epoch = epochById(eid);
    const ew = this.state.world.epochs[eid];
    const tiles = [];
    for (let r = 0; r < WORLD_ROWS; r += 1) {
      for (let c = 0; c < WORLD_COLS; c += 1) {
        const id = tileId(r, c);
        const tile = ew.tiles[id];
        const biome = getCatalogItem('biome', tile.biome);
        const flora = tile.flora ? getCatalogItem('flora', tile.flora) : null;
        const fauna = tile.fauna ? getCatalogItem('fauna', tile.fauna) : null;
        tiles.push({
          id,
          r,
          c,
          fog: Boolean(tile.fog),
          biome: tile.biome,
          flora: tile.flora,
          fauna: tile.fauna,
          biomeName: biome ? biome.name : tile.biome,
          biomeIcon: biome ? biome.icon : '❔',
          floraName: flora ? flora.name : null,
          floraIcon: flora ? flora.icon : null,
          faunaName: fauna ? fauna.name : null,
          faunaIcon: fauna ? fauna.icon : null,
        });
      }
    }
    return {
      epochId: eid,
      name: epoch.name,
      shortName: epoch.shortName,
      era: epoch.era,
      tiles,
      progress: this.epochProgress(eid),
    };
  }

  tileAt(r, c, epochId) {
    if (!Number.isInteger(r) || !Number.isInteger(c)) return null;
    if (r < 0 || r >= WORLD_ROWS || c < 0 || c >= WORLD_COLS) return null;
    const eid = (epochId && epochById(epochId) && epochId) || this.currentEpochId();
    const epoch = this.state.world.epochs[eid];
    return epoch ? epoch.tiles[tileId(r, c)] || null : null;
  }

  clearFog(r, c, epochId) {
    const eid = (epochId && epochById(epochId) && epochId) || this.currentEpochId();
    const tile = this.tileAt(r, c, eid);
    if (!tile) return { ok: false, reason: 'invalid', events: [] };
    if (!tile.fog) {
      return {
        ok: false,
        reason: 'notFog',
        events: [this.toast('这格地表已经驱散迷雾', 1400)],
      };
    }
    const before = this.epochProgress(eid);
    const cost = before.fogCost;
    if (this.state.gold < cost) {
      return {
        ok: false,
        reason: 'noGold',
        cost,
        events: [this.toast(`金币不足：驱散这格迷雾需要 ${cost} 金币`, 2000)],
      };
    }
    this.state.gold -= cost;
    tile.fog = false;
    const e = this.state.world.epochs[eid];
    const visibleNow = before.visible + 1;
    e.cleared = Math.max(0, visibleNow - INITIAL_VISIBLE.length);
    const events = [this.toast(`驱散时间迷雾，-${cost} 金币`, 1500)];
    let gemsGained = 0;
    const milestonesGained = [];
    for (const milestone of MILESTONES) {
      if (visibleNow / before.total < milestone.threshold) continue;
      if (e.milestones.includes(milestone.threshold)) continue;
      e.milestones.push(milestone.threshold);
      gemsGained += milestone.gems;
      milestonesGained.push(milestone.threshold);
      events.push(
        this.toast(
          `迷雾里程碑 ${Math.round(milestone.threshold * 100)}%：宝石 +${milestone.gems}`,
          2000,
        ),
      );
    }
    this.state.gems += gemsGained;
    this.save();
    return {
      ok: true,
      cost,
      gems: gemsGained,
      milestones: milestonesGained,
      tile: { ...tile },
      events,
    };
  }

  editTile(r, c, patch = {}, epochId) {
    const eid = (epochId && epochById(epochId) && epochId) || this.currentEpochId();
    const tile = this.tileAt(r, c, eid);
    if (!tile) return { ok: false, reason: 'invalid', events: [] };
    if (tile.fog) {
      return {
        ok: false,
        reason: 'fog',
        events: [this.toast('先驱散这格时间迷雾才能编辑', 2000)],
      };
    }
    const p = patch && typeof patch === 'object' ? patch : {};
    const s = this.state;
    let nextBiome = tile.biome;

    if (p.biome !== undefined && p.biome !== tile.biome) {
      const biome = getCatalogItem('biome', p.biome);
      if (!biome) return { ok: false, reason: 'invalidBiome', events: [] };
      if (!s.catalog.biomes.includes(biome.id)) {
        return {
          ok: false,
          reason: 'lockedBiome',
          cost: biome.cost,
          events: [this.toast(`「${biome.name}」地貌尚未解锁（${biome.cost} 金币）`, 1800)],
        };
      }
      nextBiome = biome.id;
    }

    let nextFlora = tile.flora;
    if (p.flora !== undefined) {
      if (p.flora === null) nextFlora = null;
      else {
        const flora = getCatalogItem('flora', p.flora);
        if (!flora) return { ok: false, reason: 'invalidFlora', events: [] };
        if (!s.catalog.flora.includes(flora.id)) {
          return {
            ok: false,
            reason: 'lockedFlora',
            cost: flora.cost,
            events: [this.toast(`「${flora.name}」尚未解锁（${flora.cost} 金币）`, 1800)],
          };
        }
        if (!isCompatible('flora', flora.id, nextBiome)) {
          return {
            ok: false,
            reason: 'incompatible',
            events: [this.toast(`「${flora.name}」与当前地貌不兼容`, 1800)],
          };
        }
        nextFlora = flora.id;
      }
    }

    let nextFauna = tile.fauna;
    if (p.fauna !== undefined) {
      if (p.fauna === null) nextFauna = null;
      else {
        const fauna = getCatalogItem('fauna', p.fauna);
        if (!fauna) return { ok: false, reason: 'invalidFauna', events: [] };
        if (!s.catalog.fauna.includes(fauna.id)) {
          return {
            ok: false,
            reason: 'lockedFauna',
            cost: fauna.cost,
            events: [this.toast(`「${fauna.name}」尚未解锁（${fauna.cost} 金币）`, 1800)],
          };
        }
        if (!isCompatible('fauna', fauna.id, nextBiome)) {
          return {
            ok: false,
            reason: 'incompatible',
            events: [this.toast(`「${fauna.name}」与当前地貌不兼容`, 1800)],
          };
        }
        nextFauna = fauna.id;
      }
    }

    const events = [];
    const removed = [];
    if (nextBiome !== tile.biome) {
      if (nextFlora && !isCompatible('flora', nextFlora, nextBiome)) {
        removed.push(getCatalogItem('flora', nextFlora).name);
        nextFlora = null;
      }
      if (nextFauna && !isCompatible('fauna', nextFauna, nextBiome)) {
        removed.push(getCatalogItem('fauna', nextFauna).name);
        nextFauna = null;
      }
    }

    const changed =
      nextBiome !== tile.biome || nextFlora !== tile.flora || nextFauna !== tile.fauna;
    if (!changed) {
      return { ok: true, changed: false, removed: [], tile: { ...tile }, events: [] };
    }
    tile.biome = nextBiome;
    tile.flora = nextFlora;
    tile.fauna = nextFauna;
    if (removed.length) {
      const biome = getCatalogItem('biome', nextBiome);
      events.push(
        this.toast(
          `地貌切换为「${biome ? biome.name : nextBiome}」，不兼容的「${removed.join('、')}」已收回`,
          2200,
        ),
      );
    }
    this.save();
    return { ok: true, changed: true, removed, tile: { ...tile }, events };
  }

  unlockCatalog(type, id) {
    if (type === 'sky') return this.buySky(id);
    const list = type === 'biome' ? BIOMES : type === 'flora' ? FLORA : type === 'fauna' ? FAUNA : null;
    if (!list) return { ok: false, reason: 'invalidType', events: [] };
    const key = type === 'biome' ? 'biomes' : type;
    const item = list.find((entry) => entry.id === id);
    if (!item) return { ok: false, reason: 'invalid', events: [] };
    if (this.state.catalog[key].includes(id)) {
      return { ok: true, already: true, cost: 0, events: [] };
    }
    if (this.state.gold < item.cost) {
      return {
        ok: false,
        reason: 'noGold',
        cost: item.cost,
        events: [this.toast(`金币不足：解锁「${item.name}」需要 ${item.cost} 金币`, 2000)],
      };
    }
    this.state.gold -= item.cost;
    this.state.catalog[key].push(id);
    this.save();
    const label = type === 'biome' ? '地貌' : type === 'flora' ? '植物' : '动物';
    return {
      ok: true,
      cost: item.cost,
      events: [this.toast(`解锁${label}「${item.name}」，-${item.cost} 金币`, 1600)],
    };
  }

  // ---------- Sky ----------
  skyView() {
    const owned = this.state.sky.owned;
    const placed = this.state.sky.placed;
    const items = SKY_ITEMS.map((item) => ({
      ...item,
      owned: owned.includes(item.id),
      placed: placed.includes(item.id),
    }));
    return {
      items,
      ownedCount: owned.length,
      placedCount: placed.filter((id) => owned.includes(id)).length,
      total: SKY_ITEMS.length,
    };
  }

  buySky(id) {
    const item = SKY_ITEMS.find((entry) => entry.id === id);
    if (!item) return { ok: false, reason: 'invalid', events: [] };
    if (this.state.sky.owned.includes(id)) {
      return { ok: true, already: true, cost: 0, events: [] };
    }
    if (this.state.gold < item.cost) {
      return {
        ok: false,
        reason: 'noGold',
        cost: item.cost,
        events: [this.toast(`金币不足：解锁「${item.name}」需要 ${item.cost} 金币`, 2000)],
      };
    }
    this.state.gold -= item.cost;
    this.state.sky.owned.push(id);
    this.state.sky.placed.push(id);
    this.save();
    return {
      ok: true,
      cost: item.cost,
      events: [this.toast(`点亮星空装饰「${item.name}」，-${item.cost} 金币`, 1600)],
    };
  }

  toggleSky(id) {
    if (!SKY_ITEMS.some((item) => item.id === id)) {
      return { ok: false, reason: 'invalid', events: [] };
    }
    if (!this.state.sky.owned.includes(id)) {
      return { ok: false, reason: 'locked', events: [this.toast('尚未拥有这件星空装饰', 1600)] };
    }
    const placed = this.state.sky.placed;
    const idx = placed.indexOf(id);
    let nowPlaced;
    if (idx >= 0) {
      placed.splice(idx, 1);
      nowPlaced = false;
    } else {
      placed.push(id);
      nowPlaced = true;
    }
    this.save();
    return { ok: true, placed: nowPlaced, events: [] };
  }

  // ---------- World info ----------
  worldInfo(epochId) {
    const fallback = epochOfVolume(this.state.volume);
    const epoch = (epochId && epochById(epochId)) || fallback;
    const info = infoOfEpoch(epoch.id);
    const tl = this.timelineView(epoch.id);
    const prog = this.epochProgress(epoch.id);
    const sky = this.skyView();
    const other = EPOCHS.find((e) => e.id !== epoch.id) || epoch;
    const pct = prog.total ? Math.round((prog.visible / prog.total) * 100) : 0;
    const clearedText =
      prog.cleared > 0
        ? `你已驱散 ${prog.cleared} 格时间迷雾，点亮 ${prog.visible}/${prog.total} 格地表（${pct}%）。`
        : `中心 ${prog.visible} 格地表已经可见，其余 ${prog.total - prog.visible} 格仍被时间迷雾遮挡。`;
    const nextText = tl.current
      ? `下一节点：${tl.current.text}（+${tl.current.gold} 金币）`
      : '本纪元时间线已全部完成，可以前往世界树切换下一卷。';
    const worldStatus = `${info.worldBase}${clearedText}`;
    return {
      epochId: epoch.id,
      epochName: epoch.name,
      shortName: epoch.shortName,
      era: epoch.era,
      title: info.title,
      timeStatus: info.timeStatus,
      lead: info.lead,
      worldBase: info.worldBase,
      worldStatus,
      nextText,
      progress: {
        done: tl.done,
        total: tl.total,
        visible: prog.visible,
        tiles: prog.total,
        cleared: prog.cleared,
        pct,
        fogCost: prog.fogCost,
        milestones: prog.milestones,
      },
      sky: { owned: sky.ownedCount, total: sky.total, placed: sky.placedCount },
      facts: info.facts,
      sources: info.sources,
      images: imagesOfEpoch(epoch.id),
      other: {
        epochId: other.id,
        name: other.name,
        era: other.era,
        images: imagesOfEpoch(other.id),
      },
      allImages: allImages(),
    };
  }
}
