import { describe, expect, it } from 'vitest'
import { poems } from '@/data/poems'
import { buildLevels, DEFAULT_LEVEL_PLAN } from '@/game/levelGenerator'
import type {
  FillBlankLevel,
  ImageLinkLevel,
  MatchPairLevel,
  PickLineLevel,
  Poem,
} from '@/types/game'

describe('levelGenerator', () => {
  it('为每首诗生成默认 4 关且顺序固定', () => {
    poems.forEach(poem => {
      const levels = buildLevels(poem, poems)
      expect(levels).toHaveLength(DEFAULT_LEVEL_PLAN.length)
      expect(levels.map(level => level.type)).toEqual(DEFAULT_LEVEL_PLAN.map(item => item.type))
      expect(levels.map(level => level.order)).toEqual([1, 2, 3, 4])
      expect(levels.map(level => level.id)).toEqual([
        `${poem.id}-1`,
        `${poem.id}-2`,
        `${poem.id}-3`,
        `${poem.id}-4`,
      ])
      levels.forEach(level => expect(level.hintIds).toHaveLength(3))
    })
  })

  it('levelPlan 可覆盖默认关卡计划', () => {
    const custom: Poem = {
      ...poems[0],
      id: 'custom',
      levelPlan: [
        { type: 'fill-blank', lineIndex: 2 },
        { type: 'image-link', lineIndex: 1 },
      ],
    }
    const levels = buildLevels(custom, poems)
    expect(levels.map(level => level.type)).toEqual(['fill-blank', 'image-link'])
    expect(levels.map(level => level.id)).toEqual(['custom-1', 'custom-2'])
  })

  it('接令选句只有一个选项含令字且答案就是本关诗句', () => {
    poems.forEach(poem => {
      const level = buildLevels(poem, poems)[0] as PickLineLevel
      expect(level.payload.options).toHaveLength(4)
      const hits = level.payload.options.filter(option => option.includes(level.payload.keyword))
      expect(hits).toHaveLength(1)
      expect(level.payload.options[level.payload.answerIndex]).toBe(hits[0])
      expect(level.payload.options[level.payload.answerIndex]).toBe(poem.lines[0])
    })
  })

  it('填空关挖空与答案、选项池一致', () => {
    poems.forEach(poem => {
      const level = buildLevels(poem, poems)[1] as FillBlankLevel
      expect(level.payload.blankLine).toContain('□')
      expect(level.payload.blankAnswers.length).toBeGreaterThan(0)
      expect(level.payload.optionPool).toHaveLength(level.payload.blankAnswers.length + 4)
      level.payload.blankAnswers.forEach(char => {
        expect(level.payload.optionPool).toContain(char)
      })
    })
  })

  it('配对关生成两组且左右不相同', () => {
    poems.forEach(poem => {
      const level = buildLevels(poem, poems)[2] as MatchPairLevel
      expect(level.payload.pairs).toHaveLength(2)
      level.payload.pairs.forEach(pair => expect(pair.left).not.toBe(pair.right))
    })
  })

  it('意象连线至少两组，标签与诗句对应', () => {
    poems.forEach(poem => {
      const level = buildLevels(poem, poems)[3] as ImageLinkLevel
      expect(level.payload.pairs.length).toBeGreaterThanOrEqual(2)
      level.payload.pairs.forEach(pair => {
        if (poem.tags.includes(pair.left)) {
          expect(pair.right).toContain(pair.left)
        }
      })
    })
  })
})
