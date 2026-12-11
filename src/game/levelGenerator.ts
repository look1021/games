import type { Level, LevelPlanItem, Poem } from '@/types/game'
import { levelTypeRegistry } from './registry'

export const DEFAULT_LEVEL_PLAN: LevelPlanItem[] = [
  { type: 'pick-line', lineIndex: 0 },
  { type: 'fill-blank', lineIndex: 1 },
  { type: 'match-pair', lineIndex: 2 },
  { type: 'image-link', lineIndex: 3 },
]

export function planFor(poem: Poem): LevelPlanItem[] {
  return poem.levelPlan && poem.levelPlan.length > 0 ? poem.levelPlan : DEFAULT_LEVEL_PLAN
}

export function buildLevel(
  poem: Poem,
  item: LevelPlanItem,
  index: number,
  allPoems: Poem[],
): Level {
  const order = index + 1
  const levelId = `${poem.id}-${order}`
  return levelTypeRegistry[item.type].build({
    poem,
    lineIndex: item.lineIndex,
    order,
    levelId,
    allPoems,
  })
}

export function buildLevels(poem: Poem, allPoems: Poem[]): Level[] {
  return planFor(poem).map((item, index) => buildLevel(poem, item, index, allPoems))
}
