/** 题型：选句 / 填空 / 配对 / 画面联想 */
export type LevelType = 'pick-line' | 'fill-blank' | 'match-pair' | 'image-link'

/** 提示种类：释义 / 排除 / 揭示 */
export type HintKind = 'meaning' | 'eliminate' | 'reveal'

/** 卡牌稀有度 */
export type Rarity = 'r' | 'sr' | 'ssr'

/** 技能种类：揭示 / 排除 / 时间 / 跳过 */
export type SkillKind = 'reveal' | 'eliminate' | 'time' | 'skip'

/** 时间技能模式：延长 / 暂停 */
export type TimeMode = 'extend' | 'pause'

/** 诗句条目：正文 + 释义 + 赏析 */
export interface PoemLine {
  text: string
  meaning: string
  appreciation: string
}

/** 关卡计划项：题型 + 对应诗句下标 */
export interface LevelPlanItem {
  type: LevelType
  lineIndex: number
}

/** 诗词 */
export interface Poem {
  id: string
  title: string
  author: string
  dynasty: string
  /** 令字 */
  keyword: string
  lines: PoemLine[]
  /** 可覆盖默认四关计划 */
  levelPlan?: LevelPlanItem[]
}

/** 选项 */
export interface LevelOption {
  id: string
  text: string
}

/** 判断题干的公共字段 */
export interface BaseLevel {
  id: string
  poemId: string
  poemTitle: string
  poemAuthor: string
  type: LevelType
  /** 对应诗句下标 */
  lineIndex: number
  /** 0 起的关卡序号 */
  order: number
  /** 该诗词总关卡数 */
  total: number
  title: string
  instruction: string
}

export interface PickLineLevel extends BaseLevel {
  type: 'pick-line'
  payload: {
    prompt: string
    options: LevelOption[]
    answerIds: string[]
  }
}

export interface FillBlankLevel extends BaseLevel {
  type: 'fill-blank'
  payload: {
    template: string
    options: LevelOption[]
    answerIds: string[]
  }
}

export interface MatchPairLevel extends BaseLevel {
  type: 'match-pair'
  payload: {
    left: LevelOption[]
    right: Array<LevelOption & { matchId: string }>
  }
}

export interface ImageLinkLevel extends BaseLevel {
  type: 'image-link'
  payload: {
    scene: string
    caption: string
    options: LevelOption[]
    answerIds: string[]
  }
}

/** 判别联合：所有题型共享 BaseLevel，各自持有自己的 payload */
export type Level = PickLineLevel | FillBlankLevel | MatchPairLevel | ImageLinkLevel

/** 玩家答案 */
export interface AnswerPayload {
  selectedIds?: string[]
  /** 配对关卡：leftId -> rightId */
  matches?: Record<string, string>
}

/** 卡牌 */
export interface Card {
  id: string
  poemId: string
  name: string
  rarity: Rarity
  /** 卡面诗句 */
  poetry: string
  skillId: string
  desc: string
}

/** 技能 */
export interface Skill {
  id: string
  cardId: string
  name: string
  kind: SkillKind
  desc: string
  /** 数值：揭示数量 / 秒数 / 跳过关数 */
  power: number
  mode?: TimeMode
  /** 每关可用次数 */
  cooldownPerLevel: number
}

/** 技能结算结果 */
export interface SkillResult {
  kind: SkillKind
  text: string
  revealedOptions?: string[]
  eliminatedOptions?: string[]
  seconds?: number
  mode?: TimeMode
  skipped?: boolean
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
  /** 配对关卡未配上的 leftId */
  missingPairs?: string[]
}

/** 单关结算数据 */
export interface LevelResult {
  levelId: string
  poemId: string
  stars: number
  wrongCount: number
  usedHint: boolean
  elapsed: number
  firstClear: boolean
  earnedPoints: number
}

/** 本地存档 */
export interface Progress {
  version: number
  flowerPoints: number
  /** levelId -> 最佳星级 */
  stars: Record<string, number>
  ownedCards: string[]
  totalClears: number
  createdAt: number
  updatedAt: number
}

/** 提示状态 */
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
  /** 剩余花令值 */
  points: number
  hint?: HintState
}
