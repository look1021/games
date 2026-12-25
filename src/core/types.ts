/** 核心类型定义：不依赖 DOM / 渲染层 / 平台 API。 */

export type SceneName = 'opening' | 'background' | 'merge' | 'cards';

export type ItemLevel = 1 | 2 | 3 | 4 | 5;

/** 物品定义（一条 5 级合成链中的一级）。 */
export interface ItemDef {
  id: string;
  name: string;
  level: ItemLevel;
  /** 程序化绘制图标 key，渲染层按 key 分发。 */
  icon: string;
  desc: string;
  /** 霓虹主色，用于发光与粒子。 */
  color: string;
}

/** 母体部件定义：点击产出 1 级子部件。 */
export interface MotherDef {
  id: string;
  name: string;
  icon: string;
  color: string;
  spawnItemId: string;
  spawnCost: number;
}

/** 棋盘格状态。 */
export type Cell =
  | { kind: 'empty' }
  | { kind: 'item'; itemId: string }
  | { kind: 'frozenItem'; itemId: string }
  | { kind: 'mother'; itemId: string; frozen: boolean };

export interface BoardState {
  cols: number;
  rows: number;
  cells: Cell[];
}

/** 任务定义的奖励。 */
export interface RewardDef {
  gold?: number;
  gems?: number;
}

export interface TaskDef {
  id: string;
  volumeId: string;
  title: string;
  desc: string;
  /** 目标物品（1–2 个），每个目标合成一次即完成。 */
  targets: string[];
  reward: RewardDef;
  /** 任务栏节点：用于展示进度的小节点物品 id 列表（如第一卷 2/3/4/5 级）。 */
  nodes?: string[];
  /** 完成后解锁的背景章节 id（可选）。 */
  unlockChapter?: string;
}

export type CardUnlock = { type: 'item'; itemId: string } | { type: 'volumeEnter' };

export interface ShardDef {
  name: string;
  desc: string;
  icon: string;
}

export interface CardDef {
  id: string;
  volumeId: string;
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  unlock: CardUnlock;
  shards: ShardDef[];
}

export interface ChapterDef {
  id: string;
  title: string;
  /** 该小卷的里程碑物品，全部合成都达成即完成。 */
  milestones: string[];
  /** 完成后额外奖励金币。 */
  bonusGold: number;
  /** 背景地图上的章节标签。 */
  mapLabel: string;
}

export interface TutorialDef {
  /** 开启引导（0–4 步进行中，5 为完成）。 */
  enabled: boolean;
  /** 初始冻结母体，需点击世界树唤醒。 */
  awakenMotherViaTree: boolean;
}

export interface MapDef {
  width: number;
  height: number;
  theme: 'space' | 'ocean';
  title: string;
}

export interface VolumeDef {
  id: string;
  /** 卷序号（第几卷）。 */
  order: number;
  title: string;
  subtitle: string;
  act: string;
  /** 5 级合成链，index 0 为 1 级。 */
  chain: ItemDef[];
  mother: MotherDef;
  /** 初始冰冻格布局（列为 0–6，行为 0–8）。 */
  frozenLayout: Array<{ itemId: string; positions: Array<[number, number]> }>;
  motherPos: { col: number; row: number };
  tasks: TaskDef[];
  cards: CardDef[];
  chapters: ChapterDef[];
  tutorial?: TutorialDef;
  map: MapDef;
  /** 完成本卷后世界树成长阶段。 */
  treeStageOnComplete: number;
  /** 下一卷 id，无则 undefined。 */
  nextVolumeId?: string;
  /** 卷切换列表里的占位说明（未实装卷）。 */
  comingSoon?: boolean;
}

export interface TaskProgress {
  completed: boolean;
}

export interface CardProgress {
  unlocked: boolean;
  /** 已收集碎片下标（对应 CardDef.shards）。 */
  collected: number[];
  /** 冗余碎片数量。 */
  redundant: number;
  complete: boolean;
  rewardClaimed: boolean;
}

