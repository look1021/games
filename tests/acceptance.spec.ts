import { describe, expect, it } from 'vitest'
import { poems } from '@/data/poems'
import { buildLevels } from '@/game/levelGenerator'
import { judgeAnswer } from '@/game/judge'
import type { Level } from '@/types/game'

/** 从关卡数据反推正确答案，模拟玩家按正确路径作答 */
function solutionOf(level: Level): unknown {
  if (level.type === 'pick-line') return level.payload.answerIndex
  if (level.type === 'fill-blank') return level.payload.blankAnswers
  return level.payload.pairs.map(pair => [pair.left, pair.right])
}

describe('验收：全部关卡可通关', () => {
  const allLevels = poems.flatMap(poem => buildLevels(poem, poems))

  it('5 首诗共 20 关', () => {
    expect(poems).toHaveLength(5)
    expect(allLevels).toHaveLength(20)
  })

  it('每首诗四关节型互不相同', () => {
    for (const poem of poems) {
      const types = buildLevels(poem, poems).map(level => level.type)
      expect(new Set(types).size).toBe(types.length)
    }
  })

  it('每关按正确答案可判定通过并拿到三星', () => {
    for (const level of allLevels) {
      const outcome = judgeAnswer(level, solutionOf(level), { wrongCount: 0, usedHint: false })
      expect(outcome.correct, `${level.id} 应判定通过`).toBe(true)
      expect(outcome.result?.stars, `${level.id} 应三星`).toBe(3)
      expect(outcome.result?.earnedFlower).toBe(2)
    }
  })

  it('失误两次后仅一星', () => {
    for (const level of allLevels) {
      const outcome = judgeAnswer(level, solutionOf(level), { wrongCount: 2, usedHint: false })
      expect(outcome.result?.stars).toBe(1)
      expect(outcome.result?.earnedFlower).toBe(0)
    }
  })
})
