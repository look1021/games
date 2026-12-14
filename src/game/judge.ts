import type { AnswerPayload, JudgeContext, Judgement, Level } from '@/types/game'
import { judgeLevel } from './registry'

/**
 * 星级规则：
 * - 未用提示且零错 → 3 星
 * - 未用提示错 1 次 → 2 星
 * - 用过提示 → 最高 2 星
 * - 超时 → 封顶 1 星
 */
export function starsFor(wrongCount: number, usedHint: boolean, timedOut = false): number {
  if (timedOut) return 1
  if (usedHint) return wrongCount === 0 ? 2 : 1
  if (wrongCount === 0) return 3
  if (wrongCount === 1) return 2
  return 1
}

/** 星级对应的花令值奖励：3/2/1 星 → +2/+1/+0 */
export function rewardForStars(stars: number): number {
  return Math.max(0, Math.min(3, stars) - 1)
}

export function judgeAnswer(level: Level, answer: AnswerPayload, ctx: JudgeContext): Judgement {
  const correct = judgeLevel(level, answer)
  const selectedIds = answer.selectedIds ?? []
  const judgement: Judgement = {
    correct,
    stars: correct ? starsFor(ctx.wrongCount, ctx.usedHint, ctx.timedOut) : 1,
    selectedIds,
  }

  if (!correct && level.type === 'match-pair') {
    const matches = answer.matches ?? {}
    judgement.missingPairs = level.payload.left
      .filter((item) => {
        const right = level.payload.right.find((r) => r.matchId === item.id)
        return !right || matches[item.id] !== right.id
      })
      .map((item) => item.id)
  }

  return judgement
}
