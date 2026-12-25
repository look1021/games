import type { CardDef, QuestDef, RarityDef, SchoolDef, TreeNodeDef } from './types';

export const GAME_TITLE = '拾光·世界树';
export const GAME_SUBTITLE = 'LUMEN · THE WORLD TREE';

export const MAX_CARD_LEVEL = 3;
export const LEVEL_MULTIPLIER = [1, 1.6, 2.5];

export const DRAW_BASE_COST = 20;
export const MERGE_BASE_COST: Record<number, number> = { 1: 12, 2: 24 };
export const PITY_BASE = 10;
export const PITY_MIN = 5;

export const STARTING_CURRENCIES = { stardust: 45, dew: 15 };

export const SCHOOLS: Record<string, SchoolDef> = {
  sprout: { id: 'sprout', name: '春芽', color: '#7ed9a0', accent: '#2f7d57', glyph: '芽', motto: '万物初醒' },
  flame: { id: 'flame', name: '夏焰', color: '#ff9a62', accent: '#a4441f', glyph: '焰', motto: '炽烈如歌' },
  dew: { id: 'dew', name: '秋露', color: '#f4d06f', accent: '#9c7420', glyph: '露', motto: '丰盈将藏' },
  snow: { id: 'snow', name: '冬雪', color: '#9fc9ff', accent: '#3d5f96', glyph: '雪', motto: '静默守夜' },
};

export const SCHOOL_ORDER: Array<SchoolDef['id']> = ['sprout', 'flame', 'dew', 'snow'];

export const RARITIES: Record<string, RarityDef> = {
  N: { id: 'N', name: '普通', weight: 55, value: 6, color: '#cfd8ea', glow: 'rgba(207,216,234,0.35)' },
  R: { id: 'R', name: '稀有', weight: 30, value: 16, color: '#7fd0ff', glow: 'rgba(127,208,255,0.4)' },
  SR: { id: 'SR', name: '史诗', weight: 12, value: 40, color: '#d59bff', glow: 'rgba(213,155,255,0.45)' },
  SSR: { id: 'SSR', name: '传说', weight: 3, value: 100, color: '#ffd66b', glow: 'rgba(255,214,107,0.55)' },
};

export const RARITY_ORDER: Array<RarityDef['id']> = ['N', 'R', 'SR', 'SSR'];

export const CARDS: CardDef[] = [
  // 普通
  { id: 'n_sprout', name: '初芽', school: 'sprout', rarity: 'N', power: 10, sigil: '芽', lore: '雪线之下，第一点绿意悄悄探出了头。' },
  { id: 'n_flame', name: '萤火', school: 'flame', rarity: 'N', power: 10, sigil: '萤', lore: '夏夜里最微小的光，也敢与黑暗对峙。' },
  { id: 'n_dew', name: '露珠', school: 'dew', rarity: 'N', power: 10, sigil: '露', lore: '清晨的叶尖托着一整个小小的天空。' },
  { id: 'n_snow', name: '初雪', school: 'snow', rarity: 'N', power: 10, sigil: '雪', lore: '第一片雪落下时，世界忽然安静了。' },
  // 稀有
  { id: 'r_sprout', name: '青藤', school: 'sprout', rarity: 'R', power: 26, sigil: '藤', lore: '它记得每一道墙的方向，也记得如何翻越。' },
  { id: 'r_flame', name: '炎蝶', school: 'flame', rarity: 'R', power: 26, sigil: '蝶', lore: '振翅之处，火星落成一条会飞的花径。' },
  { id: 'r_dew', name: '琥珀', school: 'dew', rarity: 'R', power: 26, sigil: '珀', lore: '被封存的不只是时光，还有那一天的暖意。' },
  { id: 'r_snow', name: '霜铃', school: 'snow', rarity: 'R', power: 26, sigil: '铃', lore: '风一过，冰晶便替你数起了归期。' },
  // 史诗
  { id: 'sr_sprout', name: '森之低语', school: 'sprout', rarity: 'SR', power: 64, sigil: '森', lore: '万千树叶同时沙沙作响，像世界在低声念你的名字。' },
  { id: 'sr_flame', name: '夏至日冕', school: 'flame', rarity: 'SR', power: 64, sigil: '冕', lore: '最长的一日里，太阳曾舍不得落下。' },
  { id: 'sr_dew', name: '秋实之杯', school: 'dew', rarity: 'SR', power: 64, sigil: '杯', lore: '丰收被斟进光做的杯盏，敬每一个等过秋天的人。' },
  { id: 'sr_snow', name: '永夜冰心', school: 'snow', rarity: 'SR', power: 64, sigil: '冰', lore: '最冷的夜里，有一颗心始终没有熄灭。' },
  // 传说
  { id: 'ssr_sprout', name: '曦木之心', school: 'sprout', rarity: 'SSR', power: 150, sigil: '曦', lore: '世界树最初的心跳，至今仍在每一片新叶里回响。' },
  { id: 'ssr_flame', name: '焚星之焰', school: 'flame', rarity: 'SSR', power: 150, sigil: '焚', lore: '传说它点燃过一颗坠落的星，只为替迷路的人照路。' },
  { id: 'ssr_dew', name: '甘露圣泉', school: 'dew', rarity: 'SSR', power: 150, sigil: '泉', lore: '饮下一口，便想起自己为何出发。' },
  { id: 'ssr_snow', name: '极光王冠', school: 'snow', rarity: 'SSR', power: 150, sigil: '极', lore: '长夜尽头，天空为守望者戴上了极光的冠冕。' },
];

