import type { EngineConfig, GameState } from './types';
import { BALANCE } from '../content/balance';

/** 能量上限：40 + 5*(level-1)。 */
export function maxEnergy(level: number, cfg: EngineConfig = BALANCE): number {
  return cfg.baseEnergy + cfg.energyPerLevel * (level - 1);
}

/** 母体单次产出数量：1 + floor((level-1)/3)，上限 3。 */
export function spawnCount(level: number, cfg: EngineConfig = BALANCE): number {
  const raw = cfg.spawnCountBase + Math.floor((level - 1) / cfg.spawnCountEveryLevels);
  return Math.min(cfg.spawnCountMax, Math.max(1, raw));
}

/** 升级消耗：round10(30 * level^1.5)。 */
export function levelUpCost(level: number, cfg: EngineConfig = BALANCE): number {
  const raw = cfg.levelUpBase * Math.pow(level, cfg.levelUpExponent);
  return Math.round(raw / 10) * 10;
}

/** 宝石补满能量所需：ceil(缺口 / 2)，至少 1。 */
export function gemRefillCost(energy: number, level: number, cfg: EngineConfig = BALANCE): number {
  const missing = Math.max(0, maxEnergy(level, cfg) - energy);
  if (missing <= 0) return 0;
  return Math.max(cfg.gemRefillMin, Math.ceil(missing / cfg.gemsPerEnergy));
}

/**
 * 结算离线/在线能量恢复，直接修改 state。
 * 每 regenMs +1，最多累计 offlineCapMs，且不超过能量上限。返回本次恢复量。
 */
export function settleEnergy(state: GameState, now: number, cfg: EngineConfig = BALANCE): number {
  const max = maxEnergy(state.level, cfg);
  if (state.energy >= max) {
    state.energyUpdatedAt = now;
    return 0;
  }
  const start = Math.min(state.energyUpdatedAt, now);
  const cappedNow = Math.min(now, start + cfg.offlineCapMs);
  const elapsed = Math.max(0, cappedNow - start);
  const points = Math.floor(elapsed / cfg.regenMs);
  if (points <= 0) {
    if (now - start > cfg.offlineCapMs) state.energyUpdatedAt = now;
    return 0;
  }
  const gained = Math.min(points, max - state.energy);
  state.energy += gained;
  if (state.energy >= max) {
    state.energyUpdatedAt = now;
  } else {
    state.energyUpdatedAt = cappedNow;
  }
  return gained;
}

/** 消耗能量；不足返回 false，不修改状态。 */
export function spendEnergy(state: GameState, amount: number, now: number, cfg: EngineConfig = BALANCE): boolean {
  settleEnergy(state, now, cfg);
  if (state.energy < amount) return false;
  state.energy -= amount;
  // 从消耗时刻重新开始计算恢复周期
  state.energyUpdatedAt = now;
  return true;
}

/** 升级校验与成本。 */
export function canLevelUp(state: GameState, cfg: EngineConfig = BALANCE): { ok: boolean; cost: number; reason?: 'maxLevel' | 'notEnoughGold' } {
  if (state.level >= cfg.maxLevel) return { ok: false, cost: 0, reason: 'maxLevel' };
  const cost = levelUpCost(state.level, cfg);
  if (state.gold < cost) return { ok: false, cost, reason: 'notEnoughGold' };
  return { ok: true, cost };
}
