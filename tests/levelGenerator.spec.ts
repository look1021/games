import { describe, expect, it } from 'vitest'
import type { Poem } from '@/types/game'
import { POEMS, findPoem } from '@/data/poems'
import { DEFAULT_LEVEL_PLAN, buildLevel, buildLevels, planFor } from '@/game/levelGenerator'
import { validateLevel } from '@/game/registry'

const jingyesi = findPoem('jingyesi') as Poem

describe('关卡生成', () => {
  it('默认计划为选句 / 填空 / 配对 / 画面联想四关', () => {
    expect(planFor(jingyesi).map((item) => item.type)).toEqual([
      'pick-line',
      'fill-blank',
      'match-pair',
      'image-link',
    ])
    expect(DEFAULT_LEVEL_PLAN).toHaveLength(4)
  })

  it('poem.levelPlan 可覆盖默认计划', () => {
    const custom: Poem = {
      ...jingyesi,
      levelPlan: [
        { type: 'image-link', lineIndex: 0 },
        { type: 'pick-line', lineIndex: 1 },
      ],
    }
    expect(planFor(custom)).toHaveLength(2)
    const levels = buildLevels(custom, POEMS)
    expect(levels.map((level) => level.type)).toEqual(['image-link', 'pick-line'])
    expect(levels[0].id).toBe('jingyesi-1')
    expect(levels[1].id).toBe('jingyesi-2')
  })

  it('每首诗生成四关且 id 唯一', () => {
    const levels = buildLevels(jingyesi, POEMS)
    expect(levels).toHaveLength(4)
    const ids = new Set(levels.map((level) => level.id))
    expect(ids.size).toBe(4)
    levels.forEach((level, index) => {
      expect(level.order).toBe(index)
      expect(level.total).toBe(4)
    })
  })

  it('生成结果可通过题型校验', () => {
    POEMS.forEach((poem) => {
      buildLevels(poem, POEMS).forEach((level) => {
        expect(validateLevel(level)).toEqual([])
      })
    })
  })

  it('同一关卡重复生成结果一致（确定性随机）', () => {
    const first = buildLevel(jingyesi, DEFAULT_LEVEL_PLAN[0], 0, POEMS)
    const second = buildLevel(jingyesi, DEFAULT_LEVEL_PLAN[0], 0, POEMS)
    expect(JSON.stringify(first)).toBe(JSON.stringify(second))
  })

  it('配对关卡左右各两项且 matchId 合法', () => {
    const level = buildLevels(jingyesi, POEMS)[2]
    expect(level.type).toBe('match-pair')
    if (level.type !== 'match-pair') return
    expect(level.payload.left).toHaveLength(2)
    expect(level.payload.right).toHaveLength(2)
    level.payload.right.forEach((right) => {
      expect(level.payload.left.some((left) => left.id === right.matchId)).toBe(true)
    })
  })

  it('各题型答案 id 均存在于选项中', () => {
    buildLevels(jingyesi, POEMS).forEach((level) => {
      if (level.type === 'match-pair') return
      level.payload.answerIds.forEach((id) => {
        expect(level.payload.options.some((option) => option.id === id)).toBe(true)
      })
    })
  })
})
