import type { EngineConfig } from '../core/types';

/**
 * 全部可调数值集中在此文件。修改数值不需要改核心逻辑。
 * 公式说明见 docs/game-design.md。
 */
export const BALANCE: EngineConfig = {
  boardCols: 7,
  boardRows: 9,

  initialGold: 0,
  initialEnergy: 40,
  initialGems: 20,
  initialLevel: 1,
  maxLevel: 10,

  baseEnergy: 40,
  energyPerLevel: 5,
  regenMs: 3000,
  offlineCapMs: 8 * 60 * 60 * 1000,

  spawnCountBase: 1,
  spawnCountEveryLevels: 3,
  spawnCountMax: 3,

  levelUpBase: 30,
  levelUpExponent: 1.5,

  gemsPerEnergy: 2,
  gemRefillMin: 1,

  rechargePacks: [
    { id: 'pack-60', gems: 60, label: '小袋宝石', bonus: '¥6 · 测试档' },
    { id: 'pack-180', gems: 180, label: '中袋宝石', bonus: '¥18 · 测试档' },
    { id: 'pack-480', gems: 480, label: '大袋宝石', bonus: '¥48 · 测试档' },
  ],

  cardCompleteGems: 10,
  cardUnlockShards: 2,
  cardUnlockRedundant: 2,
  cardSynthRedundantCost: 2,

  saveVersion: 1,
};

/** 存档 key。 */
export const SAVE_KEY = 'timetravel.save.v1';

/** 引导步骤语义（第一卷）。 */
export const TUTORIAL_STEPS = {
  BACKGROUND_HINT: 0,
  TREE_HINT: 1,
  SPAWN_HINT: 2,
  MERGE_HINT: 3,
  FREE_MERGE: 4,
  DONE: 5,
} as const;
