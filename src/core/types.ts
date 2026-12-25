/** 稀有度：普通 / 稀有 / 史诗 / 传说 */
export type Rarity = 'N' | 'R' | 'SR' | 'SSR';

/** 流派：春芽 / 夏焰 / 秋露 / 冬雪 */
export type School = 'sprout' | 'flame' | 'dew' | 'snow';

export type Branch = 'root' | School | 'crown';

export interface CardDef {
  id: string;
  name: string;
  school: School;
  rarity: Rarity;
  /** 1 级基础战力 */
  power: number;
  /** 卡面印章字符 */
  sigil: string;
  lore: string;
}

export interface SchoolDef {
  id: School;
  name: string;
  color: string;
  accent: string;
  glyph: string;
  motto: string;
}

export interface RarityDef {
  id: Rarity;
  name: string;
  /** 采摘权重 */
  weight: number;
  /** 分解基础星尘（1 级） */
  value: number;
  color: string;
  glow: string;
}

export type QuestGoal =
  | { type: 'draws'; count: number }
  | { type: 'merges'; count: number }
  | { type: 'nodes'; count: number }
  | { type: 'distinctCards'; count: number }
  | { type: 'maxLevel'; level: number };

export interface QuestDef {
  id: string;
  chapter: number;
  chapterName: string;
  title: string;
  desc: string;
  goal: QuestGoal;
  reward: { stardust?: number; dew?: number };
}

export interface TreeEffects {
  questGoldBonus: number;
  questDewBonus: number;
  dismantleBonus: number;
  drawDiscount: number;
  rarityBoost: number;
  pityDelta: number;
  mergeDiscount: number;
  drawRefund: number;
}

export interface TreeNodeDef {
  id: string;
  branch: Branch;
  name: string;
  desc: string;
  cost: { stardust?: number; dew?: number };
  requires: string[];
  effects: Partial<TreeEffects>;
}

export interface Currency {
  stardust: number;
  dew: number;
}

export interface Stats {
  draws: number;
  merges: number;
  dismantles: number;
  questsClaimed: number;
  totalStardustEarned: number;
  totalDewEarned: number;
}

export interface GameState {
  seed: number;
  rngSeed: number;
  createdAt: number;
  currencies: Currency;
  /** key 形如 `${cardId}:${level}`，value 为持有数量 */
  owned: Record<string, number>;
  unlockedNodes: string[];
  claimedQuests: string[];
  /** 距上次 SR 及以上已连续采摘次数 */
  pity: number;
  stats: Stats;
  flags: {
    endingSeen: boolean;
    cutsceneSkipped: boolean;
  };
}

export interface CardStack {
  key: string;
  id: string;
  level: number;
  count: number;
  def: CardDef;
  power: number;
  nextPower: number | null;
}

export interface Modifiers {
  questGoldBonus: number;
  questDewBonus: number;
  dismantleBonus: number;
  drawDiscount: number;
  rarityBoost: number;
  pityThreshold: number;
  mergeDiscount: number;
  drawRefund: number;
}

export type Result<T> = { ok: true; value: T } | { ok: false; reason: string };
