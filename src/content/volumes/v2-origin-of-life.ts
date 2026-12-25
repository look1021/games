import type { VolumeDef } from '../../core/types';
import { V2_CHAIN, V2_MOTHER } from '../items';
import { V2_CARDS } from '../cards';
import { V2_TASKS } from '../tasks';

/** 24 个冰冻有机分子，母体 (3,6) 四周留空。 */
const V2_FROZEN: Array<[number, number]> = [
  [1, 0], [3, 0], [5, 0],
  [0, 1], [1, 1], [2, 1], [4, 1], [5, 1],
  [1, 2], [3, 2], [5, 2],
  [0, 3], [2, 3], [4, 3],
  [1, 4], [5, 4],
  [0, 5], [2, 5], [4, 5], [6, 5],
  [1, 6], [5, 6],
  [2, 7], [4, 7],
];

export const V2_ORIGIN_OF_LIFE: VolumeDef = {
  id: 'v2',
  order: 2,
  title: '第二卷 · 生命的诞生',
  subtitle: '热泉边最初的细胞',
  act: '第一幕 · 星火',
  chain: V2_CHAIN,
  mother: V2_MOTHER,
  frozenLayout: [{ itemId: 'v2-molecule', positions: V2_FROZEN }],
  motherPos: { col: 3, row: 6 },
  tasks: V2_TASKS,
  cards: V2_CARDS,
  chapters: [
    { id: 'v2-ch-1', title: '2-1 原始海洋', milestones: ['v2-cell'], bonusGold: 20, mapLabel: '原始海洋' },
    { id: 'v2-ch-2', title: '2-2 细胞纪元', milestones: ['v2-cyano', 'v2-eukaryote'], bonusGold: 20, mapLabel: '细胞纪元' },
    { id: 'v2-ch-3', title: '2-3 多细胞黎明', milestones: ['v2-multicellular'], bonusGold: 20, mapLabel: '多细胞黎明' },
  ],
  map: { width: 780, height: 1688, theme: 'ocean', title: '原始海洋 · 生命热泉' },
  treeStageOnComplete: 5,
};
