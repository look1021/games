/** 关卡题型 */
export type LevelType = 'pick-line' | 'fill-blank' | 'match-pair' | 'image-link'

/** 提示类型 */
export type HintKind = 'meaning' | 'eliminate' | 'reveal'

/** 卡牌稀有度 */
export type Rarity = 'r' | 'sr' | 'ssr'

/** 技能类别 */
export type SkillKind = 'reveal' | 'eliminate' | 'time' | 'skip'

/** 时间类技能的两种作用方式 */
export type TimeMode = 'extend' | 'pause'

/** 一句诗：正文、释义、赏析 */
export interface PoemLine {
  text: string
  meaning: string
  appreciation: string
}

/** 关卡计划项：某一句用哪种题型 */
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
  /** 令字 */
  toneChar: string
  lines: PoemLine[]
  levelPlan?: LevelPlanItem[]
}

/** 选项 */
export interface LevelOption {
  id: string
  text: string
  correct: boolean
}

/** 配对左侧项 */
export interface PairLeft {
  id: string
  text: string
}

/** 配对右侧项，matchId 指向左侧项的 id */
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
  /** 本首诗内的关卡序号，从 0 开始 */
  index: number
  /** 本首诗关卡总数 */
  total: number
  /** 题干 */
  prompt: string
  /** 对应诗句下标 */
  lineIndex: number
  /** 答题后的讲解 */
  explain: string
}

/** 选出正确诗句 */
export interface PickLineLevel extends BaseLevel {
  type: 'pick-line'
  payload: {
    options: LevelOption[]
  }
}

/** 诗句填空 */
export interface FillBlankLevel extends BaseLevel {
  type: 'fill-blank'
  payload: {
    /** 用 ____ 表示空缺 */
    template: string
    options: LevelOption[]
    answerId: string
  }
}

/** 配对 */
export interface MatchPairLevel extends BaseLevel {
  type: 'match-pair'
  payload: {
    left: PairLeft[]
    right: PairRight[]
  }
}

/** 看图连诗 */
export interface ImageLinkLevel extends BaseLevel {
  type: 'image-link'
  payload: {
    scene: string
    left: PairLeft[]
    right: PairRight[]
  }
}

export type Level = PickLineLevel | FillBlankLevel | MatchPairLevel | ImageLinkLevel

/** 玩家作答 */
export interface AnswerPayload {
  selectedIds?: string[]
  /** left id -> right id */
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
  /** 配对失败时缺失或错误的配对 */
  missingPairs?: string[]
}

/** 单关结算数据 */
export interface LevelResult {
  levelId: string
  stars: number
  wrongCount: number
  usedHint: boolean
  timedOut: boolean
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
  /** 揭示/排除的选项数 */
  power?: number
  /** 时间类技能秒数 */
  seconds?: number
  /** 时间类技能模式 */
  mode?: TimeMode
  description: string
  /** 每关每种技能可用次数 */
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

/** 进度存档 */
export interface Progress {
  version: number
  flowerPoints: number
  /** levelId -> 1..3 星 */
  stars: Record<string, number>
  ownedCards: string[]
}

/** 关卡内提示状态 */
export interface HintState {
  text: string
  disabledOptions: string[]
  revealedOptions: string[]
  lockedPairs: string[]
}

/** 使用提示的结果 */
export interface HintOutcome {
  ok: boolean
  reason?: string
  cost: number
  points: number
  hint?: HintState
}
