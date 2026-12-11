import { describe, expect, it } from 'vitest'
import { poems } from '@/data/poems'
import { buildLevels } from '@/game/levelGenerator'
import { HINT_COSTS, useHint } from '@/game/hint'
import type { PickLineLevel } from '@/types/game'

const poem = poems[0]
const level = buildLevels(poem, poems)[0] as PickLineLevel

describe('hint', () => {
  it('释义提示消耗 1 点并返回本关释义', () => {
    const outcome = useHint(level, poem, 'meaning', 5)
    expect(outcome.ok).toBe(true)
    expect(outcome.cost).toBe(1)
    expect(outcome.remaining).toBe(4)
    expect(outcome.hint).toEqual({
      kind: 'text',
      text: poem.translation[level.lineIndex],
    })
  })

  it('花令值不足时拒绝提示', () => {
    const outcome = useHint(level, poem, 'reveal', 1)
    expect(outcome.ok).toBe(false)
    expect(outcome.hint).toBeNull()
    expect(outcome.remaining).toBe(1)
  })

  it('排除提示返回两个错误选项', () => {
    const outcome = useHint(level, poem, 'eliminate', 5)
    expect(outcome.hint?.kind).toBe('options')
    const indexes = outcome.hint?.kind === 'options' ? outcome.hint.optionIndexes : []
    expect(indexes).toHaveLength(2)
    expect(indexes).not.toContain(level.payload.answerIndex)
  })

  it('揭示提示返回正确选项', () => {
    const outcome = useHint(level, poem, 'reveal', 5)
    expect(outcome.cost).toBe(HINT_COSTS.reveal)
    const indexes = outcome.hint?.kind === 'options' ? outcome.hint.optionIndexes : []
    expect(indexes).toEqual([level.payload.answerIndex])
  })
})
