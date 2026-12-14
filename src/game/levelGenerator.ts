import type { Level, LevelPlanItem, Poem } from '@/types/game'
import { getHandler } from './registry'

/** 默认关卡计划：选句 → 填空 → 配对 → 画面联想 */
export const DEFAULT_LEVEL_PLAN: LevelPlanItem[] = [
  { type: 'pick-line', lineIndex: 0 },
  { type: 'fill-blank', lineIndex: 1 },
  { type: 'match-pair', lineIndex: 2 },
  { type: 'image-link', lineIndex: 3 },
]

/** 取该诗词的关卡计划（可被 poem.levelPlan 覆盖） */
export function planFor(poem: Poem): LevelPlanItem[] {
  return poem.levelPlan && poem.levelPlan.length ? poem.levelPlan.slice() : DEFAULT_LEVEL_PLAN.slice()
}

export function buildLevel(poem: Poem, item: LevelPlanItem, index: number, allPoems: Poem[]): Level {
  const plan = planFor(poem)
  return getHandler(item.type).build({
    poem,
    item,
    index,
    total: plan.length,
    allPoems,
    seed: `${poem.id}-${index}-${item.type}-${item.lineIndex}`,
  })
}

export function buildLevels(poem: Poem, allPoems: Poem[]): Level[] {
  return planFor(poem).map((item, index) => buildLevel(poem, item, index, allPoems))
}
