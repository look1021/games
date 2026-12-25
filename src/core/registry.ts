import type { CardDef, VolumeDef, ItemDef, TaskDef } from './types';

/** 内容注册表：核心逻辑只通过该接口读取内容，不直接依赖具体卷数据。 */
export interface ContentRegistry {
  volumes: VolumeDef[];
  getVolume(id: string): VolumeDef | undefined;
  getItem(id: string): ItemDef | undefined;
  getCard(id: string): CardDef | undefined;
  getTask(id: string): TaskDef | undefined;
  cardsForVolume(volumeId: string): CardDef[];
  tasksForVolume(volumeId: string): TaskDef[];
  firstVolumeId: string;
}
