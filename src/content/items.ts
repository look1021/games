import type { ItemDef, MotherDef } from '../core/types';

/** 第一卷·星球诞生 合成链（1→5 级）。 */
export const V1_CHAIN: ItemDef[] = [
  { id: 'v1-pebble', name: '碎石子', level: 1, icon: 'pebble', desc: '星尘凝结的碎石子，宇宙最朴素的材料。', color: '#9fb4c9' },
  { id: 'v1-spark', name: '奇点火花', level: 2, icon: 'spark', desc: '第一次聚变点燃的火花，光由此诞生。', color: '#ffb347' },
  { id: 'v1-galaxy', name: '银河系', level: 3, icon: 'galaxy', desc: '千亿恒星汇聚成的旋臂星海。', color: '#8b7bff' },
  { id: 'v1-solar', name: '太阳系', level: 4, icon: 'solar', desc: '一颗恒星与环绕它的行星家族。', color: '#ffd166' },
  { id: 'v1-earth', name: '地球', level: 5, icon: 'earth', desc: '蔚蓝的行星，生命的摇篮。', color: '#4fd1ff' },
];

export const V1_MOTHER: MotherDef = {
  id: 'v1-lightning',
  name: '闪电',
  icon: 'lightning',
  color: '#ffe066',
  spawnItemId: 'v1-pebble',
  spawnCost: 2,
};

/** 第二卷·生命的诞生 合成链（1→5 级）。 */
export const V2_CHAIN: ItemDef[] = [
  { id: 'v2-molecule', name: '有机分子', level: 1, icon: 'molecule', desc: '热泉边聚起的氨基酸与脂类小分子。', color: '#7ee7c7' },
  { id: 'v2-cell', name: '原始细胞', level: 2, icon: 'cell', desc: '有了膜与遗传物质的原始生命单元。', color: '#5ee0a0' },
  { id: 'v2-cyano', name: '蓝藻', level: 3, icon: 'cyano', desc: '学会光合作用的蓝绿小链，将为世界带来氧气。', color: '#3fd0d4' },
  { id: 'v2-eukaryote', name: '真核生物', level: 4, icon: 'eukaryote', desc: '拥有细胞核与线粒体的复杂生命。', color: '#7bff9e' },
  { id: 'v2-multicellular', name: '多细胞生物', level: 5, icon: 'multicellular', desc: '细胞分工协作，生命的形态开始无限可能。', color: '#b6ff7a' },
];

export const V2_MOTHER: MotherDef = {
  id: 'v2-vent',
  name: '海底热泉',
  icon: 'vent',
  color: '#ff9d5c',
  spawnItemId: 'v2-molecule',
  spawnCost: 2,
};

export const ALL_ITEMS: ItemDef[] = [...V1_CHAIN, ...V2_CHAIN];

export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries(ALL_ITEMS.map((it) => [it.id, it]));

export function getItem(id: string): ItemDef | undefined {
  return ITEM_MAP[id];
}

/** 取某物品的下一级（同链）。 */
export function nextItem(id: string): ItemDef | undefined {
  const item = ITEM_MAP[id];
  if (!item) return undefined;
  return ALL_ITEMS.find((it) => it.level === item.level + 1 && prefix(it.id) === prefix(id));
}

function prefix(id: string): string {
  return id.split('-')[0];
}
