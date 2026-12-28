/* 拾光·世界树 V2.3 — 数值配置 */

export const COLS = 7;
export const ROWS = 9;

export const CONFIG = {
  initial: { gold: 0, energy: 30, gems: 30, level: 1 },
  energy: {
    maxBase: 40,
    maxPerLevel: 4,
    regenMs: 60000,
    offlineCapMs: 8 * 3600 * 1000,
    tapBufferMs: 120,
    tapBufferMax: 3
  },
  level: { max: 10, upgradeGold: 20 },
  topup: [
    { gems: 10, energy: 10 },
    { gems: 20, energy: 24 },
    { gems: 40, energy: 56 }
  ],
  skus: [
    { id: "gem_60", gems: 60, price: 6 },
    { id: "gem_330", gems: 330, price: 30 },
    { id: "gem_760", gems: 760, price: 128 },
    { id: "gem_1460", gems: 1460, price: 648 }
  ],
  drops: {
    2: { chance: 0.3, gold: 1 },
    3: { chance: 0.5, gold: 2 },
    4: { chance: 1, gold: 2 },
    5: { chance: 1, gold: 4 },
    6: { chance: 1, gold: 8 }
  },
  saveKey: "lumenv22.prototype.v1"
};

export function maxEnergyFor(level) {
  return CONFIG.energy.maxBase + CONFIG.energy.maxPerLevel * (level - 1);
}

export function productionFor(level) {
  return 1 + Math.floor((level - 1) / 3);
}

export function upgradeCostFor(level) {
  return CONFIG.level.upgradeGold * level;
}