export const CARD_MAP: Record<string, CardDef> = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export const CARDS_BY_RARITY: Record<string, CardDef[]> = RARITY_ORDER.reduce<Record<string, CardDef[]>>((acc, rarity) => {
  acc[rarity] = CARDS.filter((c) => c.rarity === rarity);
  return acc;
}, {});

/** 旧版/测试便捷别名：卡牌基础战力由稀有度决定 */
export const RARITY_POWER: Record<string, number> = { N: 10, R: 26, SR: 64, SSR: 150 };

export const STARTER_CARDS: Array<{ id: string; level: number; count: number }> = [
  { id: 'n_sprout', level: 1, count: 2 },
];

export const TREE_NODES: TreeNodeDef[] = [
  {
    id: 'root',
    branch: 'root',
    name: '根脉·苏醒',
    desc: '残存的根脉托住了最后一寸土地，世界树仍有一息尚存。',
    cost: {},
    requires: [],
    effects: {},
  },
  {
    id: 'sprout1',
    branch: 'sprout',
    name: '初芽之恩',
    desc: '任务奖励的星尘 +25%。',
    cost: { stardust: 25 },
    requires: ['root'],
    effects: { questGoldBonus: 0.25 },
  },
  {
    id: 'sprout2',
    branch: 'sprout',
    name: '丰饶之枝',
    desc: '分解忆叶获得的星尘 +50%。',
    cost: { stardust: 60 },
    requires: ['sprout1'],
    effects: { dismantleBonus: 0.5 },
  },
  {
    id: 'flame1',
    branch: 'flame',
    name: '炽愿之火',
    desc: '采摘消耗的星尘 -15%。',
    cost: { stardust: 35 },
    requires: ['root'],
    effects: { drawDiscount: 0.15 },
  },
  {
    id: 'flame2',
    branch: 'flame',
    name: '星辉引力',
    desc: '稀有及以上忆叶的出现概率提升，史诗与传说更易降临。',
    cost: { dew: 20 },
    requires: ['flame1'],
    effects: { rarityBoost: 4 },
  },
  {
    id: 'flame3',
    branch: 'flame',
    name: '十连祈愿',
    desc: '保底所需的连续采摘次数 -2（每 8 次必得史诗及以上）。',
    cost: { dew: 45 },
    requires: ['flame2'],
    effects: { pityDelta: -2 },
  },
  {
    id: 'dew1',
    branch: 'dew',
    name: '甘露之赐',
    desc: '合成所需的灵露 -25%。',
    cost: { stardust: 35 },
    requires: ['root'],
    effects: { mergeDiscount: 0.25 },
  },
  {
    id: 'dew2',
    branch: 'dew',
    name: '灵露之泉',
    desc: '任务奖励的灵露 +50%。',
    cost: { stardust: 55 },
    requires: ['dew1'],
    effects: { questDewBonus: 0.5 },
  },
  {
    id: 'snow1',
    branch: 'snow',
    name: '静雪之守',
    desc: '每次采摘后返还 3 星尘。',
    cost: { stardust: 40 },
    requires: ['root'],
    effects: { drawRefund: 3 },
  },
  {
    id: 'snow2',
    branch: 'snow',
    name: '雪藏·厚积',
    desc: '每次采摘后额外再返还 2 星尘。',
    cost: { dew: 25 },
    requires: ['snow1'],
    effects: { drawRefund: 2 },
  },
  {
    id: 'crown',
    branch: 'crown',
    name: '曦光冠冕',
    desc: '四枝同辉，冠冕加身——世界树将在曦光中完全复苏。',
    cost: { dew: 80 },
    requires: ['sprout2', 'flame3', 'dew2', 'snow2'],
    effects: {},
  },
];

