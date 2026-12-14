import { describe, expect, it } from 'vitest'
import type { Poem } from '@/types/game'
import { POEMS, findPoem } from '@/data/poems'
import { buildLevels } from '@/game/levelGenerator'
import { HINT_COSTS, useHint } from '@/game/hint'

const poem = findPoem('jingyesi') as Poem
const levels = buildLevels(poem, POEMS)
const pick = levels[0]
const match = levels[2]

describe('提示系统', () => {
  it('提示价目为释义 1 / 排除 1 / 揭示 2', () => {
    expect(HINT_COSTS).toEqual({ meaning: 1, eliminate: 1, reveal: 2 })
  })

  it('花令值不足时拒绝提示且不扣费', () => {
    const outcome = useHint(pick, poem, 'reveal', 1)
    expect(outcome.ok).toBe(false)
    expect(outcome.points).toBe(1)
    expect(outcome.reason).toBe('花令值不足')
  })

  it('释义提示扣 1 点并给出诗意', () => {
    const outcome = useHint(pick, poem, 'meaning', 5)
    expect(outcome.ok).toBe(true)
    expect(outcome.points).toBe(4)
    expect(outcome.hint?.text).toContain('释义')
  })

  it('排除提示从不排除正确答案', () => {
    const outcome = useHint(pick, poem, 'eliminate', 5)
    expect(outcome.ok).toBe(true)
    expect(outcome.hint?.disabledOptions).toHaveLength(2)
    expect(outcome.hint?.disabledOptions).not.toContain('o-correct')
  })

  it('揭示提示直接给出正确答案', () => {
    const outcome = useHint(pick, poem, 'reveal', 5)
    expect(outcome.ok).toBe(true)
    expect(outcome.points).toBe(3)
    expect(outcome.hint?.revealedOptions).toContain('o-correct')
  })

  it('配对关卡的排除提示锁定一组上下句', () => {
    const outcome = useHint(match, poem, 'eliminate', 5)
    expect(outcome.ok).toBe(true)
    expect(outcome.hint?.lockedPairs).toHaveLength(1)
    expect(outcome.hint?.disabledOptions).toHaveLength(0)
  })
})
