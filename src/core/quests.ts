import { QUESTS } from './content';
import { addCurrency, calcQuestReward, unlockedBranchNodes } from './economy';
import { collectAllCards } from './cards';
import type { GameState, QuestDef, QuestGoal, Result } from './types';

export type QuestStatus = 'locked' | 'active' | 'claimable' | 'claimed';

export interface QuestView {
  def: QuestDef;
  index: number;
  status: QuestStatus;
  progress: number;
  target: number;
  reward: { stardust: number; dew: number };
}

export function goalProgress(state: GameState, goal: QuestGoal): { progress: number; target: number } {
  switch (goal.type) {
    case 'draws':
      return { progress: Math.min(goal.count, state.stats.draws), target: goal.count };
    case 'merges':
      return { progress: Math.min(goal.count, state.stats.merges), target: goal.count };
    case 'nodes':
      return { progress: Math.min(goal.count, unlockedBranchNodes(state)), target: goal.count };
    case 'distinctCards': {
      const distinct = collectAllCards(state).filter((c) => c.total > 0).length;
      return { progress: Math.min(goal.count, distinct), target: goal.count };
    }
    case 'maxLevel': {
      const best = collectAllCards(state).reduce((m, c) => Math.max(m, c.bestLevel), 0);
      return { progress: Math.min(goal.level, best), target: goal.level };
    }
  }
}

export function isQuestClaimed(state: GameState, questId: string): boolean {
  return state.claimedQuests.includes(questId);
}

/** 任务按顺序解锁：前一任务领取后，下一任务才变为可进行状态 */
export function questStatus(state: GameState, questId: string): QuestStatus {
  const index = QUESTS.findIndex((q) => q.id === questId);
  if (index < 0) return 'locked';
  if (isQuestClaimed(state, questId)) return 'claimed';
  if (index > 0 && !isQuestClaimed(state, QUESTS[index - 1].id)) return 'locked';
  const q = QUESTS[index];
  const { progress, target } = goalProgress(state, q.goal);
  return progress >= target ? 'claimable' : 'active';
}

export function allQuestViews(state: GameState): QuestView[] {
  return QUESTS.map((def, index) => {
    const status = questStatus(state, def.id);
    const { progress, target } = goalProgress(state, def.goal);
    return { def, index, status, progress, target, reward: calcQuestReward(state, def) };
  });
}

export function nextQuestView(state: GameState): QuestView | null {
  return allQuestViews(state).find((v) => v.status === 'active' || v.status === 'claimable') ?? null;
}

export interface ClaimOutcome {
  questId: string;
  stardust: number;
  dew: number;
}

export function claimQuest(state: GameState, questId: string): Result<ClaimOutcome> {
  const def = QUESTS.find((q) => q.id === questId);
  if (!def) return { ok: false, reason: '未知的任务' };
  const status = questStatus(state, questId);
  if (status === 'claimed') return { ok: false, reason: '奖励已领取' };
  if (status === 'locked') return { ok: false, reason: '尚未解锁该任务' };
  if (status === 'active') return { ok: false, reason: '任务尚未完成' };

  const reward = calcQuestReward(state, def);
  addCurrency(state, reward);
  state.stats.totalStardustEarned += reward.stardust;
  state.stats.totalDewEarned += reward.dew;
  state.claimedQuests.push(questId);
  state.stats.questsClaimed += 1;
  return { ok: true, value: { questId, stardust: reward.stardust, dew: reward.dew } };
}

/** 由任务派生章节号：取下一个未领取任务所在章节，全部领取后为最后一章 */
export function currentChapter(state: GameState): number {
  const next = allQuestViews(state).find((v) => v.status === 'active' || v.status === 'claimable');
  if (next) return next.def.chapter;
  return QUESTS[QUESTS.length - 1].chapter;
}
