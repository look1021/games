import { describe, expect, it } from 'vitest'
import { poems } from '@/data/poems'
import { buildLevels } from '@/game/levelGenerator'
import { judgeAnswer, starsFor } from '@/game/judge'
import type { PickLineLevel } from '@/types/game'

const poem = poems[0]
const level = buildLevels(poem, poems)[0] as PickLineLevel

describe('judge', () => {
  it('答对返回三星结算与花令奖励', () => {
    const outcome = judgeAnswer(level, level.payload.answerIndex, {
      wrongCount: 0,
      usedHint: false,
    })
    expect(outcome.correct).toBe(true)
    expect(outcome.result?.stars).toBe(3)
    expect(outcome.result?.earnedFlower).toBe(2)
    expect(outcome.result?.levelId).toBe(level.id)
  })

  it('答错只累计错误次数，不产生结算', () => {
    const wrongIndex = (level.payload.answerIndex + 1) % level.payload.options.length
    const outcome = judgeAnswer(level, wrongIndex, { wrongCount: 0, usedHint: false })
    expect(outcome.correct).toBe(false)
    expect(outcome.wrongCount).toBe(1)
    expect(outcome.result).toBeNull()
  })

  it('使用提示后最高两星', () => {
    const outcome = judgeAnswer(level, level.payload.answerIndex, {
      wrongCount: 0,
      usedHint: true,
    })
    expect(outcome.result?.stars).toBe(2)
    expect(outcome.result?.earnedFlower).toBe(1)
  })

  it('星级规则覆盖各分支', () => {
    expect(starsFor(0, false)).toBe(3)
    expect(starsFor(0, true)).toBe(2)
    expect(starsFor(1, false)).toBe(2)
    expect(starsFor(1, true)).toBe(1)
    expect(starsFor(2, false)).toBe(1)
  })
})
