import { describe, expect, it } from 'vitest'
import { skills } from '@/data/skills'
import { applySkill, canUseSkill } from '@/game/skill'
import type { SkillType } from '@/types/game'

function skillOf(type: SkillType) {
  const skill = skills.find(item => item.type === type)
  if (!skill) throw new Error(`missing skill type: ${type}`)
  return skill
}

describe('skill', () => {
  it('排除类技能按 power 返回错误项', () => {
    const result = applySkill(skillOf('eliminate'), {
      correctIndexes: [1],
      wrongIndexes: [0, 2, 3],
    })
    expect(result).toEqual({ kind: 'eliminate', optionIndexes: [0, 2] })
  })

  it('揭示类技能返回正确项', () => {
    const result = applySkill(skillOf('reveal'), {
      correctIndexes: [2],
      wrongIndexes: [0, 1, 3],
    })
    expect(result).toEqual({ kind: 'reveal', optionIndexes: [2] })
  })

  it('计时类技能返回秒数与作用方式', () => {
    const skill = skillOf('time')
    const result = applySkill(skill, { correctIndexes: [], wrongIndexes: [] })
    expect(result).toEqual({ kind: 'time', seconds: skill.power, mode: skill.mode })
  })

  it('跳过类技能返回 skip', () => {
    const result = applySkill(skillOf('skip'), { correctIndexes: [], wrongIndexes: [] })
    expect(result).toEqual({ kind: 'skip' })
  })

  it('冷却次数用尽后不可再用', () => {
    const skill = skills[0]
    expect(canUseSkill(skill, 0)).toBe(true)
    expect(canUseSkill(skill, 1)).toBe(false)
  })
})
