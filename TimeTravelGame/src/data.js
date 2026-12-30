// 合成物品与棋盘布局数据

// 第一卷棋盘（9 行 × 7 列）：F = 冰冻格，M = 碎石子母体
export const ROWS_V1 = [
  'F.F.F.F',
  '.F.F.F.',
  'F.F.F.F',
  '.F.F.F.',
  '.F.M.F.',
  '.F.F.F.',
  'F.F.F.F',
  '.F.F.F.',
  'F.F.F.F',
];

// 第二卷三个母体
export const V2_MOTHERS = [
  { r: 2, c: 1, kind: 'cell' },
  { r: 4, c: 3, kind: 'nerve' },
  { r: 6, c: 5, kind: 'vessel' },
];

export const DUST_NAMES = ['碎石子', '星尘', '陨石', '原行星', '行星', '太阳系'];

export const KIND_NAMES = {
  cell: '细胞',
  nerve: '神经',
  vessel: '血管',
  worm: '线虫',
  annelid: '环节动物',
};

export const MAX_LEVEL_BY_KIND = {
  dust: 6,
  cell: 4,
  nerve: 4,
  vessel: 4,
  worm: 1,
  annelid: 1,
};

export const RECIPES = [
  { a: 'cell', b: 'nerve', out: 'worm', gain: 3 },
  { a: 'worm', b: 'vessel', out: 'annelid', gain: 5 },
];

export function itemName(kind, level) {
  if (kind === 'dust') {
    const lv = Math.max(1, Math.min(DUST_NAMES.length, Math.floor(Number(level) || 1)));
    return DUST_NAMES[lv - 1];
  }
  return KIND_NAMES[kind] || kind;
}

export function maxLevelOf(kind) {
  return MAX_LEVEL_BY_KIND[kind] || 1;
}

export function findRecipe(kindA, kindB) {
  const hit = RECIPES.find(
    (r) => (r.a === kindA && r.b === kindB) || (r.a === kindB && r.b === kindA),
  );
  return hit ? { out: hit.out, gain: hit.gain } : null;
}
