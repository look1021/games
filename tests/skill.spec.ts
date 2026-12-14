import { describe, expect, it } from 'vitest'
import type { Skill } from '@/types/game'
import { findSkill } from '@/data/skills'
import { applySkill } from '@/game/skill'

const ctx = {
  correctIds: ['o-correct'],
  wrongIds: ['o-wrong-1', 'o-wrong-2', 'o-wrong-3'],
}

function skillOf(id: string): Skill {
  const skill = findSkill(id)
  if (!skill) throw new Error(`技能不存在：${id}`)
  return skill
}

describe('卡牌技能', () => {
  it('揭示技能圈出正确答案', () => {
    const result = applySkill(skillOf('s-reveal'), ctx)
    expect(result.kind).toBe('reveal')
    expect(result.revealedOptions).toEqual(['o-correct'])
  })

  it('排除技能按威力抹去错误选项', () => {
    const result = applySkill(skillOf('s-eliminate'), ctx)
    expect(result.kind).toBe('eliminate')
    expect(result.eliminatedOptions).toEqual(['o-wrong-1', 'o-wrong-2'])
  })

  it('时间技能可延长计时', () => {
    const result = applySkill(skillOf('s-extend'), ctx)
    expect(result.kind).toBe('time')
    expect(result.mode).toBe('extend')
    expect(result.seconds).toBe(30)
  })

  it('时间技能可暂停计时', () => {
    const result = applySkill(skillOf('s-pause'), ctx)
    expect(result.mode).toBe('pause')
    expect(result.seconds).toBe(20)
  })

  it('跳过技能直接通过本关', () => {
    const result = applySkill(skillOf('s-skip'), ctx)
    expect(result.kind).toBe('skip')
    expect(result.skipped).toBe(true)
  })

  it('技能每关限用一次', () => {
    expect(skillOf('s-reveal').cooldownPerLevel).toBe(1)
  })
})
