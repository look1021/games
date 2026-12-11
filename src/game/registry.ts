import type { HintResult, Level, LevelType } from '@/types/game'
import type { BuildContext } from './levelTypes/context'
import { fillBlankHandler } from './levelTypes/fillBlank'
import { imageLinkHandler } from './levelTypes/imageLink'
import { matchPairHandler } from './levelTypes/matchPair'
import { pickLineHandler } from './levelTypes/pickLine'

export type { BuildContext, LevelTypeHandler } from './levelTypes/context'

export interface RegisteredLevelType {
  build(ctx: BuildContext): Level
  validate(level: Level, answer: unknown): boolean
  eliminate(level: Level): HintResult
  reveal(level: Level): HintResult
}

export const levelTypeRegistry: Record<LevelType, RegisteredLevelType> = {
  'pick-line': pickLineHandler,
  'fill-blank': fillBlankHandler,
  'match-pair': matchPairHandler,
  'image-link': imageLinkHandler,
}

export function getLevelTypeHandler(type: LevelType): RegisteredLevelType {
  return levelTypeRegistry[type]
}
