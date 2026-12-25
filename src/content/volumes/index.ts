import type { VolumeDef } from '../../core/types';
import { V1_PLANET_BIRTH } from './v1-planet-birth';
import { V2_ORIGIN_OF_LIFE } from './v2-origin-of-life';

export const VOLUMES: VolumeDef[] = [V1_PLANET_BIRTH, V2_ORIGIN_OF_LIFE];

export const VOLUME_MAP: Record<string, VolumeDef> = Object.fromEntries(VOLUMES.map((v) => [v.id, v]));

export function getVolume(id: string): VolumeDef | undefined {
  return VOLUME_MAP[id];
}

export const FIRST_VOLUME_ID = VOLUMES[0].id;

/** 未实装卷的占位（只展示「敬请期待」，不可点，避免死链）。 */
export const VOLUME_TEASERS: Array<{ id: string; title: string; note: string }> = [
  { id: 'v3', title: '第三卷 · 海洋繁盛', note: '敬请期待' },
  { id: 'v4', title: '第四卷 · 陆地征服', note: '敬请期待' },
  { id: 'v5', title: '第五卷 · 恐龙纪元', note: '敬请期待' },
];

export { V1_PLANET_BIRTH, V2_ORIGIN_OF_LIFE };
