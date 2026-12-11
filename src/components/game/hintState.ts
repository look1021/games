export interface LevelHintState {
  /** 释义类提示文案 */
  text: string
  /** 被排除的选项下标（接令选句 / 补全诗句） */
  disabledOptions: number[]
  /** 被揭示的选项下标（接令选句） */
  revealedOptions: number[]
  /** 已锁定的正确配对（配对 / 连线） */
  lockedPairs: { left: string; right: string }[]
}

export function createHintState(): LevelHintState {
  return { text: '', disabledOptions: [], revealedOptions: [], lockedPairs: [] }
}
