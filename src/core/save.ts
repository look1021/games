import type { BoardState, CardProgress, Cell, EngineConfig, GameState, TaskProgress, VolumeProgress } from './types';
import { TREE_STAGES } from './worldTree';
import { maxEnergy, settleEnergy } from './economy';

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function strList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

/** 全新存档（未含棋盘，由 Core 首次进入时构建）。 */
export function createInitialState(cfg: EngineConfig, firstVolumeId: string, now: number): GameState {
  return {
    version: cfg.saveVersion,
    gold: cfg.initialGold,
    gems: cfg.initialGems,
    energy: Math.min(cfg.initialEnergy, maxEnergy(cfg.initialLevel, cfg)),
    energyUpdatedAt: now,
    level: cfg.initialLevel,
    currentVolumeId: firstVolumeId,
    unlockedVolumes: [firstVolumeId],
    boards: {},
    tutorial: { step: 0 },
    openingSeen: false,
    cardsUnlocked: false,
    tasks: {},
    cards: {},
    volumeProgress: {},
    worldTreeStage: 0,
    volumeCompleted: {},
  };
}

export function serializeState(state: GameState): string {
  return JSON.stringify(state);
}

function sanitizeBoard(raw: unknown, cols: number, rows: number): BoardState | null {
  if (!isObj(raw) || !Array.isArray(raw.cells)) return null;
  if (raw.cells.length !== cols * rows) return null;
  const cells: Cell[] = [];
  for (const c of raw.cells) {
    if (isObj(c) && c.kind === 'item' && typeof c.itemId === 'string') {
      cells.push({ kind: 'item', itemId: c.itemId });
    } else if (isObj(c) && c.kind === 'frozenItem' && typeof c.itemId === 'string') {
      cells.push({ kind: 'frozenItem', itemId: c.itemId });
    } else if (isObj(c) && c.kind === 'mother' && typeof c.itemId === 'string') {
      cells.push({ kind: 'mother', itemId: c.itemId, frozen: !!c.frozen });
    } else {
      cells.push({ kind: 'empty' });
    }
  }
  return { cols, rows, cells };
}

/**
 * 存档迁移与清洗：
 * - 缺失字段以默认值补齐（兼容 version 0 旧存档，如仅有 gold/energy/level/board）；
 * - 非法字段丢弃并回退默认值；
 * - 版本高于当前程序的存档拒绝加载。
 */
export function migrateState(raw: unknown, cfg: EngineConfig, firstVolumeId: string, now: number): GameState | null {
  if (!isObj(raw)) return null;
  const rawVersion = num(raw.version, 0);
  if (rawVersion > cfg.saveVersion) return null;

  const defaults = createInitialState(cfg, firstVolumeId, now);
  const level = clamp(Math.floor(num(raw.level, defaults.level)), 1, cfg.maxLevel);
  const maxE = maxEnergy(level, cfg);

  const state: GameState = {
    ...defaults,
    version: cfg.saveVersion,
    gold: Math.max(0, Math.floor(num(raw.gold, defaults.gold))),
    gems: Math.max(0, Math.floor(num(raw.gems, defaults.gems))),
    energy: clamp(num(raw.energy, defaults.energy), 0, maxE),
    energyUpdatedAt: num(raw.energyUpdatedAt, now),
    level,
    currentVolumeId: typeof raw.currentVolumeId === 'string' ? raw.currentVolumeId : firstVolumeId,
    unlockedVolumes: strList(raw.unlockedVolumes),
    openingSeen: !!raw.openingSeen,
    cardsUnlocked: !!raw.cardsUnlocked,
    worldTreeStage: clamp(Math.floor(num(raw.worldTreeStage, 0)), 0, TREE_STAGES.length - 1),
  };

  // 引导步骤（兼容旧的平铺字段 tutorialStep）
  const legacyStep = isObj(raw.tutorial) ? raw.tutorial.step : raw.tutorialStep;
  state.tutorial = { step: clamp(Math.floor(num(legacyStep, 0)), 0, 5) };

  // 卷解锁列表
  if (state.unlockedVolumes.length === 0) state.unlockedVolumes.push(firstVolumeId);
  if (!state.unlockedVolumes.includes(firstVolumeId)) state.unlockedVolumes.unshift(firstVolumeId);
  if (!state.unlockedVolumes.includes(state.currentVolumeId)) state.unlockedVolumes.push(state.currentVolumeId);

  // 棋盘
  if (isObj(raw.boards)) {
    for (const [volId, b] of Object.entries(raw.boards)) {
      const board = sanitizeBoard(b, cfg.boardCols, cfg.boardRows);
      if (board) state.boards[volId] = board;
    }
  }
  if (isObj(raw.board)) {
    const legacyBoard = sanitizeBoard(raw.board, cfg.boardCols, cfg.boardRows);
    if (legacyBoard && !state.boards[state.currentVolumeId]) state.boards[state.currentVolumeId] = legacyBoard;
  }

  // 任务进度
  if (isObj(raw.tasks)) {
    for (const [id, t] of Object.entries(raw.tasks)) {
      if (isObj(t) && t.completed) {
        const progress: TaskProgress = { completed: true };
        state.tasks[id] = progress;
      }
    }
  }

  // 卡片进度
  if (isObj(raw.cards)) {
    for (const [id, c] of Object.entries(raw.cards)) {
      if (!isObj(c)) continue;
      const progress: CardProgress = {
        unlocked: !!c.unlocked,
        collected: Array.isArray(c.collected)
          ? Array.from(new Set(c.collected.filter((x): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0)))
          : [],
        redundant: Math.max(0, Math.floor(num(c.redundant, 0))),
        complete: !!c.complete,
        rewardClaimed: !!c.rewardClaimed,
      };
      state.cards[id] = progress;
    }
  }

  // 卷进度
  if (isObj(raw.volumeProgress)) {
    for (const [volId, p] of Object.entries(raw.volumeProgress)) {
      if (!isObj(p)) continue;
      const progress: VolumeProgress = {
        maxLevelReached: clamp(Math.floor(num(p.maxLevelReached, 0)), 0, 5),
        synthesized: strList(p.synthesized),
        chaptersCompleted: strList(p.chaptersCompleted),
      };
      state.volumeProgress[volId] = progress;
    }
  }

  // 整卷完成标记
  if (isObj(raw.volumeCompleted)) {
    for (const [volId, done] of Object.entries(raw.volumeCompleted)) {
      if (done) state.volumeCompleted[volId] = true;
    }
  }

  return state;
}

/**
 * 解析存档字符串：迁移 → 结算离线能量。
 * 无效/空存档返回 null。
 */
export function parseSave(
  raw: string | null | undefined,
  now: number,
  cfg: EngineConfig,
  firstVolumeId: string,
): GameState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    const state = migrateState(parsed, cfg, firstVolumeId, now);
    if (!state) return null;
    settleEnergy(state, now, cfg);
    return state;
  } catch {
    return null;
  }
}