export const TREE_NODE_MAP: Record<string, TreeNodeDef> = Object.fromEntries(TREE_NODES.map((n) => [n.id, n]));

export const BRANCH_LABEL: Record<string, string> = {
  root: '根脉',
  sprout: '春芽',
  flame: '夏焰',
  dew: '秋露',
  snow: '冬雪',
  crown: '冠冕',
};

export const QUESTS: QuestDef[] = [
  {
    id: 'q_draw1',
    chapter: 1,
    chapterName: '第一章 · 苏醒',
    title: '拾光之初',
    desc: '在祈愿之泉采摘 1 片忆叶。',
    goal: { type: 'draws', count: 1 },
    reward: { stardust: 20, dew: 5 },
  },
  {
    id: 'q_node1',
    chapter: 1,
    chapterName: '第一章 · 苏醒',
    title: '唤醒根脉',
    desc: '在世界树上解锁 1 个节点。',
    goal: { type: 'nodes', count: 1 },
    reward: { stardust: 25, dew: 12 },
  },
  {
    id: 'q_merge1',
    chapter: 1,
    chapterName: '第一章 · 苏醒',
    title: '初次的合鸣',
    desc: '在卡册中合成 1 次忆叶。',
    goal: { type: 'merges', count: 1 },
    reward: { stardust: 30, dew: 15 },
  },
  {
    id: 'q_distinct3',
    chapter: 2,
    chapterName: '第二章 · 繁茂',
    title: '忆叶集',
    desc: '收集 3 种不同的忆叶。',
    goal: { type: 'distinctCards', count: 3 },
    reward: { stardust: 45, dew: 20 },
  },
  {
    id: 'q_node3',
    chapter: 2,
    chapterName: '第二章 · 繁茂',
    title: '枝繁叶茂',
    desc: '在世界树上解锁 3 个节点（不含根脉）。',
    goal: { type: 'nodes', count: 3 },
    reward: { stardust: 45, dew: 25 },
  },
  {
    id: 'q_merge4',
    chapter: 2,
    chapterName: '第二章 · 繁茂',
    title: '回响不断',
    desc: '累计合成 3 次忆叶。',
    goal: { type: 'merges', count: 3 },
    reward: { stardust: 70, dew: 45 },
  },
  {
    id: 'q_draw10',
    chapter: 3,
    chapterName: '第三章 · 曦光',
    title: '祈愿十回',
    desc: '累计采摘 10 次忆叶。',
    goal: { type: 'draws', count: 10 },
    reward: { stardust: 90, dew: 50 },
  },
  {
    id: 'q_node6',
    chapter: 3,
    chapterName: '第三章 · 曦光',
    title: '秋实满仓',
    desc: '在世界树上解锁 6 个节点（不含根脉）。',
    goal: { type: 'nodes', count: 6 },
    reward: { stardust: 100, dew: 60 },
  },
  {
    id: 'q_crown',
    chapter: 3,
    chapterName: '第三章 · 曦光',
    title: '曦光冠冕',
    desc: '令世界树复苏度达到 100%，为曦木戴上冠冕。',
    goal: { type: 'nodes', count: 10 },
    reward: { stardust: 140, dew: 60 },
  },
  {
    id: 'q_level3',
    chapter: 3,
    chapterName: '第三章 · 曦光',
    title: '盛放之叶',
    desc: '将任意一片忆叶合成至 3 级。',
    goal: { type: 'maxLevel', level: 3 },
    reward: { stardust: 110, dew: 50 },
  },
];

export const QUEST_MAP: Record<string, QuestDef> = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

export const CUTSCENE_LINES: string[] = [
    '很久以前，世界树「曦木」托起了整片天空。',
    '它的每一片忆叶，都封存着一段被人记住的时光。',
    '后来长夜降临，叶子散落如星，世界安静得只剩下风。',
    '你是最后一位拾光者，在残存的根脉旁醒来——',
    '拾起忆叶，唤醒世界树吧。',
];

export const ENDING_LINES: string[] = [
  '曦光自根脉涌上枝头，千万片忆叶同时亮起。',
  '散落的时光循着光归来，长夜在树冠之上缓缓退去。',
  '世界树重新托起了天空——而你，仍站在光里。',
];

export const CHAPTER_TITLES: Record<number, string> = {
  1: '第一章 · 苏醒',
  2: '第二章 · 繁茂',
  3: '第三章 · 曦光',
};
