export type Dynasty = '唐' | '宋' | '元' | '明' | '清' | '现代'

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'

export type SkillType = 'reveal' | 'eliminate' | 'time' | 'skip'

export type LevelType = 'pick-line' | 'fill-blank' | 'match-pair' | 'image-link'

export interface Poem {
  id: string
  title: string
  author: string
  dynasty: Dynasty
  lines: string[]
  translation: string[]
  appreciation: string
  tags: string[]
  keyword: string
  levelPlan?: LevelPlanItem[]
}

export interface LevelPlanItem {
  type: LevelType
  lineIndex: number
}

export interface Skill {
  id: string
  name: string
  type: SkillType
  desc: string
  /** 效果量：time 为秒数，eliminate 为排除项数，reveal/skip 为次数 */
  power: number
  /** time 类技能的作用方式：延长上限或暂停计时 */
  mode?: 'extend' | 'pause'
  cooldownPerLevel: number
}

export interface Card {
  id: string
  poemId: string
  name: string
  rarity: Rarity
  skillId: string
  artwork: string
}

interface LevelBase {
  id: string
  poemId: string
  order: number
  lineIndex: number
  hintIds: string[]
}

export interface PickLineLevel extends LevelBase {
  type: 'pick-line'
  payload: { keyword: string; options: string[]; answerIndex: number }
}

export interface FillBlankLevel extends LevelBase {
  type: 'fill-blank'
  payload: { blankLine: string; blankAnswers: string[]; optionPool: string[] }
}

export interface MatchPairLevel extends LevelBase {
  type: 'match-pair'
  payload: { pairs: { left: string; right: string }[] }
}

export interface ImageLinkLevel extends LevelBase {
  type: 'image-link'
  payload: { pairs: { left: string; right: string }[] }
}

export type Level = PickLineLevel | FillBlankLevel | MatchPairLevel | ImageLinkLevel

export type HintLevel = 'meaning' | 'eliminate' | 'reveal'

export type HintResult =
  | { kind: 'text'; text: string }
  | { kind: 'options'; optionIndexes: number[] }
  | { kind: 'pairs'; pairs: { left: string; right: string }[] }

export type SkillResult =
  | { kind: 'reveal'; optionIndexes: number[] }
  | { kind: 'eliminate'; optionIndexes: number[] }
  | { kind: 'time'; seconds: number; mode: 'extend' | 'pause' }
  | { kind: 'skip' }

export interface LevelResult {
  levelId: string
  stars: 1 | 2 | 3
  wrongCount: number
  usedHint: boolean
  earnedFlower: number
}

export interface Progress {
  version: number
  clearedLevels: string[]
  collectedLines: Record<string, number[]>
  completedPoems: string[]
  flowerPoints: number
  settings: { sound: boolean; vibrate: boolean }
}
