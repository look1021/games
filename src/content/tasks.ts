import type { TaskDef } from '../core/types';

/** 第一卷任务：1 个任务「地球」，4 个节点由 4 张小卷/里程碑展示。 */
export const V1_TASKS: TaskDef[] = [
  {
    id: 'v1-task-earth',
    volumeId: 'v1',
    title: '合成地球',
    desc: '把星尘一步步合成为蔚蓝的地球。',
    targets: ['v1-earth'],
    nodes: ['v1-spark', 'v1-galaxy', 'v1-solar', 'v1-earth'],
    reward: { gold: 80, gems: 5 },
  },
];

/** 第二卷任务：3 个任务（原始细胞 / 蓝藻 / 多细胞生物）。 */
export const V2_TASKS: TaskDef[] = [
  {
    id: 'v2-task-cell',
    volumeId: 'v2',
    title: '原始细胞',
    desc: '让有机分子聚合成第一个生命单元。',
    targets: ['v2-cell'],
    nodes: ['v2-cell'],
    reward: { gold: 60, gems: 2 },
  },
  {
    id: 'v2-task-cyano',
    volumeId: 'v2',
    title: '蓝藻',
    desc: '演化出光合作用，为世界带来氧气。',
    targets: ['v2-cyano'],
    nodes: ['v2-cyano'],
    reward: { gold: 90, gems: 3 },
  },
  {
    id: 'v2-task-multicellular',
    volumeId: 'v2',
    title: '多细胞生物',
    desc: '细胞开始分工协作，生命走向复杂。',
    targets: ['v2-multicellular'],
    nodes: ['v2-multicellular'],
    reward: { gold: 140, gems: 5 },
    unlockChapter: 'v2-ch-3',
  },
];

export const ALL_TASKS: TaskDef[] = [...V1_TASKS, ...V2_TASKS];
export const TASK_MAP: Record<string, TaskDef> = Object.fromEntries(ALL_TASKS.map((t) => [t.id, t]));

export function getTask(id: string): TaskDef | undefined {
  return TASK_MAP[id];
}

export function tasksForVolume(volumeId: string): TaskDef[] {
  return ALL_TASKS.filter((t) => t.volumeId === volumeId);
}
