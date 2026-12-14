/** 题型：选诗名 / 填空 / 配对 / 看图连诗 */
export type LevelType = 'pick-line' | 'fill-blank' | 'match-pair' | 'image-link'

/** 提示类型：释义 / 排除 / 揭示 */
export type HintKind = 'meaning' | 'eliminate' | 'reveal'

/** 稀有度：良 / 珍 / 绝 */
export type Rarity = 'r' | 'sr' | 'ssr'

/** 技能类型：揭示 / 排除 / 时间 / 跳过 */
export type SkillKind = 'reveal' | 'eliminate' | 'time' | 'skip'

/** 时间技能模式：延长 / 暂停 */
export type TimeMode = 'extend' | 'pause'

/** 诗中的一句，带释义与赏析 */
export interface PoemLine {
  text: string
  meaning: string
  appreciation: string
}

/** 关卡计划项：第 lineIndex 句用哪种题型 */
export interface LevelPlanItem {
  type: LevelType
  lineIndex: number
}

/** 一首诗 */
export interface Poem {
  id: string
  title: string
  author: string
  dynasty: string
  /** 令字，用于展示与筛选 */
  toneChar: string
  lines: PoemLine[]
  /** 覆盖默认关卡计划 */
  levelPlan?: LevelPlanItem[]
}

/** 选项 */
export interface LevelOption {
  id: string
  text: string
  correct: boolean
}

/** 配对左侧 */
export interface PairLeft {
  id: string
  text: string
}

/** 配对右侧，matchId 指向左侧 id */
export interface PairRight {
  id: string
  text: string
  matchId: string
}

/** 关卡公共字段 */
export interface BaseLevel {
  id: string
  poemId: string
  type: LevelType
  /** 全局题号，从 1 开始 */
  index: number
  /** 同诗总题数 */
  total: number
  lineIndex: number
  prompt: string
  explain: string
}

export interface PickLineLevel extends BaseLevel {
  type: 'pick-line'
  payload: {
    options: LevelOption[]
  }
}

export interface FillBlankLevel extends BaseLevel {
  type: 'fill-blank'
  payload: {
    /** 用 __ 表示空位 */
    template: string
    options: LevelOption[]
    answerId: string
  }
}

export interface MatchPairLevel extends BaseLevel {
  type: 'match-pair'
  payload: {
    left: PairLeft[]
    right: PairRight[]
  }
}

export interface ImageLinkLevel extends BaseLevel {
  type: 'image-link'
  payload: {
    /** 场景 emoji */
    scene: string
    left: PairLeft[]
    right: PairRight[]
  }
}

/** 关卡联合 */
export type Level = PickLineLevel | FillBlankLevel | MatchPairLevel | ImageLinkLevel

/** 作答载荷 */
export interface AnswerPayload {
  selectedIds?: string[]
  /** 左 id -> 右 id */
  matches?: Record<string, string>
}

/** 判题上下文 */
export interface JudgeContext {
  wrongCount: number
  usedHint: boolean
  timedOut?: boolean
}

/** 判题结果 */
export interface Judgement {
  correct: boolean
  stars: number
  selectedIds: string[]
  missingPairs?: string[]
}

/** 单关结算 */
export interface LevelResult {
  levelId: string
  poemId: string
  stars: number
  wrongCount: number
  usedHint: boolean
  timedOut: boolean
  firstClear: boolean
  earned: number
  cardId?: string
}

/** 卡牌 */
export interface Card {
  id: string
  poemId: string
  name: string
  rarity: Rarity
  skillId: string
  description: string
}

/** 技能 */
export interface Skill {
  id: string
  name: string
  kind: SkillKind
  /** 揭示/排除的个数 */
  power?: number
  /** 时间技能的秒数 */
  seconds?: number
  /** 时间技能模式 */
  mode?: TimeMode
  description: string
  cooldownPerLevel: number
}

/** 技能执行结果 */
export interface SkillResult {
  kind: SkillKind
  revealedIds?: string[]
  eliminatedIds?: string[]
  seconds?: number
  mode?: TimeMode
  skipped?: boolean
}

/** 存档 */
export interface Progress {
  version: number
  flowerPoints: number
  /** levelId -> 星级 1..3 */
  stars: Record<string, number>
  ownedCards: string[]
}

/** 提示状态 */
export interface HintState {
  text: string
  disabledOptions: string[]
  revealedOptions: string[]
  lockedPairs: string[]
}

/** 提示结果 */
export interface HintOutcome {
  ok: boolean
  reason?: string
  cost: number
  points: number
  hint?: HintState
}
