import type { AnswerPayload, Level, LevelPlanItem, LevelType, Poem } from '@/types/game'

/** 构建关卡所需的上下文 */
export interface BuildContext {
  poem: Poem
  item: LevelPlanItem
  /** 0 起的关卡序号 */
  index: number
  total: number
  allPoems: Poem[]
  /** 确定性随机种子 */
  seed: string
}

/**
 * 题型处理器契约。
 * 新增题型只需实现该接口并注册，判题与提示无需改动。
 */
export interface LevelHandler {
  type: LevelType
  build(ctx: BuildContext): Level
  validate(level: Level): string[]
  judge(level: Level, answer: AnswerPayload): boolean
  /** 返回可排除的选项 id（配对关卡返回可锁定的 leftId） */
  eliminate(level: Level): string[]
  /** 返回应揭示的选项 id（配对关卡返回 leftId） */
  reveal(level: Level): string[]
}

export function levelTitle(index: number): string {
  return `第 ${index + 1} 关`
}

/** 取自其他诗词的诗句，用作干扰项 */
export function distractorLines(allPoems: Poem[], poemId: string): string[] {
  const set = new Set<string>()
  allPoems
    .filter((poem) => poem.id !== poemId)
    .forEach((poem) => poem.lines.forEach((line) => set.add(line.text)))
  return Array.from(set)
}

/** 取字符串尾部若干字，用作填空答案 */
export function tail(text: string, count = 2): string {
  const plain = text.replace(/[，。！？、；：]/g, '')
  return plain.slice(Math.max(0, plain.length - count))
}

export function assertUniqueOptions(options: Array<{ text: string }>): string[] {
  const errors: string[] = []
  const seen = new Set<string>()
  options.forEach((option) => {
    if (seen.has(option.text)) {
      errors.push(`选项重复：${option.text}`)
    }
    seen.add(option.text)
  })
  return errors
}
