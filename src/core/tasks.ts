import type { GameEvent, GameState, TaskDef } from './types';

/** 任务所有目标物品都已合成且尚未结算奖励。 */
export function isTaskReady(state: GameState, task: TaskDef): boolean {
  if (state.tasks[task.id]?.completed) return false;
  const prog = state.volumeProgress[task.volumeId];
  if (!prog) return false;
  return task.targets.every((t) => prog.synthesized.includes(t));
}

/** 结算任务奖励（只发一次）。 */
export function completeTask(state: GameState, task: TaskDef): GameEvent[] {
  if (state.tasks[task.id]?.completed) return [];
  state.tasks[task.id] = { completed: true };
  if (task.reward.gold) state.gold += task.reward.gold;
  if (task.reward.gems) state.gems += task.reward.gems;
  return [{ type: 'taskComplete', taskId: task.id, reward: { ...task.reward } }];
}
