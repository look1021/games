import {
  COLS,
  ROWS,
  CONFIG,
  maxEnergyFor,
  productionFor,
  upgradeCostFor,
  warehouseExpandCost,
  maxMotherMultiplier,
  motherMultiplierOptions,
  clampMotherMultiplier,
} from './config.js';
import {
  ROWS_V1,
  V2_MOTHERS,
  itemName,
  itemIcon,
  maxLevelOf,
  findRecipe,
  recipesForKind,
  isMotherKind,
  motherName,
  motherIcon,
  motherMaxLevelOf,
  KIND_NAMES,
  RECIPES,
} from './data.js';
import {
  EPOCHS,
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
  warehouseExpandCost,
  maxMotherMultiplier,
  motherMultiplierOptions,
  clampMotherMultiplier,
  itemName,
  itemIcon,
  maxLevelOf,
  findRecipe,
  recipesForKind,
  isMotherKind,
  motherName,
  motherIcon,
  motherMaxLevelOf,
  KIND_NAMES,
  RECIPES,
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
    multiplier: 1,
    maxLevel: 0,
    wtUnlocked: false,
    cells: buildVolume(1),
    vol1Backup: null,
    vol2Backup: null,
    loops: null,
    warehouse: [],
    warehouseSlots: CONFIG.warehouse.initial,
    rage: 0,
    rageFills: 0,
    meteor: { date: dayKey(now), progress: 0, claimed: [] },
    world: createWorldState(),
    sky: createSkyState(),
    catalog: defaultCatalog(),
    codex: { unlocked: [] },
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
  if (cell.mother) {
    if (!MOTHER_KINDS.has(cell.kind)) return false;
    if (level < 1 || level > motherMaxLevelOf(cell.kind)) return false;
    return true;
  }
  if (level < 1 || level > maxLevelOf(cell.kind)) return false;
  return true;
}

