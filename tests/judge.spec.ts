import { describe, expect, it } from 'vitest'
import type { Poem } from '@/types/game'
import { POEMS, findPoem } from '@/data/poems'
import { buildLevels } from '@/game/levelGenerator'
import { judgeAnswer, rewardForStars, starsFor } from '@/game/judge'

const poem = findPoem('chunxiao') as Poem
const levels = buildLevels(poem, POEMS)
const pick = levels[0]

describe('判题与星级', () => {
  it('零错且未用提示得三星', () => {
    expect(starsFor(0, false)).toBe(3)
  })

  it('错一次得两星，错两次得一星', () => {
    expect(starsFor(1, false)).toBe(2)
    expect(starsFor(2, false)).toBe(1)
  })

  it('用过提示最高两星', () => {
    expect(starsFor(0, true)).toBe(2)
    expect(starsFor(3, true)).toBe(1)
  })

  it('超时封顶一星', () => {
    expect(starsFor(0, false, true)).toBe(1)
  })

  it('正确答案判为正确，错误答案判为错误', () => {
    const right = judgeAnswer(pick, { selectedIds: ['o-correct'] }, { wrongCount: 0, usedHint: false })
    expect(right.correct).toBe(true)
    expect(right.stars).toBe(3)

    const wrong = judgeAnswer(pick, { selectedIds: ['o-wrong-1'] }, { wrongCount: 0, usedHint: false })
    expect(wrong.correct).toBe(false)
    expect(wrong.stars).toBe(1)
  })

  it('配对关卡需全部配对正确', () => {
    const level = levels[2]
    if (level.type !== 'match-pair') throw new Error('应为配对关卡')
    const matches: Record<string, string> = {}
    level.payload.right.forEach((right) => {
      matches[right.matchId] = right.id
    })
    expect(judgeAnswer(level, { matches }, { wrongCount: 0, usedHint: false }).correct).toBe(true)

    const broken: Record<string, string> = { ...matches }
    const firstLeft = level.payload.left[0]
    const wrongRight = level.payload.right.find((right) => right.matchId !== firstLeft.id)
    if (wrongRight) broken[firstLeft.id] = wrongRight.id
    const judgement = judgeAnswer(level, { matches: broken }, { wrongCount: 0, usedHint: false })
    expect(judgement.correct).toBe(false)
    expect(judgement.missingPairs?.length).toBeGreaterThan(0)
  })

  it('星级奖励映射：3/2/1 星 → 2/1/0 花令值', () => {
    expect(rewardForStars(3)).toBe(2)
    expect(rewardForStars(2)).toBe(1)
    expect(rewardForStars(1)).toBe(0)
  })
})
