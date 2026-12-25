import type { VolumeDef } from '../../core/types';
import { V1_CHAIN, V1_MOTHER } from '../items';
import { V1_CARDS } from '../cards';
import { V1_TASKS } from '../tasks';

/** 30 个冰冻碎石子，分布在不同行列，母体 (3,7) 四周留空。 */
const V1_FROZEN: Array<[number, number]> = [
  [1, 0], [2, 0], [4, 0], [5, 0],
  [0, 1], [1, 1], [2, 1], [4, 1], [5, 1], [6, 1],
  [0, 2], [2, 2], [3, 2], [5, 2],
  [1, 3], [3, 3], [4, 3],
  [0, 4], [1, 4], [2, 4], [4, 4], [5, 4], [6, 4],
  [0, 5], [3, 5], [5, 5],
  [2, 6], [4, 6],
  [1, 7], [5, 7],
];

export const V1_PLANET_BIRTH: VolumeDef = {
  id: 'v1',
  order: 1,
  title: '第一卷 · 星球诞生',
  subtitle: '从奇点到大地的星火',
  act: '第一幕 · 星火',
  chain: V1_CHAIN,
  mother: V1_MOTHER,
  frozenLayout: [{ itemId: 'v1-pebble', positions: V1_FROZEN }],
  motherPos: { col: 3, row: 7 },
  tasks: V1_TASKS,
  cards: V1_CARDS,
  chapters: [
    { id: 'v1-ch-1', title: '1-1 宇宙大爆炸', milestones: ['v1-spark'], bonusGold: 20, mapLabel: '宇宙大爆炸' },
    { id: 'v1-ch-2', title: '1-2 银河与太阳系', milestones: ['v1-galaxy', 'v1-solar'], bonusGold: 20, mapLabel: '银河与太阳系' },
    { id: 'v1-ch-3', title: '1-3 地球', milestones: ['v1-earth'], bonusGold: 20, mapLabel: '原始地球' },
  ],
  tutorial: { enabled: true, awakenMotherViaTree: true },
  map: { width: 780, height: 1688, theme: 'space', title: '星球诞生 · 星图' },
  treeStageOnComplete: 4,
  nextVolumeId: 'v2',
};
