export const ROWS_V1 = [
  '....FFF',
  '....MFF',
  '....FFF',
  '....FFF',
  '....FFF',
  '...FFFF',
  '....FFF',
  '..FFFFF',
  '...FFFF',
];

export const V1_MOTHER_POS = { r: 1, c: 4 };

export const V2_MOTHERS = [
  { r: 1, c: 1, kind: 'cell' },
  { r: 3, c: 4, kind: 'nerve' },
  { r: 6, c: 5, kind: 'vessel' },
];

export const NAMES_DUST = {
  1: '碎石子',
  2: '星尘',
  3: '陨石',
  4: '原行星',
  5: '行星',
  6: '太阳系',
};

export const KIND_NAMES = {
  dust: '碎石子',
  cell: '细胞',
  nerve: '神经',
  vessel: '血管',
  worm: '线虫',
  annelid: '环节动物',
};

export const MAX_LEVEL_BY_KIND = {
  dust: 6,
  cell: 3,
  nerve: 3,
  vessel: 3,
  worm: 1,
  annelid: 1,
};

export const RECIPES = [
  { a: 'cell', b: 'nerve', out: 'worm', gain: 3 },
  { a: 'worm', b: 'vessel', out: 'annelid', gain: 8 },
];

export const TASKS_V1 = [
  { id: 'v1-1', text: '用母体产出 1 块碎石子（Lv1）', gold: 1, on: { event: 'produce', kind: 'dust' } },
  { id: 'v1-2', text: '合成 1 个星尘（Lv2）', gold: 1, on: { event: 'merge', kind: 'dust', minLv: 2 } },
  { id: 'v1-3', text: '合成 1 个陨石（Lv3）', gold: 1, on: { event: 'merge', kind: 'dust', minLv: 3 } },
  { id: 'v1-4', text: '合成 1 个原行星（Lv4）', gold: 1, on: { event: 'merge', kind: 'dust', minLv: 4 } },
  { id: 'v1-5', text: '合成 1 个行星（Lv5）', gold: 1, on: { event: 'merge', kind: 'dust', minLv: 5 } },
  { id: 'v1-6', text: '合成 1 个太阳系（Lv6）', gold: 1, on: { event: 'merge', kind: 'dust', minLv: 6 } },
];

export const TASKS_V2 = [
  { id: 'v2-1', text: '用母体产出 1 个细胞（Lv1）', gold: 5, on: { event: 'produce', kind: 'cell' } },
  { id: 'v2-2', text: '用母体产出 1 个神经（Lv1）', gold: 5, on: { event: 'produce', kind: 'nerve' } },
  { id: 'v2-3', text: '合成 1 条线虫（细胞 + 神经）', gold: 10, on: { event: 'merge', kind: 'worm', minLv: 1 } },
  { id: 'v2-4', text: '用母体产出 1 个血管（Lv1）', gold: 5, on: { event: 'produce', kind: 'vessel' } },
  { id: 'v2-5', text: '合成 1 条环节动物（线虫 + 血管）', gold: 15, on: { event: 'merge', kind: 'annelid', minLv: 1 } },
];

export function tasksOfVolume(volume) {
  return volume === 2 ? TASKS_V2 : TASKS_V1;
}

export function itemName(kind, level = 1) {
  if (kind === 'dust') return NAMES_DUST[level] || `碎石子 Lv${level}`;
  return KIND_NAMES[kind] || kind;
}

export function maxLevelOf(kind) {
  return MAX_LEVEL_BY_KIND[kind] || 1;
}

export function findRecipe(kindA, kindB) {
  return (
    RECIPES.find(
      (r) => (r.a === kindA && r.b === kindB) || (r.a === kindB && r.b === kindA),
    ) || null
  );
}
