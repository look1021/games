import { QUESTS, TREE_NODES, TREE_NODE_MAP } from './content';
import { collectAllCards } from './cards';
import type { GameState } from './types';

export interface RestorationInfo {
  percent: number;
  unlocked: number;
  total: number;
}

/** 世界树复苏度：已唤醒节点数 / 节点总数，四舍五入到整数百分比 */
export function getRestoration(state: GameState): RestorationInfo {
  const total = TREE_NODES.length;
  const unlocked = state.unlockedNodes.filter((id) => TREE_NODE_MAP[id]).length;
  const percent = total === 0 ? 0 : Math.floor((unlocked / total) * 100);
  return { percent, unlocked, total };
}

export function restorationPercent(state: GameState): number {
  return getRestoration(state).percent;
}

export interface ProgressOverview {
  chapter: number;
  chapterName: string;
  restoration: RestorationInfo;
  distinctCards: number;
  totalCards: number;
  maxLevel: number;
  totalPower: number;
  questsClaimed: number;
  questsTotal: number;
}

export function getProgressOverview(state: GameState): ProgressOverview {
  const cards = collectAllCards(state);
  const owned = cards.filter((c) => c.total > 0);
  const maxLevel = owned.reduce((m, c) => Math.max(m, c.bestLevel), 0);
  // 收藏战力：取每种忆叶的最高等级战力之和
  const totalPower = owned.reduce((sum, c) => sum + c.bestPower, 0);

  const nextQuest = QUESTS.find((q) => !state.claimedQuests.includes(q.id));
  const chapter = nextQuest ? nextQuest.chapter : QUESTS[QUESTS.length - 1].chapter;
  const chapterName = QUESTS.find((q) => q.chapter === chapter)?.chapterName ?? '';

  return {
    chapter,
    chapterName,
    restoration: getRestoration(state),
    distinctCards: owned.length,
    totalCards: owned.reduce((sum, c) => sum + c.total, 0),
    maxLevel,
    totalPower,
    questsClaimed: state.claimedQuests.length,
    questsTotal: QUESTS.length,
  };
}

/** 是否应播放结局演出：冠冕已唤醒且尚未看过结局 */
export function shouldPlayEnding(state: GameState): boolean {
  return state.unlockedNodes.includes('crown') && !state.flags.endingSeen;
}

export function markEndingSeen(state: GameState): void {
  state.flags.endingSeen = true;
}
