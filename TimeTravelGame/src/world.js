import { CONFIG } from './config.js';

export const WORLD_ROWS = 4;
export const WORLD_COLS = 6;
export const INITIAL_VISIBLE = [
  [1, 2],
  [1, 3],
  [2, 2],
  [2, 3],
];

export const BIOMES = [
  { id: 'ocean', name: '海洋', icon: '🌊', cost: 0, desc: '深邃的原始海洋，生命最初的摇篮。' },
  { id: 'shallow', name: '浅海', icon: '💧', cost: 0, desc: '阳光可以照到的浅海，适合早期生命繁衍。' },
  { id: 'beach', name: '沙滩', icon: '🏖️', cost: 0, desc: '海陆交界的沙滩，潮汐带来养分。' },
  { id: 'forest', name: '森林', icon: '🌲', cost: 0, desc: '茂密的森林，植物与动物共同的家园。' },
  { id: 'grassland', name: '草原', icon: '🌿', cost: 0, desc: '开阔的草原，适合奔跑与放牧。' },
  { id: 'desert', name: '沙漠', icon: '🏜️', cost: 0, desc: '干旱的沙漠，只有顽强的生命能留下。' },
  { id: 'snow', name: '雪山', icon: '❄️', cost: 20, desc: '冰封的雪山，寒冷而纯净。' },
  { id: 'volcano', name: '火山', icon: '🌋', cost: 30, desc: '炽热的火山地貌，岩浆与新生并存。' },
];

export const FLORA = [
  { id: 'algae', name: '蓝藻', icon: '🌱', cost: 0, biomes: ['ocean', 'shallow'], desc: '最早的光合作用者，慢慢改变大气。' },
  { id: 'fern', name: '蕨类', icon: '🌿', cost: 0, biomes: ['shallow', 'forest', 'grassland'], desc: '喜欢湿润的蕨类，是森林的先驱。' },
  { id: 'flower', name: '开花植物', icon: '🌸', cost: 20, biomes: ['forest', 'grassland'], desc: '开花植物让大地色彩丰富。' },
  { id: 'pine', name: '松柏', icon: '🌲', cost: 25, biomes: ['forest', 'snow'], desc: '耐寒的松柏，雪线以上的常客。' },
  { id: 'cactus', name: '仙人掌', icon: '🌵', cost: 20, biomes: ['desert'], desc: '把水分藏在身体里的沙漠植物。' },
];

export const FAUNA = [
  { id: 'trilobite', name: '三叶虫', icon: '🦐', cost: 0, biomes: ['ocean', 'shallow'], desc: '寒武纪的海洋居民，最早的节肢动物之一。' },
  { id: 'fish', name: '早期鱼类', icon: '🐟', cost: 0, biomes: ['ocean', 'shallow'], desc: '在水中游动的脊椎动物祖先。' },
  { id: 'worm', name: '线虫', icon: '🪱', cost: 0, biomes: ['shallow', 'beach', 'forest', 'grassland'], desc: '柔软的小生命，在泥沙与土壤中穿行。' },
  { id: 'dinosaur', name: '恐龙', icon: '🦕', cost: 35, biomes: ['forest', 'grassland'], desc: '中生代的陆地霸主。' },
  { id: 'mammoth', name: '猛犸', icon: '🦣', cost: 40, biomes: ['snow', 'grassland'], desc: '披着长毛的冰原巨兽。' },
  { id: 'bird', name: '始祖鸟', icon: '🐦', cost: 30, biomes: ['forest', 'grassland', 'snow'], desc: '长着羽毛的早期鸟类。' },
];

export const SKY_ITEMS = [
  { id: 'sun', name: '太阳', icon: '☀️', cost: 0, x: 18, y: 20, size: 58, desc: '每一条时间线的能量之源。' },
  { id: 'moon', name: '月球', icon: '🌙', cost: 15, x: 74, y: 16, size: 44, desc: '巨大撞击后诞生的忠实卫星。' },
  { id: 'constellation', name: '星座', icon: '✨', cost: 20, x: 50, y: 34, size: 42, desc: '把散落的星光连成故事。' },
  { id: 'meteor', name: '流星', icon: '☄️', cost: 25, x: 22, y: 62, size: 42, desc: '划过夜空的一瞬光亮。' },
  { id: 'nebula', name: '星云', icon: '🌌', cost: 35, x: 72, y: 56, size: 62, desc: '孕育新星的尘埃与气体云。' },
  { id: 'aurora', name: '极光', icon: '🌠', cost: 50, x: 48, y: 74, size: 46, desc: '高纬度夜空中的绚烂光带。' },
];

