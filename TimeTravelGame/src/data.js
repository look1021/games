// 合成物品与棋盘布局数据：母体与子件逐级拥有不同的名称与图案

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

// 物品图鉴：逐级名称、图标；mother 为母体（生成器）的等级链
export const ITEM_DEFS = {
  dust: {
    maxLevel: 6,
    names: ['碎石子', '星尘', '陨石', '原行星', '行星', '太阳系'],
    icons: ['🪨', '✨', '☄️', '🪐', '🌍', '🌌'],
    mother: {
      maxLevel: 3,
      names: ['碎石子母体', '星尘母体', '星云母体'],
      icons: ['✦', '✧', '🌟'],
    },
  },
  cell: {
    maxLevel: 4,
    names: ['单细胞', '菌落', '细胞团', '组织'],
    icons: ['🦠', '🟢', '🧬', '🧫'],
    mother: {
      maxLevel: 3,
      names: ['细胞母体', '菌落母体', '组织母体'],
      icons: ['🧫', '🧪', '🧬'],
    },
  },
  nerve: {
    maxLevel: 4,
    names: ['神经末梢', '神经纤维', '神经节', '神经网'],
    icons: ['🔹', '⚡', '💜', '🧠'],
    mother: {
      maxLevel: 3,
      names: ['神经母体', '神经节母体', '脑母体'],
      icons: ['⚡', '💠', '🧠'],
    },
  },
  vessel: {
    maxLevel: 4,
    names: ['毛细血管', '血管', '动脉', '循环系统'],
    icons: ['🔺', '❤️', '🩸', '🫀'],
    mother: {
      maxLevel: 3,
      names: ['血管母体', '动脉母体', '心脏母体'],
      icons: ['🩸', '♥️', '🫀'],
    },
  },
  worm: {
    maxLevel: 4,
    names: ['线虫', '扁形虫', '环节虫', '脊索虫'],
    icons: ['🪱', '〰️', '🐛', '🧬'],
    mother: null,
  },
  annelid: {
    maxLevel: 4,
    names: ['环节动物', '节肢动物', '鱼类', '两栖类'],
    icons: ['🐛', '🦐', '🐟', '🐸'],
    mother: null,
  },
};

export const DUST_NAMES = ITEM_DEFS.dust.names.slice();

export const KIND_NAMES = {
  dust: '碎石子',
  cell: '单细胞',
  nerve: '神经末梢',
  vessel: '毛细血管',
  worm: '线虫',
  annelid: '环节动物',
};

export const MAX_LEVEL_BY_KIND = Object.fromEntries(
  Object.entries(ITEM_DEFS).map(([kind, def]) => [kind, def.maxLevel]),
);

// 同级配方：A + B（同为 Lv.N）→ 产出 Lv.N 的产物
export const RECIPES = [
  { a: 'cell', b: 'nerve', out: 'worm', gain: 3 },
  { a: 'worm', b: 'vessel', out: 'annelid', gain: 5 },
];

function clampLevel(level, max) {
  const lv = Math.floor(Number(level) || 1);
  return Math.max(1, Math.min(max, lv));
}

export function itemName(kind, level) {
  const def = ITEM_DEFS[kind];
  if (!def) return kind;
  return def.names[clampLevel(level, def.maxLevel) - 1] || def.names[0];
}

export function itemIcon(kind, level) {
  const def = ITEM_DEFS[kind];
  if (!def) return def ? '•' : '❔';
  return def.icons[clampLevel(level, def.maxLevel) - 1] || def.icons[0];
}

export function isMotherKind(kind) {
  return Boolean(ITEM_DEFS[kind] && ITEM_DEFS[kind].mother);
}

export function motherMaxLevelOf(kind) {
  const def = ITEM_DEFS[kind];
  return def && def.mother ? def.mother.maxLevel : 0;
}

export function motherName(kind, level = 1) {
  const def = ITEM_DEFS[kind];
  if (!def || !def.mother) return itemName(kind, level);
  const lv = clampLevel(level, def.mother.maxLevel);
  return def.mother.names[lv - 1] || def.mother.names[0];
}

export function motherIcon(kind, level = 1) {
  const def = ITEM_DEFS[kind];
  if (!def || !def.mother) return itemIcon(kind, level);
  const lv = clampLevel(level, def.mother.maxLevel);
  return def.mother.icons[lv - 1] || def.mother.icons[0];
}

export function maxLevelOf(kind) {
  const def = ITEM_DEFS[kind];
  return def ? def.maxLevel : 1;
}

export function findRecipe(kindA, kindB, level = 1) {
  const hit = RECIPES.find(
    (r) => (r.a === kindA && r.b === kindB) || (r.a === kindB && r.b === kindA),
  );
  if (!hit) return null;
  const lv = Math.floor(Number(level) || 1);
  if (lv < 1 || lv > maxLevelOf(hit.out)) return null;
  return { out: hit.out, gain: hit.gain, level: lv };
}

export function recipesForKind(kind) {
  return RECIPES.filter((r) => r.a === kind || r.b === kind).map((r) => ({
    out: r.out,
    partner: r.a === kind ? r.b : r.a,
  }));
}
