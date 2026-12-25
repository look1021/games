import { VOLUMES, VOLUME_MAP, FIRST_VOLUME_ID } from './volumes';
import { ITEM_MAP } from './items';
import { CARD_MAP, cardsForVolume } from './cards';
import { TASK_MAP, tasksForVolume } from './tasks';
import type { ContentRegistry } from '../core/registry';

/** 内容注册表实例：核心逻辑与渲染层共用。 */
export const CONTENT: ContentRegistry = {
  volumes: VOLUMES,
  firstVolumeId: FIRST_VOLUME_ID,
  getVolume: (id) => VOLUME_MAP[id],
  getItem: (id) => ITEM_MAP[id],
  getCard: (id) => CARD_MAP[id],
  getTask: (id) => TASK_MAP[id],
  cardsForVolume,
  tasksForVolume,
};