export const MILESTONES = [
  { threshold: 0.25, gems: 2 },
  { threshold: 0.5, gems: 3 },
  { threshold: 1, gems: 5 },
];

const BIOME_LAYOUT = {
  'earth-birth': [
    ['ocean', 'ocean', 'ocean', 'ocean', 'ocean', 'ocean'],
    ['ocean', 'ocean', 'ocean', 'ocean', 'ocean', 'ocean'],
    ['ocean', 'ocean', 'ocean', 'ocean', 'ocean', 'ocean'],
    ['ocean', 'ocean', 'ocean', 'ocean', 'ocean', 'ocean'],
  ],
  'life-birth': [
    ['ocean', 'ocean', 'shallow', 'shallow', 'ocean', 'ocean'],
    ['ocean', 'shallow', 'shallow', 'shallow', 'shallow', 'ocean'],
    ['ocean', 'shallow', 'shallow', 'shallow', 'shallow', 'ocean'],
    ['ocean', 'ocean', 'shallow', 'shallow', 'ocean', 'ocean'],
  ],
};

const CATALOG_TYPES = {
  biome: BIOMES,
  flora: FLORA,
  fauna: FAUNA,
  sky: SKY_ITEMS,
};

export function catalogFor(type) {
  return CATALOG_TYPES[type] || [];
}

export function getCatalogItem(type, id) {
  return catalogFor(type).find((item) => item.id === id) || null;
}

export function defaultCatalog() {
  return {
    biomes: BIOMES.filter((item) => item.cost === 0).map((item) => item.id),
    flora: FLORA.filter((item) => item.cost === 0).map((item) => item.id),
    fauna: FAUNA.filter((item) => item.cost === 0).map((item) => item.id),
  };
}

export function createSkyState() {
  return { owned: ['sun'], placed: ['sun'] };
}

export function tileId(r, c) {
  return `r${r}c${c}`;
}

export function isInitialVisible(r, c) {
  return INITIAL_VISIBLE.some(([vr, vc]) => vr === r && vc === c);
}

export function isCompatible(type, id, biome) {
  if (type === 'flora') {
    const item = getCatalogItem('flora', id);
    return Boolean(item && item.biomes.includes(biome));
  }
  if (type === 'fauna') {
    const item = getCatalogItem('fauna', id);
    return Boolean(item && item.biomes.includes(biome));
  }
  return true;
}

export function createEpochWorld(epochId) {
  const layout =
    BIOME_LAYOUT[epochId] ||
    BIOME_LAYOUT['earth-birth'].map((row) => row.map(() => 'ocean'));
  const tiles = {};
  for (let r = 0; r < WORLD_ROWS; r += 1) {
    for (let c = 0; c < WORLD_COLS; c += 1) {
      const biome = layout[r][c];
      tiles[tileId(r, c)] = {
        fog: !isInitialVisible(r, c),
        biome,
        flora: biome === 'shallow' && epochId === 'life-birth' ? 'algae' : null,
        fauna: null,
      };
    }
  }
  return { tiles, cleared: 0, milestones: [] };
}

export function createWorldState() {
  const epochs = {};
  for (const id of Object.keys(BIOME_LAYOUT)) {
    epochs[id] = createEpochWorld(id);
  }
  return { epochs };
}

export function fogCostFor(cleared) {
  const n = Math.max(0, Math.floor(Number(cleared) || 0));
  return Math.min(CONFIG.fog.maxCost, CONFIG.fog.baseCost + CONFIG.fog.step * n);
}

export function worldTotalTiles() {
  return WORLD_ROWS * WORLD_COLS;
}

export function createEmptyTile() {
  return { fog: true, biome: 'ocean', flora: null, fauna: null };
}
