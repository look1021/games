import type { GameEvent, GameState } from './types';

export interface TreeStageInfo {
  stage: number;
  name: string;
  desc: string;
}

/** 世界树 10 个成长阶段（0–9）。 */
export const TREE_STAGES: TreeStageInfo[] = [
  { stage: 0, name: '黑暗中一点微光', desc: '宇宙尚未醒来，只有一点微光在黑暗里呼吸。' },
  { stage: 1, name: '种子生根', desc: '微光落入土壤，第一条根须悄悄探出。' },
  { stage: 2, name: '破土发芽', desc: '嫩芽顶开泥土，第一次触碰星光。' },
  { stage: 3, name: '挺立主干', desc: '主干向上生长，撑起一片小小的天空。' },
  { stage: 4, name: '伸展分枝', desc: '枝条向四方舒展，世界树已具雏形。' },
  { stage: 5, name: '新叶初绽', desc: '第一片新叶展开，生命的气息在林间流动。' },
  { stage: 6, name: '繁茂树冠', desc: '树冠层层叠叠，为万物遮风挡雨。' },
  { stage: 7, name: '灵光繁花', desc: '枝叶间开满发光的花，智慧即将萌芽。' },
  { stage: 8, name: '星光流转', desc: '星光沿枝干流转，世界树与宇宙同频呼吸。' },
  { stage: 9, name: '完整世界树', desc: '世界树完整绽放，时间与生命在枝头交汇。' },
];

export function treeStageInfo(stage: number): TreeStageInfo {
  const idx = Math.max(0, Math.min(TREE_STAGES.length - 1, Math.floor(stage)));
  return TREE_STAGES[idx];
}

/** 推进世界树阶段（只增不减）。 */
export function advanceTreeStage(state: GameState, stage: number): GameEvent[] {
  const next = Math.max(state.worldTreeStage, Math.min(TREE_STAGES.length - 1, stage));
  if (next === state.worldTreeStage) return [];
  state.worldTreeStage = next;
  return [{ type: 'treeStage', stage: next }];
}
