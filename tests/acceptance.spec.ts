import { describe, expect, it } from 'vitest'
import type { AnswerPayload, Level } from '@/types/game'
import { POEMS } from '@/data/poems'
import { CARDS, cardOfPoem } from '@/data/cards'
import { SKILLS } from '@/data/skills'
import { buildLevels, planFor } from '@/game/levelGenerator'
import { LEVEL_TYPES, validateLevel } from '@/game/registry'
import { judgeAnswer, rewardForStars } from '@/game/judge'

function answerOf(level: Level): AnswerPayload {
  if (level.type === 'match-pair') {
    const matches: Record<string, string> = {}
    level.payload.right.forEach((right) => {
      matches[right.matchId] = right.id
    })
    return { matches }
  }
  return { selectedIds: level.payload.answerIds.slice() }
}

const allLevels: Level[] = POEMS.flatMap((poem) => buildLevels(poem, POEMS))

describe('整体验收', () => {
  it('五首诗词共二十关', () => {
    expect(allLevels).toHaveLength(20)
    const total = POEMS.reduce((sum, poem) => sum + planFor(poem).length, 0)
    expect(total).toBe(20)
  })

  it('全部关卡均通过题型校验', () => {
    allLevels.forEach((level) => {
      expect(validateLevel(level)).toEqual([])
    })
  })

  it('全部关卡的正确答案都能判对', () => {
    allLevels.forEach((level) => {
      const judgement = judgeAnswer(level, answerOf(level), { wrongCount: 0, usedHint: false })
      expect(judgement.correct).toBe(true)
      expect(judgement.stars).toBe(3)
    })
  })

  it('错误答案不会被判对', () => {
    allLevels.forEach((level) => {
      if (level.type === 'match-pair') {
        const matches: Record<string, string> = {}
        level.payload.left.forEach((left) => {
          const wrongRight = level.payload.right.find((right) => right.matchId !== left.id)
          if (wrongRight) matches[left.id] = wrongRight.id
        })
        const judgement = judgeAnswer(level, { matches }, { wrongCount: 0, usedHint: false })
        expect(judgement.correct).toBe(false)
        return
      }
      const wrongOption = level.payload.options.find((option) => !level.payload.answerIds.includes(option.id))
      expect(wrongOption).toBeTruthy()
      if (!wrongOption) return
      const judgement = judgeAnswer(level, { selectedIds: [wrongOption.id] }, { wrongCount: 0, usedHint: false })
      expect(judgement.correct).toBe(false)
    })
  })

  it('星级奖励符合 3/2/1 → 2/1/0 规则', () => {
    expect(rewardForStars(3)).toBe(2)
    expect(rewardForStars(2)).toBe(1)
    expect(rewardForStars(1)).toBe(0)
  })

  it('每首诗词都有一张卡牌与一个技能', () => {
    expect(CARDS).toHaveLength(POEMS.length)
    POEMS.forEach((poem) => {
      const card = cardOfPoem(poem.id)
      expect(card).toBeTruthy()
      expect(SKILLS.some((skill) => skill.id === card?.skillId)).toBe(true)
    })
  })

  it('题型注册表覆盖四种题型', () => {
    expect([...LEVEL_TYPES].sort()).toEqual(['fill-blank', 'image-link', 'match-pair', 'pick-line'])
    allLevels.forEach((level) => {
      expect(LEVEL_TYPES).toContain(level.type)
    })
  })
})