export interface VolumeProgress {
  /** 已合成的最高等级（0 表示尚未合成）。 */
  maxLevelReached: number;
  /** 已合成过的物品 id 集合（等价于最高等级，用于里程碑判断）。 */
  synthesized: string[];
  chaptersCompleted: string[];
}

export interface TutorialState {
  /** 0–5，5 表示引导完成。 */
  step: number;
}

export interface GameState {
  version: number;
  gold: number;
  gems: number;
  energy: number;
  energyUpdatedAt: number;
  level: number;
  currentVolumeId: string;
  unlockedVolumes: string[];
  boards: Record<string, BoardState>;
  tutorial: TutorialState;
  openingSeen: boolean;
  cardsUnlocked: boolean;
  tasks: Record<string, TaskProgress>;
  cards: Record<string, CardProgress>;
  volumeProgress: Record<string, VolumeProgress>;
  worldTreeStage: number;
  /** 第一卷完成后解锁第二卷的标记（由 progression 维护）。 */
  volumeCompleted: Record<string, boolean>;
}

/** 核心命令返回的事件，渲染层据此播放动画/提示。 */
export type GameEvent =
  | { type: 'spawn'; itemId: string; cells: number[]; cost: number }
  | {
      type: 'merge';
      from: number;
      to: number;
      itemId: string;
      name: string;
      level: number;
      position: { col: number; row: number };
      thawed: boolean;
      synthesized: boolean;
    }
  | { type: 'invalid'; reason: InvalidReason; cell?: number }
  | { type: 'tutorial'; step: number }
  | { type: 'treeActivated' }
  | { type: 'treeInfo'; stage: number; name: string }
  | { type: 'treeStage'; stage: number }
  | { type: 'cardUnlocked'; cardId: string; shards: number[]; redundant: number }
  | { type: 'cardShardSynth'; cardId: string; shardIndex: number; cardComplete: boolean }
  | { type: 'cardComplete'; cardId: string; gems: number }
  | { type: 'taskComplete'; taskId: string; reward: RewardDef }
  | { type: 'chapterComplete'; chapterId: string; bonusGold: number }
  | { type: 'volumeComplete'; volumeId: string; nextVolumeId?: string }
  | { type: 'volumeEntered'; volumeId: string; firstTime: boolean }
  | { type: 'levelUp'; level: number; maxEnergy: number; spawnCount: number }
  | { type: 'gemRefill'; cost: number; energy: number }
  | { type: 'recharge'; packId: string; gems: number }
  | { type: 'boardReset'; volumeId: string }
  | { type: 'energyTick'; energy: number }
  | { type: 'info'; code: InfoCode; detail?: string };

export type InvalidReason =
  | 'locked'
  | 'notEnoughEnergy'
  | 'noSpace'
  | 'empty'
  | 'sameCell'
  | 'notItem'
  | 'frozenSource'
  | 'mismatch'
  | 'maxLevel'
  | 'notMother'
  | 'motherFrozen'
  | 'unknownCell';

export type InfoCode =
  | 'energyFull'
  | 'notEnoughGems'
  | 'notEnoughGold'
  | 'maxLevel'
  | 'rechargeLocked'
  | 'unknownPack'
  | 'cardLocked'
  | 'cardAlreadyComplete'
  | 'cardNoMissing'
  | 'notEnoughRedundant'
  | 'volumeLocked'
  | 'volumeComingSoon'
  | 'noNextVolume';

export interface EngineConfig {
  boardCols: number;
  boardRows: number;
  initialGold: number;
  initialEnergy: number;
  initialGems: number;
  initialLevel: number;
  maxLevel: number;
  baseEnergy: number;
  energyPerLevel: number;
  regenMs: number;
  offlineCapMs: number;
  spawnCountBase: number;
  spawnCountEveryLevels: number;
  spawnCountMax: number;
  levelUpBase: number;
  levelUpExponent: number;
  gemsPerEnergy: number;
  gemRefillMin: number;
  rechargePacks: Array<{ id: string; gems: number; label: string; bonus?: string }>;
  cardCompleteGems: number;
  cardUnlockShards: number;
  cardUnlockRedundant: number;
  cardSynthRedundantCost: number;
  saveVersion: number;
}
