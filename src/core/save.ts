import { CARD_MAP, QUESTS, STARTING_CURRENCIES, TREE_NODE_MAP } from './content';
import { MAX_CARD_LEVEL } from './content';
import type { GameState } from './types';

export const SAVE_VERSION = 1;

export interface SaveFile {
  version: number;
  savedAt: number;
  state: GameState;
}

export interface ParsedSave {
  state: GameState;
  savedAt: number;
}

export type ParseResult = { ok: true; save: ParsedSave } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown, fallback: number, min = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, value) : fallback;
}

function int(value: unknown, fallback: number, min = 0): number {
  return Math.floor(num(value, fallback, min));
}

/** 过滤并规整持有忆叶：丢弃未知卡牌与非法等级，数量取整 */
function sanitizeOwned(value: unknown): Record<string, number> {
  const owned: Record<string, number> = {};
  if (!isRecord(value)) return owned;
  for (const [key, raw] of Object.entries(value)) {
    const match = /^([a-z]+_[a-z]+):(\d+)$/.exec(key);
    if (!match) continue;
    const [, cardId, levelStr] = match;
    const level = Number(levelStr);
    if (!CARD_MAP[cardId] || level < 1 || level > MAX_CARD_LEVEL) continue;
    const count = int(raw, 0, 0);
    if (count > 0) owned[key] = count;
  }
  return owned;
}

function sanitizeNodes(value: unknown): string[] {
  if (!Array.isArray(value)) return ['root'];
  const set = new Set<string>(['root']);
  for (const id of value) {
    if (typeof id === 'string' && TREE_NODE_MAP[id]) set.add(id);
  }
  return [...set];
}

function sanitizeQuests(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const valid = new Set(QUESTS.map((q) => q.id));
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of value) {
    if (typeof id === 'string' && valid.has(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

/** 将任意（可能来自旧版本或被修改的）状态规整为合法的 GameState */
export function sanitizeState(input: Record<string, unknown>): GameState {
  const currenciesRaw = isRecord(input.currencies) ? input.currencies : {};
  const statsRaw = isRecord(input.stats) ? input.stats : {};
  const flagsRaw = isRecord(input.flags) ? input.flags : {};
  const now = Date.now();

  return {
    seed: int(input.seed, 1, 0),
    rngSeed: int(input.rngSeed, int(input.seed, 1, 0), 0),
    createdAt: int(input.createdAt, now, 0),
    currencies: {
      stardust: int(currenciesRaw.stardust, STARTING_CURRENCIES.stardust, 0),
      dew: int(currenciesRaw.dew, STARTING_CURRENCIES.dew, 0),
    },
    owned: sanitizeOwned(input.owned),
    unlockedNodes: sanitizeNodes(input.unlockedNodes),
    claimedQuests: sanitizeQuests(input.claimedQuests),
    pity: int(input.pity, 0, 0),
    stats: {
      draws: int(statsRaw.draws, 0, 0),
      merges: int(statsRaw.merges, 0, 0),
      dismantles: int(statsRaw.dismantles, 0, 0),
      questsClaimed: int(statsRaw.questsClaimed, 0, 0),
      totalStardustEarned: int(statsRaw.totalStardustEarned, 0, 0),
      totalDewEarned: int(statsRaw.totalDewEarned, 0, 0),
    },
    flags: {
      endingSeen: flagsRaw.endingSeen === true,
      cutsceneSkipped: flagsRaw.cutsceneSkipped === true,
    },
  };
}

/** v0 旧存档迁移：旧字段 gold/dew/cards(仅 1 级)/nodes/quests */
export function migrateV0(state: Record<string, unknown>): GameState {
  const cards = isRecord(state.cards) ? state.cards : {};
  const owned: Record<string, number> = {};
  for (const [cardId, count] of Object.entries(cards)) {
    if (CARD_MAP[cardId]) owned[`${cardId}:1`] = int(count, 0, 0);
  }
  const stats = isRecord(state.statistics) ? state.statistics : {};
  return sanitizeState({
    seed: state.seed,
    rngSeed: state.rngSeed,
    createdAt: state.createdAt,
    currencies: {
      stardust: state.gold,
      dew: typeof state.essence === 'number' ? state.essence : state.dew,
    },
    owned,
    unlockedNodes: state.nodes,
    claimedQuests: state.quests,
    pity: 0,
    stats: {
      draws: stats.draws,
      merges: stats.merges,
      dismantles: stats.dismantles,
      questsClaimed: Array.isArray(state.quests) ? state.quests.length : 0,
      totalStardustEarned: stats.stardustEarned,
      totalDewEarned: stats.dewEarned,
    },
    flags: state.flags,
  });
}

export function serializeSave(state: GameState, now = Date.now()): string {
  const file: SaveFile = { version: SAVE_VERSION, savedAt: now, state };
  return JSON.stringify(file);
}

export function parseSave(raw: string | null | undefined): ParseResult {
  if (raw == null || raw.trim() === '') return { ok: false, error: '没有找到存档' };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: '存档数据已损坏，无法解析' };
  }
  if (!isRecord(data)) return { ok: false, error: '存档格式不正确' };
  const version = typeof data.version === 'number' ? data.version : NaN;
  if (!Number.isFinite(version) || version < 0) return { ok: false, error: '存档缺少版本信息' };
  if (!isRecord(data.state)) return { ok: false, error: '存档内容缺失' };

  if (version > SAVE_VERSION) {
    return { ok: false, error: '存档来自更高版本的游戏，请更新后再试' };
  }

  try {
    let state: GameState;
    if (version === 0) {
      state = migrateV0(data.state);
    } else {
      // 关键字段缺失视为不可恢复的损坏，避免把坏档案当成全新开始
      if (!isRecord(data.state.currencies) || !isRecord(data.state.owned)) {
        return { ok: false, error: '存档结构不完整' };
      }
      state = sanitizeState(data.state);
    }
    const savedAt = int(data.savedAt, 0, 0);
    return { ok: true, save: { state, savedAt } };
  } catch {
    return { ok: false, error: '存档内容校验失败' };
  }
}
