export const COLS = 7;
export const ROWS = 9;

export const CONFIG = {
  initial: { gold: 0, energy: 30, gems: 30, level: 1 },
  energy: {
    maxBase: 100,
    maxPerLevel: 0,
    regenSeconds: 300,
    offlineCapHours: 8,
  },
  level: { max: 10, upgradeCostBase: 20 },
  fog: {
    baseCost: 8,
    step: 2,
    maxCost: 24,
  },
  topup: [
    { cost: 10, gain: 10 },
    { cost: 20, gain: 24 },
    { cost: 40, gain: 56 },
  ],
  skus: [
    { id: 's1', price: 6, gems: 60 },
    { id: 's2', price: 30, gems: 330 },
    { id: 's3', price: 128, gems: 760 },
    { id: 's4', price: 648, gems: 1460 },
  ],
  drops: {
    2: { chance: 0.3, amount: 1 },
    3: { chance: 0.5, amount: 2 },
    4: { chance: 1, amount: 2 },
    5: { chance: 1, amount: 4 },
    6: { chance: 1, amount: 8 },
  },
  loop: { size: 12, rewardMin: 2, rewardMax: 4 },
  multiplier: {
    options: [1, 2, 4, 8],
    volumeCapLow: 2,
    volumeCapHigh: 4,
    highEnergy: 150,
  },
  warehouse: { initial: 5, step: 1, max: 15, costBase: 8, costStep: 4 },
  rage: {
    max: 100,
    cycle: 7,
    tiers: [
      { from: 1, to: 3, name: '普通暴击', levels: [5, 6, 7], weights: [60, 30, 10] },
      { from: 4, to: 6, name: '强化暴击', levels: [6, 7, 8], weights: [65, 20, 15] },
      { from: 7, to: 7, name: '终极暴击', levels: [7, 8, 9], weights: [60, 20, 20] },
    ],
  },
  meteor: {
    max: 1000,
    minLevel: 3,
    priorityChance: 0.7,
    milestones: [
      { at: 500, min: 50, max: 70 },
      { at: 750, min: 70, max: 90 },
      { at: 1000, min: 100, max: 120 },
    ],
  },
  saveKey: 'lumenv30.save.v1',
  legacySaveKey: 'lumenv22.prototype.v1',
};

export function maxEnergyFor(level) {
  const lv = Math.max(1, Math.min(CONFIG.level.max, Math.floor(Number(level) || 1)));
  return CONFIG.energy.maxBase + CONFIG.energy.maxPerLevel * (lv - 1);
}

export function productionFor(level) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  return 1 + Math.floor((lv - 1) / 3);
}

export function upgradeCostFor(level) {
  const lv = Math.max(1, Math.min(CONFIG.level.max, Math.floor(Number(level) || 1)));
  return CONFIG.level.upgradeCostBase * lv;
}

export function maxMotherMultiplier(volume, energy) {
  const vol = Math.max(1, Math.floor(Number(volume) || 1));
  const base = vol <= 3 ? CONFIG.multiplier.volumeCapLow : CONFIG.multiplier.volumeCapHigh;
  return Number(energy) > CONFIG.multiplier.highEnergy ? CONFIG.multiplier.options[3] : base;
}

export function motherMultiplierOptions(volume, energy) {
  const cap = maxMotherMultiplier(volume, energy);
  return CONFIG.multiplier.options.filter((m) => m <= cap);
}

export function clampMotherMultiplier(value, volume, energy, opts = {}) {
  const vol = Math.max(1, Math.floor(Number(volume) || 1));
  let cap = maxMotherMultiplier(vol, energy);
  if (opts && opts.restore) {
    const persistCap = vol <= 3 ? CONFIG.multiplier.volumeCapLow : CONFIG.multiplier.volumeCapHigh;
    cap = Math.min(cap, persistCap);
  }
  const options = CONFIG.multiplier.options.filter((m) => m <= cap);
  const n = Math.floor(Number(value) || 1);
  let best = options[0] || 1;
  for (const m of options) if (m <= n) best = m;
  return best;
}

export function warehouseExpandCost(slots) {
  const { initial, step, costBase, costStep } = CONFIG.warehouse;
  const steps = Math.max(0, Math.ceil((Math.max(initial, Number(slots) || initial) - initial) / step));
  return costBase + steps * costStep;
}
