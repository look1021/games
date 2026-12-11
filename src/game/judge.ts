import type { Level, LevelResult } from '@/types/game'
import { levelTypeRegistry } from './registry'

export interface JudgeState {
  wrongCount: number
  usedHint: boolean
}

export interface JudgeOutcome {
  correct: boolean
  wrongCount: number
  result: LevelResult | null
}

const FLOWER_BONUS: Record<1 | 2 | 3, number> = { 1: 0, 2: 1, 3: 2 }

export function starsFor(wrongCount: number, usedHint: boolean): 1 | 2 | 3 {
  if (wrongCount === 0 && !usedHint) return 3
  if (wrongCount === 0 || (wrongCount <= 1 && !usedHint)) return 2
  return 1
}

export function judgeAnswer(level: Level, answer: unknown, state: JudgeState): JudgeOutcome {
  const correct = levelTypeRegistry[level.type].validate(level, answer)

  if (!correct) {
    return { correct: false, wrongCount: state.wrongCount + 1, result: null }
  }

  const stars = starsFor(state.wrongCount, state.usedHint)
  return {
    correct: true,
    wrongCount: state.wrongCount,
    result: {
      levelId: level.id,
      stars,
      wrongCount: state.wrongCount,
      usedHint: state.usedHint,
      earnedFlower: FLOWER_BONUS[stars],
    },
  }
}
