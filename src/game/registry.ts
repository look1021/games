import type { AnswerPayload, Level, LevelType } from '@/types/game'
import type { LevelHandler } from './levelTypes/context'
import pickLine from './levelTypes/pickLine'
import fillBlank from './levelTypes/fillBlank'
import matchPair from './levelTypes/matchPair'
import imageLink from './levelTypes/imageLink'

/**
 * 题型注册表。
 * 新增题型：实现 LevelHandler 并在此登记即可，判题 / 提示 / 技能无需改动。
 */
const HANDLERS: Record<LevelType, LevelHandler> = {
  'pick-line': pickLine,
  'fill-blank': fillBlank,
  'match-pair': matchPair,
  'image-link': imageLink,
}

export const LEVEL_TYPES = Object.keys(HANDLERS) as LevelType[]

export function getHandler(type: LevelType): LevelHandler {
  return HANDLERS[type]
}

export function validateLevel(level: Level): string[] {
  return getHandler(level.type).validate(level)
}

export function judgeLevel(level: Level, answer: AnswerPayload): boolean {
  return getHandler(level.type).judge(level, answer)
}

export function eliminateOptions(level: Level): string[] {
  return getHandler(level.type).eliminate(level)
}

export function revealOptions(level: Level): string[] {
  return getHandler(level.type).reveal(level)
}