function sanitizeCell(cell) {
  if (!cell) return null;
  if (cell.kind === 'frozen') return { kind: 'frozen', level: 1 };
  const mother = Boolean(cell.mother) && MOTHER_KINDS.has(cell.kind);
  const cap = mother ? motherMaxLevelOf(cell.kind) : maxLevelOf(cell.kind);
  const level = Math.max(1, Math.min(cap, Math.floor(Number(cell.level) || 1)));
  const out = { kind: cell.kind, level };
  if (mother) out.mother = true;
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

// 以北京时间（UTC+8）划分自然日
function dayKey(ms) {
  const n = Number(ms);
  const safe = Number.isFinite(n) ? n : Date.now();
  return new Date(safe + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function normalizeMeteor(parsed, nowMs) {
  const today = dayKey(nowMs);
  const src = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  if (!src || src.date !== today) {
    return { date: today, progress: 0, claimed: [] };
  }
  const allowed = new Set(CONFIG.meteor.milestones.map((ms) => ms.at));
  const claimed = Array.isArray(src.claimed)
    ? [...new Set(src.claimed.map((v) => intOr(v, 0)).filter((v) => allowed.has(v)))]
    : [];
  const progress = Math.max(0, Math.min(CONFIG.meteor.max, intOr(src.progress, 0)));
  return { date: today, progress, claimed };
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

function normalizeTask(rawTask, index) {
  if (!rawTask || typeof rawTask !== 'object' || Array.isArray(rawTask)) return null;
  const rawItems = Array.isArray(rawTask.items) ? rawTask.items : [];
  if (!rawItems.length) return null;
  const items = [];
  for (const it of rawItems) {
    if (!it || typeof it !== 'object') return null;
    if (!ITEM_KINDS.has(it.kind)) return null;
    const level = Math.floor(Number(it.level) || 0);
    if (level < 1 || level > maxLevelOf(it.kind)) return null;
    const count = Math.floor(Number(it.count) || 0);
    if (count < 1) return null;
    items.push({ kind: it.kind, level, count });
  }
  const gold = Math.max(0, intOr(rawTask.gold, 0));
  const text =
    typeof rawTask.text === 'string' && rawTask.text.trim()
      ? rawTask.text
      : `提交 ${items.map((it) => `${itemName(it.kind, it.level)}×${it.count}`).join(' + ')}`;
  const id = typeof rawTask.id === 'string' && rawTask.id ? rawTask.id : `task-${index + 1}`;
  return { id, text, gold, items };
}

function normalizeLoop(rawLoop) {
  if (!rawLoop || typeof rawLoop !== 'object' || Array.isArray(rawLoop)) return null;
  const round = Math.max(1, intOr(rawLoop.round, 1));
  if (!Array.isArray(rawLoop.tasks) || !rawLoop.tasks.length) return null;
  const tasks = rawLoop.tasks.map((task, i) => normalizeTask(task, i));
  if (tasks.some((task) => !task)) return null;
  return { round, tasks };
}

function normalizeLoops(parsed) {
  const src = parsed && parsed.loops && typeof parsed.loops === 'object' ? parsed.loops : null;
  return { 1: normalizeLoop(src && src[1]), 2: normalizeLoop(src && src[2]) };
}

function normalizeWarehouseSlots(parsed) {
  const { initial, step, max } = CONFIG.warehouse;
  const raw = intOr(parsed && parsed.warehouseSlots, initial);
  const clamped = Math.max(initial, Math.min(max, raw));
  const aligned = initial + Math.round((clamped - initial) / step) * step;
  return Math.min(max, aligned);
}

function normalizeWarehouse(parsed, capacity) {
  const out = [];
  let total = 0;
  const src = Array.isArray(parsed && parsed.warehouse) ? parsed.warehouse : [];
  for (const stack of src) {
    if (!stack || typeof stack !== 'object') continue;
    if (!ITEM_KINDS.has(stack.kind)) continue;
    const mother = Boolean(stack.mother) && MOTHER_KINDS.has(stack.kind);
    const cap = mother ? motherMaxLevelOf(stack.kind) : maxLevelOf(stack.kind);
    const level = Math.floor(Number(stack.level) || 0);
    if (level < 1 || level > cap) continue;
    let count = Math.floor(Number(stack.count) || 0);
    if (count < 1) continue;
    const room = capacity - total;
    if (room <= 0) break;
    count = Math.min(count, room);
    const item = { kind: stack.kind, level, count };
    if (mother) item.mother = true;
    out.push(item);
    total += count;
  }
  return out;
}

function normalizeCodex(parsed) {
  const out = new Set();
  const src =
    parsed && parsed.codex && Array.isArray(parsed.codex.unlocked) ? parsed.codex.unlocked : [];
  for (const key of src) {
    if (typeof key !== 'string') continue;
    const parts = key.split(':');
    if (parts[0] === 'mother' && parts.length === 3) {
      const [, kind, lvStr] = parts;
      const lv = Math.floor(Number(lvStr) || 0);
      if (!MOTHER_KINDS.has(kind) || lv < 1 || lv > motherMaxLevelOf(kind)) continue;
      out.add(`mother:${kind}:${lv}`);
      continue;
    }
    if (parts.length === 2) {
      const [kind, lvStr] = parts;
      const lv = Math.floor(Number(lvStr) || 0);
      if (!ITEM_KINDS.has(kind) || lv < 1 || lv > maxLevelOf(kind)) continue;
      out.add(`${kind}:${lv}`);
    }
  }
  return { unlocked: [...out] };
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

  const loops = normalizeLoops(parsed);
  let warehouseSlots = normalizeWarehouseSlots(parsed);
  const rawWarehouseUsed = Array.isArray(parsed.warehouse)
    ? parsed.warehouse.reduce((sum, stack) => sum + Math.max(0, intOr(stack && stack.count, 0)), 0)
    : 0;
  if (rawWarehouseUsed > warehouseSlots) {
    const { initial, step, max } = CONFIG.warehouse;
    const need =
      initial + Math.ceil((rawWarehouseUsed - initial) / step) * step;
    warehouseSlots = Math.min(max, Math.max(warehouseSlots, need));
  }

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
    // 退出再进入（重新加载）不保留 x8，最高恢复至 x4 / 当前卷上限
    multiplier: clampMotherMultiplier(parsed.multiplier, volume, energy, { restore: true }),
    maxLevel,
    wtUnlocked,
    cells,
    vol1Backup,
    vol2Backup,
    loops,
    warehouse: normalizeWarehouse(parsed, warehouseSlots),
    warehouseSlots,
    rage: Math.max(0, Math.min(CONFIG.rage.max, intOr(parsed.rage, 0))),
    rageFills: Math.max(0, intOr(parsed.rageFills, 0)),
    meteor: normalizeMeteor(parsed.meteor, nowMs),
    world: normalizeWorld(parsed),
    sky: normalizeSky(parsed),
    catalog: normalizeCatalog(parsed),
    codex: normalizeCodex(parsed),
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
    this.ensureLoops();
    this.selected = null;
    const hadCodex = Boolean(
      parsed && parsed.codex && Array.isArray(parsed.codex.unlocked) && parsed.codex.unlocked.length,
    );
    this.scanCodex();
    if (!hadCodex && this.state.maxLevel > 0) {
      const top = Math.min(this.state.maxLevel, maxLevelOf('dust'));
      for (let lv = 1; lv <= top; lv += 1) this.markSeen('dust', lv);
    }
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

  // ---------- 图鉴 ----------
  markSeen(kind, level, mother = false) {
    if (!ITEM_KINDS.has(kind)) return;
    const lv = Math.floor(Number(level) || 0);
    const isMother = Boolean(mother) && MOTHER_KINDS.has(kind);
    const cap = isMother ? motherMaxLevelOf(kind) : maxLevelOf(kind);
    if (lv < 1 || lv > cap) return;
    const key = isMother ? `mother:${kind}:${lv}` : `${kind}:${lv}`;
    if (!this.state.codex || !Array.isArray(this.state.codex.unlocked)) {
      this.state.codex = { unlocked: [] };
    }
    if (!this.state.codex.unlocked.includes(key)) this.state.codex.unlocked.push(key);
  }

  scanCodex() {
    const scan = (cells) => {
      if (!Array.isArray(cells)) return;
      for (const cell of cells) {
        if (!cell || cell.kind === 'frozen') continue;
        if (ITEM_KINDS.has(cell.kind)) this.markSeen(cell.kind, cell.level, Boolean(cell.mother));
      }
    };
    scan(this.state.cells);
    scan(this.state.vol1Backup);
    scan(this.state.vol2Backup);
    for (const stack of this.state.warehouse || []) {
      if (stack && ITEM_KINDS.has(stack.kind)) this.markSeen(stack.kind, stack.level, Boolean(stack.mother));
    }
  }

  codexView() {
    const unlocked = new Set(
      this.state.codex && Array.isArray(this.state.codex.unlocked) ? this.state.codex.unlocked : [],
    );
    const chains = ['dust', 'cell', 'nerve', 'vessel', 'worm', 'annelid'].map((kind) => {
      const levels = [];
      for (let lv = 1; lv <= maxLevelOf(kind); lv += 1) {
        levels.push({
          kind,
          level: lv,
          name: itemName(kind, lv),
          icon: itemIcon(kind, lv),
          unlocked: unlocked.has(`${kind}:${lv}`),
          mother: false,
        });
      }
      const mothers = [];
      for (let lv = 1; lv <= motherMaxLevelOf(kind); lv += 1) {
        mothers.push({
          kind,
          level: lv,
          name: motherName(kind, lv),
          icon: motherIcon(kind, lv),
          unlocked: unlocked.has(`mother:${kind}:${lv}`),
          mother: true,
        });
      }
      const total = levels.length + mothers.length;
      const got = [...mothers, ...levels].filter((x) => x.unlocked).length;
      return {
        kind,
        title: `${KIND_NAMES[kind]}链`,
        volume: kind === 'dust' ? 1 : 2,
        levels,
        mothers,
        got,
        total,
      };
    });
    const recipes = RECIPES.map((r) => ({
      a: r.a,
      b: r.b,
      out: r.out,
      level: 1,
      gain: r.gain,
      aName: KIND_NAMES[r.a],
      bName: KIND_NAMES[r.b],
      outName: KIND_NAMES[r.out],
    }));
    return {
      chains,
      recipes,
      got: chains.reduce((sum, c) => sum + c.got, 0),
      total: chains.reduce((sum, c) => sum + c.total, 0),
    };
  }

  // ---------- Task loop / warehouse ----------
  shuffle(list) {
    const arr = [...list];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const raw = Math.floor(this.random() * (i + 1));
      const j = Math.max(0, Math.min(i, raw));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  ensureLoops() {
    const loops = this.state.loops && typeof this.state.loops === 'object' ? this.state.loops : {};
    for (const volume of [1, 2]) {
      if (!loops[volume] || !Array.isArray(loops[volume].tasks) || !loops[volume].tasks.length) {
        loops[volume] = { round: 1, tasks: this.generateRoundTasks(volume, 1) };
      }
    }
    this.state.loops = loops;
  }

  ensureLoop(volume = this.state.volume) {
    const vol = volume === 2 ? 2 : 1;
    if (!this.state.loops || typeof this.state.loops !== 'object') this.state.loops = {};
    if (!this.state.loops[vol] || !Array.isArray(this.state.loops[vol].tasks) || !this.state.loops[vol].tasks.length) {
      this.state.loops[vol] = { round: 1, tasks: this.generateRoundTasks(vol, 1) };
    }
    return this.state.loops[vol];
  }

  taskTextFor(items, volume) {
    const list = Array.isArray(items) ? items : [items];
    if (list.length > 1) {
      const body = list
        .map((it) => `${itemName(it.kind, it.level)}（Lv.${it.level}）×${it.count}`)
        .join('、');
      const recipeItem = list.find((it) => it.kind === 'worm' || it.kind === 'annelid');
      let hint = '';
      if (recipeItem) {
        hint =
          recipeItem.kind === 'worm'
            ? ' · 线虫由同级细胞+神经合成'
            : ' · 环节动物由同级线虫+血管合成';
      }
      return `组合订单：${body}${hint}`;
    }
    const candidate = list[0];
    const name = itemName(candidate.kind, candidate.level);
    const lvTag = `（Lv.${candidate.level}）`;
    if (candidate.kind === 'worm') {
      return `提交 ${candidate.count} 条${name}${lvTag} · 同级细胞+神经合成`;
    }
    if (candidate.kind === 'annelid') {
      return `提交 ${candidate.count} 条${name}${lvTag} · 同级线虫+血管合成`;
    }
    return `提交 ${candidate.count} 个${name}${lvTag}`;
  }

  generateRoundTasks(volume, round = 1) {
    const size = CONFIG.loop.size;
    const r = Math.max(1, Math.floor(Number(round) || 1));
    const candidates = [];
    if (volume === 2) {
      const cap = Math.min(4, 2 + r);
      for (const kind of ['cell', 'nerve', 'vessel']) {
        for (let lv = 1; lv <= cap; lv += 1) candidates.push({ kind, level: lv, count: 1 });
      }
      for (let lv = 1; lv <= Math.min(2, cap); lv += 1) {
        candidates.push({ kind: 'worm', level: lv, count: 1 });
      }
      candidates.push({ kind: 'annelid', level: 1, count: 1 });
    } else {
      const cap = Math.min(maxLevelOf('dust'), 2 + r);
      for (let lv = 1; lv <= cap; lv += 1) {
        candidates.push({ kind: 'dust', level: lv, count: lv === 1 ? 2 : 1 });
      }
    }
    const pool = this.shuffle(candidates);
    const comboCount = Math.min(size, r <= 1 ? 2 : 3);
    const comboSlots = new Set(
      this.shuffle(Array.from({ length: size }, (_, i) => i)).slice(0, comboCount),
    );
    const tripleSlot = r >= 3 ? this.shuffle([...comboSlots])[0] : -1;
    const unitValue = (it) =>
      volume === 2 ? Math.round((3 + it.level * 2) * 1.5) : 3 + it.level * 2;
    const tasks = [];
    for (let i = 0; i < size; i += 1) {
      const c = pool[i % pool.length];
      const items = [{ kind: c.kind, level: c.level, count: c.count }];
      if (comboSlots.has(i)) {
        const want = i === tripleSlot ? 2 : 1;
        const extras = this.shuffle(
          candidates.filter((x) => !(x.kind === c.kind && x.level === c.level)),
        );
        for (const e of extras) {
          if (items.length >= 1 + want) break;
          if (items.some((it) => it.kind === e.kind && it.level === e.level)) continue;
          items.push({ kind: e.kind, level: e.level, count: 1 });
        }
      }
      let gold = 0;
      items.forEach((it, idx) => {
        gold += idx === 0 ? unitValue(it) : Math.round(unitValue(it) * 0.8);
      });
      if (items.length > 1) gold += 2;
      gold += r - 1;
      tasks.push({
        id: `r${r}-t${i + 1}`,
        items,
        gold,
        text: this.taskTextFor(items, volume),
      });
    }
    return tasks;
  }

  pickRewardTasks(tasks) {
    if (!Array.isArray(tasks) || !tasks.length) return [];
    const { rewardMin, rewardMax } = CONFIG.loop;
    const span = Math.max(0, rewardMax - rewardMin);
    const extra = Math.min(span, Math.floor(this.random() * (span + 1)));
    const count = Math.min(tasks.length, rewardMin + extra);
    const order = this.shuffle(tasks.map((_, i) => i)).slice(0, count);
    return order.map((i) => tasks[i]);
  }

  pickMotherKind() {
    if (this.state.volume === 2) {
      return this.shuffle(['cell', 'nerve', 'vessel'])[0];
    }
    return 'dust';
  }

  updateMaxLevel(level) {
    const lv = Math.max(1, Math.floor(Number(level) || 1));
    this.state.maxLevel = Math.max(this.state.maxLevel, lv);
  }

  grantItem(item) {
    if (!item || !ITEM_KINDS.has(item.kind)) return { where: 'none', gold: 0 };
    const mother = Boolean(item.mother) && MOTHER_KINDS.has(item.kind);
    const cap = mother ? motherMaxLevelOf(item.kind) : maxLevelOf(item.kind);
    const level = Math.max(1, Math.min(cap, Math.floor(Number(item.level) || 1)));
    const cell = { kind: item.kind, level };
    if (mother) cell.mother = true;
    this.markSeen(cell.kind, level, mother);
    const idx = this.state.cells.findIndex((c) => c === null);
    if (idx >= 0) {
      this.state.cells[idx] = cell;
      if (!mother) this.updateMaxLevel(level);
      return { where: 'board', index: idx };
    }
    if (this.addToWarehouse(cell)) return { where: 'warehouse' };
    const gold = 2 * level * (mother ? 4 : 1);
    this.state.gold += gold;
    return { where: 'gold', gold };
  }

  completeLoop(events) {
    const loop = this.ensureLoop();
    const finishedRound = loop.round;
    const nextRound = finishedRound + 1;
    const tasks = this.generateRoundTasks(this.state.volume, nextRound);
    const rewardTasks = this.pickRewardTasks(tasks);
    const rewards = [];
    const stats = { board: 0, warehouse: 0, gold: 0 };
    const grant = (item) => {
      const placed = this.grantItem(item);
      if (placed.where === 'board') stats.board += 1;
      else if (placed.where === 'warehouse') stats.warehouse += 1;
      else if (placed.where === 'gold') stats.gold += placed.gold;
      return placed;
    };
    for (const task of rewardTasks) {
      for (const it of task.items) {
        for (let k = 0; k < it.count; k += 1) {
          grant({ kind: it.kind, level: it.level });
        }
        rewards.push({ kind: it.kind, level: it.level, count: it.count, mother: false });
      }
    }
    const motherKind = this.pickMotherKind();
    if (motherKind) {
      grant({ kind: motherKind, level: 1, mother: true });
      rewards.push({ kind: motherKind, level: 1, count: 1, mother: true });
    }
    const rewardNames = rewards.map((it) =>
      it.mother ? motherName(it.kind, it.level) : `${itemName(it.kind, it.level)}×${it.count}`,
    );
    loop.round = nextRound;
    loop.tasks = tasks;
    let msg = `第 ${finishedRound} 轮 12 任务闭环达成！奖励下一组任务：${rewardNames.join('、')}`;
    if (stats.warehouse > 0) msg += `（棋盘已满，${stats.warehouse} 件存入小仓库）`;
    if (stats.gold > 0) msg += `（小仓库已满，折算 +${stats.gold} 金币）`;
    events.push({ type: 'loop', round: nextRound, finishedRound, rewards, stats });
    events.push(this.toast(msg, 2800));
    return { round: nextRound, rewards, stats, tasks: tasks.length };
  }

  warehouseCount() {
    return this.state.warehouse.reduce((sum, stack) => sum + (Number(stack.count) || 0), 0);
  }

  warehouseCapacity() {
    return Math.min(CONFIG.warehouse.max, Math.max(CONFIG.warehouse.initial, this.state.warehouseSlots || CONFIG.warehouse.initial));
  }

  expandWarehouse() {
    const slots = this.warehouseCapacity();
    if (slots >= CONFIG.warehouse.max) {
      return { ok: false, reason: 'maxed', events: [this.toast('小仓库已达最大容量', 1600)] };
    }
    const cost = warehouseExpandCost(slots);
    if (this.state.gems < cost) {
      return {
        ok: false,
        reason: 'noGems',
        cost,
        events: [this.toast(`宝石不足：扩建小仓库需要 ${cost} 宝石`, 1800)],
      };
    }
    this.state.gems -= cost;
    this.state.warehouseSlots = Math.min(CONFIG.warehouse.max, slots + CONFIG.warehouse.step);
    this.save();
    return {
      ok: true,
      capacity: this.state.warehouseSlots,
      cost,
      events: [this.toast(`小仓库扩建成功：容量提升至 ${this.state.warehouseSlots} 格`, 1800)],
    };
  }

  addToWarehouse(item) {
    if (this.warehouseCount() >= this.warehouseCapacity()) return false;
    const mother = Boolean(item.mother);
    const hit = this.state.warehouse.find(
      (s) => s.kind === item.kind && s.level === item.level && Boolean(s.mother) === mother,
    );
    if (hit) hit.count += 1;
    else {
      const stack = { kind: item.kind, level: item.level, count: 1 };
      if (mother) stack.mother = true;
      this.state.warehouse.push(stack);
    }
    return true;
  }

  // 棋盘部件拖入小仓库（棋盘满时也可腾出空格）
  moveToWarehouse(r, c) {
    if (!isValidCell(r, c)) return { ok: false, reason: 'invalid', events: [] };
    const idx = cellIndex(r, c);
    const cell = this.state.cells[idx];
    if (!cell) {
      return { ok: false, reason: 'empty', events: [this.toast('这格没有可移动的部件', 1500)] };
    }
    if (cell.kind === 'frozen') {
      return { ok: false, reason: 'frozen', events: [this.toast('冰冻格无法移动到小仓库', 1600)] };
    }
    if (this.warehouseCount() >= this.warehouseCapacity()) {
      return {
        ok: false,
        reason: 'warehouseFull',
        events: [this.toast('小仓库已满，先取出物品或扩建仓库', 1800)],
      };
    }
    if (!this.addToWarehouse(cell)) {
      return { ok: false, reason: 'warehouseFull', events: [] };
    }
    this.state.cells[idx] = null;
    if (this.selected && this.selected.r === r && this.selected.c === c) this.selected = null;
    if (!cell.mother) this.updateMaxLevel(cell.level);
    this.save();
    const name = cell.mother ? motherName(cell.kind, cell.level) : itemName(cell.kind, cell.level);
    return {
      ok: true,
      item: cell,
      from: { r, c },
      events: [this.toast(`已将「${name}」移入小仓库`, 1500)],
    };
  }

  warehouseView() {
    const items = this.state.warehouse.map((stack, index) => ({
      index,
      kind: stack.kind,
      level: stack.level,
      count: stack.count,
      mother: Boolean(stack.mother),
      name: stack.mother ? motherName(stack.kind, stack.level) : itemName(stack.kind, stack.level),
      icon: stack.mother ? motherIcon(stack.kind, stack.level) : itemIcon(stack.kind, stack.level),
    }));
    const capacity = this.warehouseCapacity();
    const canExpand = capacity < CONFIG.warehouse.max;
    return {
      capacity,
      used: this.warehouseCount(),
      max: CONFIG.warehouse.max,
      canExpand,
      nextCapacity: canExpand ? Math.min(CONFIG.warehouse.max, capacity + CONFIG.warehouse.step) : null,
      expandCost: canExpand ? warehouseExpandCost(capacity) : null,
      gems: this.state.gems,
      items,
    };
  }

  takeFromWarehouse(index) {
    const stack = this.state.warehouse[Number(index)];
    if (!stack) return { ok: false, reason: 'invalid', events: [] };
    const idx = this.state.cells.findIndex((c) => c === null);
    if (idx < 0) {
      return {
        ok: false,
        reason: 'boardFull',
        events: [this.toast('棋盘已满，先合成或提交任务腾出空格', 1800)],
      };
    }
    const cell = { kind: stack.kind, level: stack.level };
    if (stack.mother) cell.mother = true;
    this.state.cells[idx] = cell;
    stack.count -= 1;
    if (stack.count <= 0) this.state.warehouse.splice(Number(index), 1);
    if (!cell.mother) this.updateMaxLevel(cell.level);
    this.save();
    const name = cell.mother ? motherName(cell.kind, cell.level) : itemName(cell.kind, cell.level);
    return {
      ok: true,
      item: cell,
      target: { r: Math.floor(idx / COLS), c: idx % COLS },
      events: [this.toast(`已从小仓库取出「${name}」`, 1500)],
    };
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
      combo: items.length > 1,
      ready,
      done: false,
      canSubmit: ready,
    };
  }

  submitTask(nodeId) {
    const loop = this.ensureLoop();
    const taskIndex = loop.tasks.findIndex((n) => n.id === nodeId);
    if (taskIndex < 0) {
      return {
        ok: false,
        reason: 'unknown',
        events: [this.toast('该任务已提交或不在本轮任务中', 1800)],
      };
    }
    const node = loop.tasks[taskIndex];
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

    // 任务完成后不再保留记录：直接从本轮任务列表中移除
    loop.tasks.splice(taskIndex, 1);
    this.state.gold += node.gold;
    const events = [
      { type: 'task', id: node.id, gold: node.gold, text: node.text },
      this.toast(`任务完成「${node.text}」，+${node.gold} 金币`, 1800),
    ];
    let loopResult = null;
    if (loop.tasks.length === 0) {
      loopResult = this.completeLoop(events);
    }
    this.save();
    return {
      ok: true,
      id: node.id,
      gold: node.gold,
      consumed,
      loop: loopResult,
      events,
    };
  }

  // ---------- 任务提示（V3.6）：查看当前棋盘能否满足选中任务，并给出下一步提示 ----------
  hintMotherCells(kind) {
    const out = [];
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const cell = this.state.cells[cellIndex(r, c)];
        if (cell && cell.mother && cell.kind === kind) {
          out.push({ r, c, kind: cell.kind, level: cell.level, mother: true });
        }
      }
    }
    return out;
  }

  hintNextAction(kind, level, virtual, depth = 0) {
    if (depth > 12) return { action: 'none', reason: 'tooDeep', kind, level };
    const motherKind = isMotherKind(kind);
    const produced = motherKind ? this.producedLevelFor(kind) : 0;

    // 母体当前倍数正好产出目标等级：直接提示点击母体
    if (motherKind && produced === level) {
      const cells = this.hintMotherCells(kind);
      if (!cells.length) return { action: 'none', reason: 'noMother', kind, level };
      return { action: 'produce', kind, level, cells, cost: this.currentMultiplier() };
    }

    // 母体当前倍数高于目标等级：提示先把倍数切回可用等级
    if (motherKind && produced > level) {
      const opts = this.availableMultipliers();
      let target = opts.includes(level) ? level : null;
      if (target === null) {
        const lower = opts.filter((o) => o < level).sort((a, b) => b - a);
        if (lower.length) target = lower[0];
      }
      if (target !== null) {
        const cells = this.hintMotherCells(kind);
        if (!cells.length) return { action: 'none', reason: 'noMother', kind, level };
        return {
          action: 'multiplier',
          kind,
          level,
          targetMultiplier: target,
          currentMultiplier: produced,
          cells,
        };
      }
    }

    // 配方合成（线虫 = 单细胞 + 神经末梢；环节动物 = 线虫 + 血管）
    const rec = RECIPES.find((r) => r.out === kind);
    if (rec) {
      const aList = virtual.get(`${rec.a}:${level}`) || [];
      const bList = virtual.get(`${rec.b}:${level}`) || [];
      if (aList.length && bList.length) {
        return {
          action: 'merge',
          via: 'recipe',
          out: { kind, level },
          parts: [
            { kind: rec.a, level },
            { kind: rec.b, level },
          ],
          cells: [aList[0], bList[0]],
        };
      }
      const missKind = !aList.length ? rec.a : rec.b;
      return this.hintNextAction(missKind, level, virtual, depth + 1);
    }

    if (level > 1) {
      const lowerList = virtual.get(`${kind}:${level - 1}`) || [];
      if (lowerList.length >= 2) {
        return {
          action: 'merge',
          via: 'same',
          out: { kind, level },
          parts: [{ kind, level: level - 1 }],
          cells: [lowerList[0], lowerList[1]],
        };
      }
      return this.hintNextAction(kind, level - 1, virtual, depth + 1);
    }

    return { action: 'none', reason: 'impossible', kind, level };
  }

  taskHint(nodeId) {
    const loop = this.ensureLoop();
    const node = loop.tasks.find((n) => n.id === nodeId);
    if (!node) return { ok: false, reason: 'unknown' };

    const virtual = new Map();
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const cell = this.state.cells[cellIndex(r, c)];
        if (!cell || cell.mother || cell.kind === 'frozen') continue;
        const key = `${cell.kind}:${cell.level}`;
        const list = virtual.get(key) || [];
        list.push({ r, c, kind: cell.kind, level: cell.level });
        virtual.set(key, list);
      }
    }

    const items = node.items || [];
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      const key = `${it.kind}:${it.level}`;
      const list = virtual.get(key) || [];
      const take = Math.min(list.length, it.count);
      if (take > 0) virtual.set(key, list.slice(take));
      const remaining = it.count - take;
      if (remaining > 0) {
        const action = this.hintNextAction(it.kind, it.level, virtual, 0);
        return {
          ok: true,
          satisfied: false,
          taskId: node.id,
          itemIndex: i,
          item: { kind: it.kind, level: it.level, count: it.count, have: take },
          remaining,
          action,
        };
      }
    }
    return { ok: true, satisfied: true, taskId: node.id, action: { action: 'done' } };
  }

  dropGold(level, kind) {
    if (kind !== 'dust') return 0;
    const drop = CONFIG.drops[level];
    if (!drop) return 0;
    if (drop.chance < 1 && this.random() >= drop.chance) return 0;
    this.state.gold += drop.amount;
    return drop.amount;
  }

  // ---------- 母体产出倍数（倍数 = 产出子件的等级） ----------
  multiplierMax() {
    return maxMotherMultiplier(this.state.volume, this.state.energy);
  }

  availableMultipliers() {
    return motherMultiplierOptions(this.state.volume, this.state.energy);
  }

  currentMultiplier() {
    const m = clampMotherMultiplier(this.state.multiplier, this.state.volume, this.state.energy);
    if (this.state.multiplier !== m) this.state.multiplier = m;
    return m;
  }

  cycleMultiplier() {
    const options = this.availableMultipliers();
    const cur = this.currentMultiplier();
    const idx = options.indexOf(cur);
    const next = options[(idx + 1) % options.length];
    this.state.multiplier = next;
    this.save();
    return {
      ok: true,
      multiplier: next,
      prev: cur,
      options,
      events: [
        this.toast(
          `母体产出倍数 x${next}：每次消耗 ${next} 点能量，产出 Lv.${next} 子件（不超过该链最高级）`,
          2000,
        ),
      ],
    };
  }

  // 倍数决定产出的子件等级（不超过该链最高级）；每次点击只产出 1 个子件
  producedLevelFor(kind) {
    const mult = this.currentMultiplier();
    return Math.max(1, Math.min(maxLevelOf(kind), mult));
  }

  // ---------- 暴击怒气 ----------
  rageTierIndex(fills = this.state.rageFills) {
    const cycle = CONFIG.rage.cycle;
    const pos = ((Math.max(0, intOr(fills, 0)) % cycle) + 1);
    const tiers = CONFIG.rage.tiers;
    for (let i = 0; i < tiers.length; i += 1) {
      if (pos >= tiers[i].from && pos <= tiers[i].to) return i;
    }
    return 0;
  }

  rageView() {
    const max = CONFIG.rage.max;
    const rage = Math.max(0, Math.min(max, intOr(this.state.rage, 0)));
    const fills = Math.max(0, intOr(this.state.rageFills, 0));
    const cycle = CONFIG.rage.cycle;
    const pos = (fills % cycle) + 1;
    const tierIdx = this.rageTierIndex(fills);
    const tier = CONFIG.rage.tiers[tierIdx];
    return {
      rage,
      max,
      percent: rage / max,
      full: rage >= max,
      fills,
      cycle,
      pos,
      tier: tierIdx,
      name: tier.name,
      levels: tier.levels,
      weights: tier.weights,
      minLevel: tier.levels[0],
      maxLevel: tier.levels[tier.levels.length - 1],
    };
  }

  rollRageLevel() {
    const tierIdx = this.rageTierIndex();
    const tier = CONFIG.rage.tiers[tierIdx];
    const total = tier.weights.reduce((sum, w) => sum + w, 0);
    let roll = this.random() * total;
    let level = tier.levels[tier.levels.length - 1];
    for (let i = 0; i < tier.levels.length; i += 1) {
      if (roll < tier.weights[i]) {
        level = tier.levels[i];
        break;
      }
      roll -= tier.weights[i];
    }
    return { tierIdx, tier, level };
  }

  // ---------- 流星 / 外太空资源 ----------
  syncMeteorDay() {
    const today = dayKey(this.now());
    if (!this.state.meteor || this.state.meteor.date !== today) {
      this.state.meteor = { date: today, progress: 0, claimed: [] };
    }
    const m = this.state.meteor;
    if (!Array.isArray(m.claimed)) m.claimed = [];
    m.progress = Math.max(0, Math.min(CONFIG.meteor.max, intOr(m.progress, 0)));
    return m;
  }

  meteorCandidates(remaining) {
    const priorityMap = new Map();
    const loop = this.ensureLoop();
    const minLv = CONFIG.meteor.minLevel;
    for (const task of (loop && loop.tasks) || []) {
      for (const it of (task && task.items) || []) {
        if (!it || !ITEM_KINDS.has(it.kind)) continue;
        const cap = maxLevelOf(it.kind);
        if (cap < minLv) continue;
        const lv = Math.max(minLv, Math.min(cap, intOr(it.level, minLv)));
        if (lv > remaining) continue;
        priorityMap.set(`${it.kind}:${lv}`, { kind: it.kind, level: lv });
      }
    }
    const generic = [];
    for (const kind of ITEM_KINDS) {
      const cap = maxLevelOf(kind);
      for (let lv = minLv; lv <= cap && lv <= remaining; lv += 1) {
        generic.push({ kind, level: lv });
      }
    }
    return { priority: [...priorityMap.values()], generic };
  }

  generateMeteorParts(budget) {
    const minLv = CONFIG.meteor.minLevel;
    const total = Math.max(minLv, Math.floor(Number(budget) || 0));
    const out = [];
    let remaining = total;
    let guard = 0;
    while (remaining >= minLv && guard < 400) {
      guard += 1;
      const { priority, generic } = this.meteorCandidates(remaining);
      if (!priority.length && !generic.length) break;
      let pool = generic;
      if (priority.length && (!generic.length || this.random() < CONFIG.meteor.priorityChance)) {
        pool = priority;
      }
      const idx = Math.min(pool.length - 1, Math.floor(this.random() * pool.length));
      const pick = pool[Math.max(0, idx)];
      out.push({ kind: pick.kind, level: pick.level });
      remaining -= pick.level;
    }
    return out;
  }

  sendMeteor(milestone, events = []) {
    const { min, max, at } = milestone;
    const budget = min + Math.floor(this.random() * (max - min + 1));
    const parts = this.generateMeteorParts(budget);
    const grouped = new Map();
    const stats = { board: 0, warehouse: 0, gold: 0, total: 0, budget };
    for (const part of parts) {
      const placed = this.grantItem(part);
      if (placed.where === 'board') stats.board += 1;
      else if (placed.where === 'warehouse') stats.warehouse += 1;
      else if (placed.where === 'gold') stats.gold += placed.gold;
      stats.total += 1;
      const key = `${part.kind}:${part.level}`;
      const hit = grouped.get(key);
      if (hit) hit.count += 1;
      else {
        grouped.set(key, {
          kind: part.kind,
          level: part.level,
          count: 1,
          name: itemName(part.kind, part.level),
          icon: itemIcon(part.kind, part.level),
        });
      }
    }
    const items = [...grouped.values()];
    const shown = items.slice(0, 6).map((it) => `${it.icon}${it.name} Lv.${it.level}×${it.count}`).join('、');
    const more = items.length > 6 ? ` 等共${stats.total}件` : '';
    const note = stats.gold > 0 ? `（满仓部分折算 +${stats.gold} 金币）` : '';
    if (shown) {
      events.push(this.toast(`☄️ 流星降临（外太空资源 ${at}）：带来 ${shown}${more}${note}`, 3200));
    } else {
      events.push(this.toast(`☄️ 流星降临（外太空资源 ${at}）`, 2200));
    }
    return { threshold: at, budget, parts, items, stats, events };
  }

  addDailyEnergy(amount, events = []) {
    const delta = Math.max(0, Math.floor(Number(amount) || 0));
    const m = this.syncMeteorDay();
    const prev = m.progress;
    const next = Math.min(CONFIG.meteor.max, prev + delta);
    const triggered = [];
    if (next === prev) return { progress: prev, gained: 0, triggered };
    m.progress = next;
    for (const ms of CONFIG.meteor.milestones) {
      if (!m.claimed.includes(ms.at) && prev < ms.at && next >= ms.at) {
        m.claimed.push(ms.at);
        triggered.push(this.sendMeteor(ms, events));
      }
    }
    return { progress: next, gained: next - prev, triggered };
  }

  meteorView() {
    const m = this.syncMeteorDay();
    const max = CONFIG.meteor.max;
    const progress = Math.max(0, Math.min(max, intOr(m.progress, 0)));
    const milestones = CONFIG.meteor.milestones.map((ms) => ({
      at: ms.at,
      min: ms.min,
      max: ms.max,
      percent: ms.at / max,
      claimed: m.claimed.includes(ms.at),
      reached: progress >= ms.at,
    }));
    const next = milestones.find((x) => !x.claimed) || null;
    return {
      date: m.date,
      progress,
      max,
      percent: progress / max,
      milestones,
      next,
      full: progress >= max,
      allClaimed: milestones.every((x) => x.claimed),
    };
  }

  tapMother(r, c) {
    if (!isValidCell(r, c)) return { ok: false, reason: 'invalid', events: [] };
    const cell = this.state.cells[cellIndex(r, c)];
    if (!cell || !cell.mother) return { ok: false, reason: 'notMother', events: [] };

    const mult = this.currentMultiplier();
    if (this.state.energy < mult) {
      const events = [
        this.toast(
          this.state.energy <= 0
            ? '能量不足，用宝石补充能量吧'
            : `能量不足：当前 x${mult} 需要 ${mult} 点能量，可切换倍数或补充能量`,
        ),
      ];
      if (this.state.energy <= 0) events.push({ type: 'modal', modal: 'modalEnergy' });
      return { ok: false, reason: 'noEnergy', cost: mult, events };
    }

    // 倍数 = 产出子件的等级，每次点击只产出 1 个子件
    const chainMax = maxLevelOf(cell.kind);
    const baseLevel = Math.max(1, Math.min(chainMax, mult));
    let outLevel = baseLevel;

    const hasEmpty = this.state.cells.some((item) => item === null);
    if (!hasEmpty && this.warehouseCount() >= this.warehouseCapacity()) {
      return {
        ok: false,
        reason: 'boardFull',
        events: [{ type: 'toast', text: '棋盘与小仓库都满了，先合成或提交任务腾出空间', ms: 2000 }],
      };
    }

    const events = [];
    if (baseLevel < mult) {
      events.push(
        this.toast(`「${itemName(cell.kind, 1)}」链最高 Lv.${chainMax}，本次按 Lv.${baseLevel} 产出`, 2000),
      );
    }

    // 怒气满 100：本次产出触发暴击；否则按产出等级累加怒气
    let crit = false;
    let critRolled = null;
    let critTierIdx = null;
    let critCapped = false;
    if (this.state.rage >= CONFIG.rage.max) {
      const roll = this.rollRageLevel();
      crit = true;
      critRolled = roll.level;
      critTierIdx = roll.tierIdx;
      const capped = Math.min(chainMax, roll.level);
      critCapped = roll.level > chainMax;
      outLevel = Math.max(outLevel, capped);
      this.state.rage = 0;
      this.state.rageFills += 1;
      const capNote = critCapped
        ? `（原始 Lv.${critRolled} 超出链最高 Lv.${chainMax}，按 Lv.${outLevel} 产出）`
        : '';
      events.push(
        this.toast(`✦ 暴击！${roll.tier.name}：产出「${itemName(cell.kind, outLevel)}」Lv.${outLevel}${capNote}`, 2400),
      );
    } else {
      this.state.rage = Math.min(CONFIG.rage.max, this.state.rage + outLevel);
    }

    this.state.energy -= mult;
    const placements = [];
    const outputs = [{ kind: cell.kind, level: outLevel }];
    for (const out of outputs) {
      const placed = this.grantItem(out);
      placements.push({ ...out, ...placed });
      if (placed.where === 'gold') {
        events.push(this.toast(`小仓库已满，「${itemName(out.kind, out.level)}」折算 +${placed.gold} 金币`, 1800));
      }
    }
    // 当日消耗的能量累积为外太空资源进度，达到 500/750/1000 降临一次流星
    const meteor = this.addDailyEnergy(mult, events);
    // 能量消耗后若不满足 x8 条件（能量 <=150），自动回落到当前可用最高倍数
    const afterMult = this.currentMultiplier();
    if (afterMult !== mult) {
      events.push(this.toast(`能量已不高于 150，母体倍数回落为 x${afterMult}`, 2000));
    }
    const primary = placements[0];
    this.save();
    return {
      ok: true,
      target:
        primary.where === 'board'
          ? { r: Math.floor(primary.index / COLS), c: primary.index % COLS }
          : null,
      item: { kind: primary.kind, level: primary.level },
      cost: mult,
      multiplier: mult,
      outputs: placements,
      crit,
      critRolled,
      critTier: critTierIdx,
      critCapped,
      rage: this.state.rage,
      rageFills: this.state.rageFills,
      meteor,
      events,
    };
  }

  // 母体交互：首次点击选中，之后每次点击都产出；选中保持，切换点其它部件时丢失选中；选中后点同级同类母体合并升级
  clickMother(r, c, cell) {
    const idx = cellIndex(r, c);
    if (this.selected && this.selected.r === r && this.selected.c === c) {
      return this.tapMother(r, c);
    }
    if (this.selected) {
      const sIdx = cellIndex(this.selected.r, this.selected.c);
      const sCell = this.state.cells[sIdx];
      const isOther = this.selected.r !== r || this.selected.c !== c;
      if (isOther && sCell && sCell.mother && sCell.kind === cell.kind && sCell.level === cell.level) {
        const maxM = motherMaxLevelOf(cell.kind);
        if (cell.level >= maxM) {
          this.selected = null;
          return {
            ok: false,
            reason: 'maxLevel',
            events: [this.toast('母体已是最高等级', 1500)],
          };
        }
        const newLevel = Math.min(maxM, cell.level + 1);
        this.state.cells[sIdx] = null;
        this.state.cells[idx] = { kind: cell.kind, level: newLevel, mother: true };
        this.markSeen(cell.kind, newLevel, true);
        this.selected = null;
        this.save();
        return {
          ok: true,
          kind: 'motherMerge',
          target: { r, c },
          level: newLevel,
          events: [this.toast(`母体升级：${motherName(cell.kind, newLevel)}（Lv.${newLevel}）`, 2000)],
        };
      }
    }
    this.selected = { r, c };
    return {
      ok: true,
      kind: 'selectMother',
      selected: { r, c },
      events: [],
    };
  }

  clickCell(r, c, opts = {}) {
    if (!isValidCell(r, c)) return { ok: false, reason: 'invalid', events: [] };
    const idx = cellIndex(r, c);
    const cell = this.state.cells[idx];
    if (!cell) {
      return { ok: false, reason: 'empty', events: [] };
    }
    if (cell.mother) return this.clickMother(r, c, cell, opts);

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
      this.markSeen('dust', 2);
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
        this.markSeen(cell.kind, newLevel);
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
      sCell.level === cell.level ? findRecipe(sCell.kind, cell.kind, sCell.level) : null;
    if (recipe) {
      this.state.cells[sIdx] = null;
      this.state.cells[idx] = { kind: recipe.out, level: recipe.level };
      this.selected = null;
      this.updateMaxLevel(recipe.level);
      this.markSeen(recipe.out, recipe.level);
      this.state.gold += recipe.gain;
      const events = [
        this.toast(
          `同级合成「${itemName(recipe.out, recipe.level)}（Lv.${recipe.level}）」，获得 ${recipe.gain} 金币`,
          1800,
        ),
      ];
      this.save();
      return {
        ok: true,
        kind: 'recipe',
        target: { r, c },
        out: recipe.out,
        level: recipe.level,
        gained: recipe.gain,
        events,
      };
    }

    return {
      ok: false,
      reason: 'noRecipe',
      events: [
        this.toast(
          `「${itemName(sCell.kind, sCell.level)}」与「${itemName(cell.kind, cell.level)}」无法合成\n同级配方：线虫 = 细胞 + 神经；环节动物 = 线虫 + 血管`,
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
    this.state.multiplier = clampMotherMultiplier(
      this.state.multiplier,
      this.state.volume,
      this.state.energy,
    );
    this.save();
    return {
      ok: true,
      kind: 'switch',
      volume,
      multiplier: this.state.multiplier,
      events: [],
    };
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
    const loop = this.ensureLoop(epoch.volume);
    const nodes = loop.tasks.map((node) => this.taskNodeView(node));
    const total = CONFIG.loop.size;
    const done = Math.max(0, total - nodes.length);
    const current = nodes[0] || null;
    return {
      epochId: epoch.id,
      name: epoch.name,
      shortName: epoch.shortName,
      era: epoch.era,
      volume: epoch.volume,
      round: loop.round,
      nodes,
      current,
      done,
      total,
      completedAll: false,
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
      ? `第 ${tl.round} 轮 · 下一任务：${tl.current.text}（+${tl.current.gold} 金币）`
      : '本轮 12 个任务已完成，新的闭环任务已生成。';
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
