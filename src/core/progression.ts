import type { EngineConfig, GameEvent, GameState, VolumeDef, VolumeProgress } from './types';
import type { ContentRegistry } from './registry';
import { unlockCard } from './cards';
import { completeTask, isTaskReady } from './tasks';
import { advanceTreeStage } from './worldTree';

export function ensureVolumeProgress(state: GameState, volumeId: string): VolumeProgress {
  let progress = state.volumeProgress[volumeId];
  if (!progress) {
    progress = { maxLevelReached: 0, synthesized: [], chaptersCompleted: [] };
    state.volumeProgress[volumeId] = progress;
  }
  return progress;
}

/** 进入某卷时解锁 volumeEnter 类型卡片（如第二卷「原始汤」）。 */
export function unlockVolumeEnterCards(state: GameState, volume: VolumeDef, cfg: EngineConfig): GameEvent[] {
  const events: GameEvent[] = [];
  for (const card of volume.cards) {
    if (card.unlock.type === 'volumeEnter') events.push(...unlockCard(state, card, cfg));
  }
  return events;
}

export interface ProgressionResult {
  events: GameEvent[];
  volumeCompleted: boolean;
}

/**
 * 每当获得一个物品（母体产出 1 级或合并得到更高级），推进卡片、任务、章节与整卷完成。
 * 全部由卷配置驱动，不针对具体卷写特判。
 */
export function noteItemObtained(
  state: GameState,
  volume: VolumeDef,
  itemId: string,
  cfg: EngineConfig,
  content: ContentRegistry,
): ProgressionResult {
  const events: GameEvent[] = [];
  const progress = ensureVolumeProgress(state, volume.id);
  // 同一物品只有首次合成时推进进度/卡片/任务/章节，重复产出不重复触发
  if (progress.synthesized.includes(itemId)) return { events, volumeCompleted: false };
  progress.synthesized.push(itemId);
  const item = content.getItem(itemId);
  if (item && item.level > progress.maxLevelReached) progress.maxLevelReached = item.level;

  // 卡片解锁
  for (const card of volume.cards) {
    if (card.unlock.type === 'item' && card.unlock.itemId === itemId) {
      events.push(...unlockCard(state, card, cfg));
    }
  }

  // 任务结算（目标全部达成）
  for (const task of volume.tasks) {
    if (isTaskReady(state, task)) {
      events.push(...completeTask(state, task));
    }
  }

  // 小卷章节完成（里程碑全部达成，额外金币只发一次）
  for (const chapter of volume.chapters) {
    if (progress.chaptersCompleted.includes(chapter.id)) continue;
    if (chapter.milestones.every((m) => progress.synthesized.includes(m))) {
      progress.chaptersCompleted.push(chapter.id);
      if (chapter.bonusGold > 0) state.gold += chapter.bonusGold;
      events.push({ type: 'chapterComplete', chapterId: chapter.id, bonusGold: chapter.bonusGold });
    }
  }

  // 整卷完成：推进世界树、解锁下一卷
  let volumeCompleted = false;
  const finalItem = volume.chain[volume.chain.length - 1];
  if (finalItem && !state.volumeCompleted[volume.id] && progress.synthesized.includes(finalItem.id)) {
    state.volumeCompleted[volume.id] = true;
    volumeCompleted = true;
    // 首次完成任意一卷后开放卡片图鉴
    state.cardsUnlocked = true;
    events.push(...advanceTreeStage(state, volume.treeStageOnComplete));
    if (volume.nextVolumeId && !state.unlockedVolumes.includes(volume.nextVolumeId)) {
      state.unlockedVolumes.push(volume.nextVolumeId);
    }
    events.push({ type: 'volumeComplete', volumeId: volume.id, nextVolumeId: volume.nextVolumeId });
  }

  return { events, volumeCompleted };
}
